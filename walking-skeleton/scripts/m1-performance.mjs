import { readFile, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const baseUrl = process.argv[2] || 'http://127.0.0.1:4396';
const outputPath = process.argv[3];
const candidateManifest = JSON.parse(await readFile(resolve(import.meta.dirname, '../../milestones/m1-experience-skeleton/candidate-manifest-m1.json'), 'utf8'));
const report = {
  measuredAt: new Date().toISOString(),
  baseUrl,
  candidate: {
    candidateId: candidateManifest.candidateId,
    candidateSha256: candidateManifest.candidateSha256,
    gitHead: candidateManifest.gitHead,
  },
  profile: {
    viewportCssPixels: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    cpuSlowdown: 4,
    network: { downloadMbps: 9, uploadMbps: 1.5, roundTripLatencyMs: 85 },
    cache: 'disabled; fresh browser context',
  },
  routes: {},
  transferredJavaScript: { encodedBytes: 0, resources: [] },
};

const launchOptions = { headless: true };
if (process.env.M1_USE_SYSTEM_CHROME === '1') launchOptions.channel = 'chrome';
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const scriptRequests = new Map();
let encodedScriptBytes = 0;
const scriptResources = [];

await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 85,
  downloadThroughput: (9 * 1_000_000) / 8,
  uploadThroughput: (1.5 * 1_000_000) / 8,
  connectionType: 'cellular4g',
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
cdp.on('Network.responseReceived', (event) => {
  if (event.type === 'Script' && new URL(event.response.url).origin === new URL(baseUrl).origin) {
    scriptRequests.set(event.requestId, event.response.url);
  }
});
cdp.on('Network.loadingFinished', (event) => {
  const url = scriptRequests.get(event.requestId);
  if (!url) return;
  encodedScriptBytes += event.encodedDataLength;
  scriptResources.push({ url, encodedBytes: Math.round(event.encodedDataLength) });
});

await page.addInitScript(() => {
  window.__m1Vitals = { lcp: null, cls: 0, tbt: 0 };
  const supported = ['largest-contentful-paint', 'layout-shift', 'longtask'];
  for (const type of supported) {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (type === 'largest-contentful-paint') window.__m1Vitals.lcp = entry.startTime;
          if (type === 'layout-shift' && !entry.hadRecentInput) window.__m1Vitals.cls += entry.value;
          if (type === 'longtask') window.__m1Vitals.tbt += Math.max(0, entry.duration - 50);
        }
      });
      observer.observe({ type, buffered: true });
    } catch {}
  }
});

try {
  const discoveryStarted = performance.now();
  await page.goto(`${baseUrl}/?local-demo=1`, { waitUntil: 'networkidle' });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const discoveryEnded = performance.now();
  const discoveryVitals = await page.evaluate(() => ({
    lcpMs: window.__m1Vitals.lcp,
    cls: window.__m1Vitals.cls,
    tbtMs: window.__m1Vitals.tbt,
    fcpMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
  }));
  report.routes.discovery = {
    navigationWallTimeMs: Math.round(discoveryEnded - discoveryStarted),
    ...discoveryVitals,
  };

  const availabilityStarted = performance.now();
  await page.locator('[data-availability-entry]').click();
  await page.locator('[data-calendar-date]').first().waitFor({ state: 'visible' });
  await page.locator('[data-calendar-date].calendar-open').first().waitFor({ state: 'visible' });
  const availableDates = await page.locator('[data-calendar-date].calendar-open:not(.calendar-past)').evaluateAll((nodes) => nodes.filter((node) => !node.disabled).map((node) => node.dataset.calendarDate));
  if (availableDates.length < 2) throw new Error('PERF_CALENDAR_HAS_FEWER_THAN_TWO_OPEN_DATES');
  const checkIn = availableDates[0];
  const checkOut = availableDates.find((value) => value > checkIn);
  if (!checkOut) throw new Error('PERF_CALENDAR_HAS_NO_VALID_STAY');
  await page.locator(`[data-calendar-date="${checkIn}"]`).click();
  await page.locator(`[data-calendar-date="${checkOut}"]`).click();
  await page.locator('[data-quote-details]').waitFor({ state: 'visible' });
  report.routes.availabilityAndQuote = {
    interactionWallTimeMs: Math.round(performance.now() - availabilityStarted),
    visibleQuote: await page.locator('[data-quote-details]').isVisible(),
  };

  const bookingStarted = performance.now();
  await page.locator('[data-booking-entry]').click();
  await page.locator('[data-screen="booking"]:not([hidden])').waitFor();
  report.routes.bookingDetails = {
    interactionWallTimeMs: Math.round(performance.now() - bookingStarted),
    visibleForm: await page.locator('[data-booking-form]').isVisible(),
  };
  report.transferredJavaScript = {
    encodedBytes: Math.round(encodedScriptBytes),
    encodedKiB: Math.round((encodedScriptBytes / 1024) * 100) / 100,
    resources: scriptResources,
  };
  report.browser = {
    name: process.env.M1_USE_SYSTEM_CHROME === '1' ? 'Google Chrome' : 'Chromium',
    version: browser.version(),
  };
  report.node = process.version;
  report.limitations = [
    'Synthetic skeleton with placeholder property media, not a production build or approved property photography.',
    'Local loopback server; transport latency and CPU were throttled in Chromium, but this is lab evidence only.',
    'Core Web Vitals field p75 cannot be established from this local run.',
  ];
  const serialized = `${JSON.stringify(report, null, 2)}\n`;
  if (outputPath) await writeFile(outputPath, serialized);
  process.stdout.write(serialized);
} finally {
  await context.close();
  await browser.close();
}
