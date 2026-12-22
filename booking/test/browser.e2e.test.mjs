import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { openDatabase } from '../services/identity/src/database.mjs';
import { LocalMailSink } from '../services/identity/src/mail-sink.mjs';
import { LocalAuthService } from '../services/identity/src/service.mjs';
import { BookingDemoService } from '../services/identity/src/booking-demo-service.mjs';
import { totp } from '../services/identity/src/security.mjs';
import { readFileSync } from 'node:fs';
import { createBookingServer } from '../server/app.mjs';

const repo = resolve(import.meta.dirname, '../..');
const identity = resolve(repo, 'booking/services/identity');
const seed = JSON.parse(readFileSync(resolve(identity, 'fixtures/seed.json'), 'utf8'));

async function fixture(t, { otpTtlMs = 300_000, otpMaxAttempts = 5, ratePerEmail = 3, stripeTestBookingService = null,
  smoobuPricing, smoobuGuestCheckout, airbnbStays, postgresGuestService, guideCredentials, readGuidePin, readStayForecast,
  ownerPassword = 'browser-test-owner-password', ownerTotpSecret = 'bTFicm93c2VyLW93bmVyLXNlY3JldA' } = {}) {
  const dir = mkdtempSync(resolve(tmpdir(), 'chez-nours-browser-'));
  const db = openDatabase(resolve(dir, 'identity.sqlite'), resolve(identity, 'migrations'));
  const sink = new LocalMailSink();
  const clock = { value: 2_000_000_000_000 };
  const service = new LocalAuthService({
    db, pepper: 'browser-test-pepper', mailSink: sink, now: () => clock.value,
    otpTtlMs, otpMaxAttempts, ratePerEmail, ratePerIp: 50,
  });
  service.seedFixtures(seed, ownerTotpSecret, ownerPassword);
  const mailKey = 'browser-test-capability';
  const bookingDemoService = new BookingDemoService({ db, now: () => clock.value });
  if (airbnbStays) writeFileSync(resolve(dir, 'fr.pdf'), '%PDF-private-fixture');
  const guideCredentialsFile = guideCredentials ? resolve(dir, 'guide-credentials.json') : undefined;
  if (guideCredentialsFile) writeFileSync(guideCredentialsFile, JSON.stringify(guideCredentials), { mode: 0o600 });
  let origin;
  const server = createBookingServer({
    service, bookingDemoService, stripeTestBookingService, mailSink: sink, expectedOrigin: () => origin, demoMailKey: mailKey,
    smoobuPricing, smoobuGuestCheckout,
    airbnbStays, postgresGuestService, guidePdfDirectory: airbnbStays ? dir : undefined, guideCredentialsFile, readGuidePin, readStayForecast,
    ownerOrigin: () => origin?.replace('127.0.0.1', 'owner.chez-nours.localhost'),
    publicDirectory: resolve(import.meta.dirname, '../public'),
  });
  await new Promise((resolveListen, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolveListen));
  origin = `http://127.0.0.1:${server.address().port}`;
  const launchOptions = { headless: true };
  if (process.env.USE_SYSTEM_CHROME === '1') launchOptions.channel = 'chrome';
  const browser = await chromium.launch(launchOptions);
  t.after(async () => {
    await browser.close();
    server.closeAllConnections();
    await new Promise((resolveClose) => server.close(resolveClose));
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return { browser, origin, clock, db, bookingDemoService, mailKey, ownerPassword, ownerTotpSecret };
}

test('analytics consent covers booking and guide navigation without leaking private URL details', async t => {
  const { browser, origin } = await fixture(t);
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const googleRequests = [];
  await context.route('https://www.googletagmanager.com/**', async route => {
    googleRequests.push(route.request().url());
    await route.fulfill({ contentType: 'text/javascript', body: '/* Analytics stub: never contact Google in tests. */' });
  });
  const page = await context.newPage();
  await page.goto(`${origin}/?local-demo=1&email=private@example.test#home`);
  await page.locator('#analytics-consent').waitFor({ state: 'visible' });
  assert.equal(googleRequests.length, 0);
  const scrollBeforeConsent = await page.evaluate(() => {
    window.scrollTo({ top: 320, behavior: 'instant' });
    return window.scrollY;
  });
  assert.ok(scrollBeforeConsent > 0);
  await page.locator('#analytics-accept').click();
  await page.waitForFunction(() => window.dataLayer?.some(args => args[0] === 'event'));
  assert.equal(await page.evaluate(() => window.scrollY), scrollBeforeConsent);
  await page.locator('[data-availability-entry]').first().click();
  await page.waitForFunction(() => window.dataLayer?.some(args => args[0] === 'event' && args[2].page_location.endsWith('#availability')));
  const bookingViews = await page.evaluate(() => window.dataLayer.filter(args => args[0] === 'event').map(args => args[2]));
  assert.ok(bookingViews.every(view => !JSON.stringify(view).includes('private@example.test')));
  assert.ok(bookingViews.every(view => !view.page_location.includes('?')));
  await page.goto(`${origin}/tv-guide/`);
  assert.equal(await page.locator('#analytics-consent').isVisible(), false);
  await page.locator('a[href="#decouvrir"]').click();
  await page.waitForFunction(() => window.dataLayer?.some(args => args[0] === 'event' && args[2].page_location.endsWith('/tv-guide/#decouvrir')));
  assert.ok(googleRequests.length >= 2);
  await page.keyboard.press('Escape');
  await page.locator('#accueil').waitFor({ state: 'visible' });
  await page.locator('a[href="#depart"]').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('#analytics-settings').evaluate(button => document.activeElement === button), true);
  await page.keyboard.press('Enter');
  await page.locator('#analytics-consent').waitFor({ state: 'visible' });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.gtag && localStorage.getItem('chez-nours.analytics-consent.v1')?.includes('rejected'));
  const owner = await context.newPage();
  await owner.goto(origin.replace('127.0.0.1', 'owner.chez-nours.localhost'));
  assert.equal(await owner.locator('#analytics-consent').count(), 0);
  assert.equal(await owner.evaluate(() => Boolean(window.gtag)), false);
});

test('a private stay link opens the shared account and downloads its guide', async (t) => {
  const stay = { reference: '1234', arrival: '2026-12-15', departure: '2026-12-18', guideAvailable: true, channel: 'direct', totalMinor: 24000 };
  const token = 'browser-fixture-token';
  const requests = [];
  const { browser, origin } = await fixture(t, {
    guideCredentials: { buildingEntranceCode: 'A0297#', wifiPassword: 'fixture-wifi', skiLockerCode: '0000', propertyAddress: 'Fixture address' },
    readGuidePin: async id => id === '5678' ? '012345' : undefined,
    readStayForecast: async () => [
      { date: '2026-12-14', low: -4, high: 6, precipitationChance: 15 },
      { date: '2026-12-15', low: 0, high: 8, precipitationChance: 60, pictocode: 11 },
      { date: '2026-12-18', low: -2, high: 4, precipitationChance: 0, pictocode: 1 },
      { date: '2026-12-19', low: 1, high: 7, precipitationChance: null },
    ],
    airbnbStays: {
      async fromToken(supplied, { includeIdentity, includeReservationId } = {}) {
        if (supplied === 'airbnb-contact-fixture') {
          return {
            reference: 'HMFIXTURE', arrival: stay.arrival, departure: stay.departure, guideAvailable: true,
            ...(includeReservationId ? { reservationId: '5678' } : {}),
          };
        }
        if (supplied !== token) return null;
        return {
          ...stay, ...(includeIdentity || includeReservationId ? { reservationId: stay.reference } : {}),
          ...(includeIdentity ? { email: 'guest@example.test' } : {}),
        };
      },
    },
    smoobuGuestCheckout: {},
    postgresGuestService: {
      guestAccess: {},
      async identityForVerifiedStayLink(email) {
        assert.equal(email, 'guest@example.test');
        return {};
      },
      async customerStayRequestsProjection(_, id) {
        assert.equal(id, stay.reference);
        return { requests };
      },
      async createStayRequest(_, id, input) {
        assert.equal(id, stay.reference);
        const request = { ...input, status: 'REQUESTED' };
        requests.push(request);
        return request;
      },
    },
  });
  const page = await browser.newPage({ locale: 'fr-FR' });
  await page.goto(`${origin}/mon-sejour/#${token}`);
  await page.locator('[data-reservation]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#account-title').isVisible(), true);
  assert.equal(await page.locator('#email-form').isVisible(), false);
  assert.equal(await page.locator('[data-reservation-reference]').textContent(), 'Référence de réservation');
  assert.equal(await page.locator('[data-reservation-id]').textContent(), stay.reference);
  assert.equal(await page.locator('[data-reservation-total]').isVisible(), true);
  assert.equal(await page.locator('[data-airbnb-stay-requests]').isVisible(), false);
  await page.getByText('Le duplex et ses équipements').waitFor();
  await page.getByText('Cauterets en toute saison').waitFor();
  const departureGuide = page.locator('[data-guide-section="departure"]');
  await departureGuide.getByText('Avant de partir', { exact: true }).click();
  const departureItems = departureGuide.getByRole('listitem');
  assert.equal(await departureItems.count(), 9);
  assert.match(await departureItems.nth(2).innerText(), /sac prévu.*alèses sur les lits/);
  assert.match(await departureItems.last().innerText(), /boîte à clés.*bien fermée/);
  const arrival = page.getByRole('region', { name: 'Informations d’arrivée' });
  for (const value of ['Fixture address', 'A0297#', 'Les Fauvettes', 'fixture-wifi', '4 rue du Pont-Neuf, Cauterets', '0000']) {
    assert.ok(await arrival.getByText(value, { exact: true }).isVisible());
  }
  assert.equal(await arrival.getByText('Code boîte à clefs', { exact: true }).isVisible(), false);
  assert.equal(await arrival.locator('#arrival-unlock-instructions').isVisible(), false);
  const weather = page.getByRole('region', { name: 'Météo à Cauterets' });
  await weather.getByRole('table').waitFor();
  assert.deepEqual(await weather.locator('time').evaluateAll(dates => dates.map(day => day.dateTime)), ['2026-12-15', '2026-12-18']);
  assert.equal(await weather.getByRole('link').getAttribute('hreflang'), 'fr');
  assert.ok(await weather.getByRole('img', { name: 'Pluie et neige' }).isVisible());
  assert.ok(await weather.getByRole('img', { name: 'Ensoleillé' }).isVisible());
  assert.ok(await weather.evaluate(section => section.nextElementSibling?.hasAttribute('data-stay-requests-resource')));
  assert.equal(await page.locator('[data-stay-guide-downloads]').isVisible(), true);
  const links = page.locator('[data-stay-guide-downloads]').getByRole('link');
  assert.equal(await links.count(), 1);
  assert.equal(page.url(), origin + '/mon-sejour/');
  const link = page.getByRole('link', { name: "Téléchargez votre livret d'accueil personnalisé." });
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  assert.match(download.suggestedFilename(), /\.pdf$/);
  assert.equal(readFileSync(await download.path(), 'utf8'), '%PDF-private-fixture');
  await page.locator('[data-locale="en"]').click();
  await page.getByRole('link', { name: 'Download your personalized welcome guide.' }).waitFor();
  assert.equal(await departureGuide.locator('summary').innerText(), 'Before you leave');
  assert.equal(await departureItems.count(), 9);
  const englishWeather = page.getByRole('region', { name: 'Weather in Cauterets' });
  await englishWeather.getByRole('table').waitFor();
  assert.equal(await englishWeather.getByRole('link').getAttribute('hreflang'), 'en');
  assert.equal(await links.count(), 1);
  assert.equal(await links.getAttribute('href'), '/mon-sejour/guide/en.pdf');
  await page.locator('[data-locale="es"]').click();
  await page.getByRole('link', { name: 'Descarga tu guía de bienvenida personalizada.' }).waitFor();
  assert.equal(await departureGuide.locator('summary').innerText(), 'Antes de salir');
  assert.equal(await departureItems.count(), 9);
  assert.equal(await links.count(), 1);
  assert.equal(await links.getAttribute('href'), '/mon-sejour/guide/es.pdf');
  await page.locator('[data-locale="fr"]').click();
  await link.waitFor();
  for (const [kind, message] of [
    ['MODIFICATION', 'Peut-on décaler l’arrivée ?'],
    ['CANCELLATION', 'Je souhaite annuler ma réservation.'],
  ]) {
    await page.locator('[data-stay-request-kind]').selectOption(kind);
    await page.locator('[data-stay-request-message]').fill(message);
    await page.locator('[data-stay-request-submit]').click();
    await page.locator('[data-stay-requests-list]').getByText(message).waitFor();
  }
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.waitForURL(origin + '/#home');
  await page.goto(origin + '/mon-sejour/');
  await page.locator('[data-private-stay-status]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-reservation]').isVisible(), false);
  assert.equal(await page.getByText('fixture-wifi', { exact: true }).count(), 0);
  const airbnbPage = await browser.newPage({ locale: 'fr-FR', viewport: { width: 390, height: 844 } });
  await airbnbPage.goto(origin + '/mon-sejour/#airbnb-contact-fixture');
  const airbnbContact = airbnbPage.locator('[data-airbnb-stay-requests]');
  await airbnbContact.waitFor({ state: 'visible' });
  assert.equal(await airbnbContact.innerText(), 'Une question ? Contactez-nous via la messagerie Airbnb ou contact@chez-nours.com');
  assert.equal(await airbnbContact.getByRole('link', { name: 'messagerie Airbnb' }).getAttribute('href'), 'https://www.airbnb.com/trips');
  assert.equal(await airbnbContact.getByRole('link', { name: 'contact@chez-nours.com' }).getAttribute('href'), 'mailto:contact@chez-nours.com');
  const mobileArrival = airbnbPage.getByRole('region', { name: 'Informations d’arrivée' });
  const access = mobileArrival.getByRole('region', { name: 'Accès à l’appartement' });
  const wifi = mobileArrival.getByRole('region', { name: 'Wi-Fi' });
  const ski = mobileArrival.getByRole('region', { name: 'Casier à skis', exact: true });
  await access.getByText('012345', { exact: true }).waitFor();
  const unlockLink = access.getByRole('link', { name: 'Voir les instructions d’ouverture' });
  assert.equal(await unlockLink.locator('..').getByText('Code boîte à clefs', { exact: true }).count(), 1);
  const arrivalUrl = airbnbPage.url();
  await unlockLink.click();
  assert.equal(airbnbPage.url(), arrivalUrl);
  assert.equal(await airbnbPage.evaluate(() => document.activeElement?.id), 'arrival-unlock-instructions');
  assert.ok(await wifi.getByText('fixture-wifi', { exact: true }).isVisible());
  assert.ok(await ski.getByText('4 rue du Pont-Neuf, Cauterets', { exact: true }).isVisible());
  const lockerNumberRow = ski.getByText('Numéro du casier à skis', { exact: true }).locator('..');
  assert.ok(await lockerNumberRow.getByText('30', { exact: true }).isVisible());
  assert.ok(await lockerNumberRow.evaluate(row => row.nextElementSibling?.querySelector('[data-arrival-detail="skiLockerCode"]')?.textContent === '0000'));
  assert.ok(await mobileArrival.evaluate(section => section.scrollWidth <= section.clientWidth));
  const mobileWeather = airbnbPage.getByRole('region', { name: 'Météo à Cauterets' });
  await mobileWeather.getByRole('table').waitFor();
  assert.ok(await mobileWeather.evaluate(section => section.scrollWidth <= section.clientWidth));
  const [accessBox, wifiBox, skiBox] = await Promise.all([access.boundingBox(), wifi.boundingBox(), ski.boundingBox()]);
  assert.ok(accessBox.y < wifiBox.y && wifiBox.y < skiBox.y);
  assert.equal(await airbnbPage.locator('[data-stay-request-form]').isVisible(), false);
});

async function openSignin(page, origin, locale = 'fr') {
  await page.goto(`${origin}/?local-demo=1`);
  if (locale !== 'fr') await page.locator(`[data-locale="${locale}"]`).click();
  await page.locator('[data-account-entry]').first().click();
  const email = page.locator('#email');
  assert.equal(await email.inputValue(), '');
  assert.equal(await email.getAttribute('placeholder'), null);
  await email.fill('camille.chez-nours@example.com');
  await page.locator('#email-form button[type=submit]').click();
  await page.locator('#otp').waitFor({ state: 'visible' });
}

async function revealCode(page) {
  await page.getByRole('button', { name: /révéler le code|reveal the synthetic code|revelar el código/i }).click();
  const output = page.locator('[data-demo-code]');
  await page.waitForFunction(() => /\d{6}/.test(document.querySelector('[data-demo-code]')?.textContent || ''));
  const match = (await output.textContent()).match(/\d{6}/);
  assert.ok(match, 'local demo should reveal a synthetic six-digit code');
  return match[0];
}

async function waitForOtpError(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#otp-error')?.textContent.trim()));
}

async function verifyInBrowser(page, email, code) {
  return page.evaluate(async ({ email, code }) => {
    const response = await fetch('/auth/otp/verify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, deviceLabel: 'M1 browser negative test' }),
    });
    return { status: response.status, body: await response.json() };
  }, { email, code });
}

test('guest account renders the latest published welcome message in the selected locale', async (t) => {
  const f = await fixture(t);
  f.clock.value = Date.parse('2028-11-10T12:00:00Z');
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openSignin(page, f.origin, 'en');
  const code = await revealCode(page);
  await page.locator('#otp').fill(code);
  await page.locator('#otp-form button[type=submit]').click();
  await page.locator('[data-customer-welcome-status]').waitFor({ state: 'visible' });
  const locked = await page.evaluate(async () => {
    const response = await fetch('/api/v1/me/reservations/reservation-cn-m0-001/welcome?locale=en');
    return response.json();
  });
  assert.equal(locked.releaseStatus, 'LOCKED');
  assert.equal(Object.hasOwn(locked, 'content'), false);
  await page.locator('[data-welcome-state="released"]').click();
  await page.locator('[data-customer-welcome-content]').waitFor({ state: 'visible' });
  assert.equal((await page.locator('[data-customer-welcome-title]').textContent()).trim(), 'Welcome message · sample');
  assert.equal((await page.locator('[data-customer-welcome-status]').textContent()).trim(), 'Published welcome message · version 1');

  await page.locator('[data-locale="es"]').click();
  await page.waitForFunction(() => document.querySelector('[data-customer-welcome-title]')?.textContent === 'Mensaje de bienvenida · ejemplo');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await page.locator('[data-locale="fr"]').click();
  await page.waitForFunction(() => document.querySelector('[data-customer-welcome-title]')?.textContent === 'Message de bienvenue · exemple');
  assert.equal(await page.locator('html').getAttribute('lang'), 'fr');
  assert.deepEqual(errors, []);
});

test('delayed welcome response from a previous locale cannot replace the current locale content', async (t) => {
  const f = await fixture(t);
  f.clock.value = Date.parse('2028-11-10T12:00:00Z');
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let finishEnglish;
  let resolveEnglishFulfilled;
  let interceptedEnglish;
  const englishIntercepted = new Promise((resolve) => { interceptedEnglish = resolve; });
  const englishResponseFulfilled = new Promise((resolve) => { resolveEnglishFulfilled = resolve; });
  await page.route('**/api/v1/me/reservations/*/welcome*', async (route) => {
    const url = new URL(route.request().url());
    const locale = url.searchParams.get('locale');
    const released = url.searchParams.get('demoState') === 'released';
    if (locale === 'en' && released) {
      interceptedEnglish();
      await new Promise((resolve) => { finishEnglish = resolve; });
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        environment: 'SYNTHETIC_REVIEW_FIXTURE', reservationId: 'reservation-cn-m0-001', locale: 'en',
        releaseStatus: 'RELEASED', releaseAt: '2028-11-09T11:00:00.000Z', version: 1,
        publishedAt: '2028-01-01T00:00:00.000Z', sha256: 'a'.repeat(64),
        content: { title: 'Stale English response', body: 'This delayed response belongs to the prior locale.' },
        protectedContentIncluded: true,
      }) });
      resolveEnglishFulfilled();
      return;
    }
    if (locale === 'es' && released) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        environment: 'SYNTHETIC_REVIEW_FIXTURE', reservationId: 'reservation-cn-m0-001', locale: 'es',
        releaseStatus: 'RELEASED', releaseAt: '2028-11-09T11:00:00.000Z', version: 2,
        publishedAt: '2028-01-02T00:00:00.000Z', sha256: 'b'.repeat(64),
        content: { title: 'Mensaje vigente en español', body: 'Contenido actual en español.' },
        protectedContentIncluded: true,
      }) });
      return;
    }
    await route.continue();
  });
  t.after(() => finishEnglish?.());

  await openSignin(page, f.origin, 'en');
  const code = await revealCode(page);
  await page.locator('#otp').fill(code);
  await page.locator('#otp-form button[type=submit]').click();
  await page.locator('[data-customer-welcome-status]').waitFor({ state: 'visible' });
  await page.locator('[data-welcome-state="released"]').click();
  await englishIntercepted;
  await page.locator('[data-locale="es"]').click();
  await page.waitForFunction(() => document.querySelector('[data-customer-welcome-title]')?.textContent === 'Mensaje vigente en español');
  finishEnglish();
  await englishResponseFulfilled;
  await page.waitForLoadState('networkidle');
  assert.equal((await page.locator('[data-customer-welcome-title]').textContent()).trim(), 'Mensaje vigente en español');
  assert.equal(await page.locator('[data-customer-welcome-body]').textContent(), 'Contenido actual en español.');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  assert.deepEqual(errors, []);
});

test('Stripe return page verifies payment state with the server before showing success', async (t) => {
  const attemptId = '3bd5ba5a-6b1f-4e76-9425-51757c7b125a';
  let flowId;
  let holdId;
  const stripeTestBookingService = {
    getAttemptStatus(id) {
      assert.equal(id, attemptId);
      return { attemptId, flowId, holdId, status: 'PAYMENT_VERIFIED' };
    },
    ownerOperationsSnapshot: () => ({ stripeTestAttempts: [], stripeTestExceptions: [] }),
  };
  const f = await fixture(t, { stripeTestBookingService });
  const demoHeaders = { 'Content-Type': 'application/json', 'X-Demo-Mail-Key': f.mailKey, Origin: f.origin, 'Sec-Fetch-Site': 'same-origin' };
  const flowResponse = await fetch(`${f.origin}/__test/checkout/flows`, { method: 'POST', headers: demoHeaders });
  flowId = (await flowResponse.json()).flowId;
  const quoteResponse = await fetch(`${f.origin}/__test/checkout/flows/${flowId}/quotes`, {
    method: 'POST', headers: { ...demoHeaders, 'Idempotency-Key': 'stripe-return-quote-001' },
    body: JSON.stringify({ checkIn: '2028-02-21', checkOut: '2028-02-23', guestCount: 2 }),
  });
  const quoteId = (await quoteResponse.json()).quoteId;
  const holdResponse = await fetch(`${f.origin}/__test/checkout/flows/${flowId}/holds`, {
    method: 'POST', headers: { ...demoHeaders, 'Idempotency-Key': 'stripe-return-hold-001' }, body: JSON.stringify({ quoteId }),
  });
  holdId = (await holdResponse.json()).holdId;
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let resolveAttemptResponse;
  const attemptResponse = new Promise((resolve) => { resolveAttemptResponse = resolve; });
  const stripeResponses = [];
  await page.addInitScript(() => sessionStorage.setItem('cn-demo-booker-email', 'paid.guest@example.com'));
  page.on('response', (response) => {
    if (response.url().includes('/__test/stripe/attempts/') || response.url().includes('/__test/checkout/flows/')) stripeResponses.push([response.status(), response.url()]);
    if (response.url().includes('/__test/stripe/attempts/')) resolveAttemptResponse(response);
  });
  await page.goto(`${f.origin}/payment/return?attempt=${attemptId}&session_id=cs_test_fixture`);
  const response = await attemptResponse;
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => document.querySelector('[data-demo-checkout-state]')?.textContent.includes('Pago de prueba verificado')
    || document.querySelector('[data-demo-checkout-state]')?.textContent.includes('Paiement de test vérifié'));
  const current = await page.evaluate(() => ({
    config: window.__CN_LOCAL_DEMO__,
    status: document.querySelector('[data-demo-checkout-state]')?.textContent,
    summary: document.querySelector('[data-demo-checkout-period]')?.textContent,
    paymentMode: document.querySelector('.checkout-panel .fixture-label')?.textContent,
    paymentActionsHidden: [...document.querySelectorAll('[data-demo-payment-actions] button')].every((button) => button.hidden),
    holdExpiryHidden: document.querySelector('[data-demo-checkout-expiry]')?.hidden,
  }));
  assert.deepEqual(stripeResponses.map((entry) => entry[0]), [200, 200], JSON.stringify(stripeResponses));
  assert.match(current.status || '', /Paiement de test vérifié par le serveur/);
  assert.match(current.paymentMode || '', /Stripe test/);
  assert.ok(current.summary, 'return page restores the stay summary from the server');
  assert.equal(current.paymentActionsHidden, true);
  assert.equal(current.holdExpiryHidden, true, 'a verified reservation does not display the obsolete hold expiry');
  assert.equal(await page.locator('[data-paid-account-entry]').isVisible(), true);
  await page.locator('[data-paid-account-entry]').click();
  await page.locator('#email-form').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#email').inputValue(), 'paid.guest@example.com');
  const bootstrap = await page.evaluate(() => window.__CN_LOCAL_DEMO__);
  assert.equal(bootstrap.stripeTestEnabled, true);
  assert.equal(bootstrap.syntheticOnly, true);
  assert.deepEqual(errors, []);
});

test('Stripe return page stays pending when the browser supplies a session ID but the server attempt is still open', async (t) => {
  const attemptId = '4bd5ba5a-6b1f-4e76-9425-51757c7b125b';
  let flowId;
  let holdId;
  const stripeTestBookingService = {
    getAttemptStatus: (id) => ({ attemptId: id, flowId, holdId, status: 'OPEN' }),
    ownerOperationsSnapshot: () => ({ stripeTestAttempts: [], stripeTestExceptions: [] }),
  };
  const f = await fixture(t, { stripeTestBookingService });
  const demoHeaders = { 'Content-Type': 'application/json', 'X-Demo-Mail-Key': f.mailKey, Origin: f.origin, 'Sec-Fetch-Site': 'same-origin' };
  const flowResponse = await fetch(`${f.origin}/__test/checkout/flows`, { method: 'POST', headers: demoHeaders });
  flowId = (await flowResponse.json()).flowId;
  const quoteResponse = await fetch(`${f.origin}/__test/checkout/flows/${flowId}/quotes`, {
    method: 'POST', headers: demoHeaders,
    body: JSON.stringify({ checkIn: '2028-02-21', checkOut: '2028-02-23', guestCount: 2 }),
  });
  const quoteId = (await quoteResponse.json()).quoteId;
  const holdResponse = await fetch(`${f.origin}/__test/checkout/flows/${flowId}/holds`, {
    method: 'POST', headers: { ...demoHeaders, 'Idempotency-Key': 'stripe-pending-hold-001' }, body: JSON.stringify({ quoteId }),
  });
  holdId = (await holdResponse.json()).holdId;
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${f.origin}/payment/return?attempt=${attemptId}&session_id=cs_test_forged`);
  await page.waitForFunction(() => document.querySelector('[data-demo-checkout-state]')?.textContent.includes('en attente du webhook'));
  assert.match(await page.locator('[data-demo-checkout-state]').textContent(), /en attente du webhook/);
  assert.deepEqual(errors, []);
});

test('real browser journeys: FR/EN/ES login, wrong/expired/replayed/exhausted/throttled/resend, IDOR, logout', async (t) => {
  const f = await fixture(t, { otpTtlMs: 30_000, otpMaxAttempts: 2, ratePerEmail: 30 });
  const customerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('camille.chez-nours@example.com').id;
  f.db.prepare('INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
    'reservation-cn-m0-camille-history', customerId,
    JSON.stringify({ checkIn: '2028-03-10', checkOut: '2028-03-12' }),
    JSON.stringify({ currency: 'EUR', totalMinor: 22200 }), 1_900_000_000_000,
  );
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  for (const locale of ['fr', 'en', 'es']) {
    await openSignin(page, f.origin, locale);
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    const code = await revealCode(page);
    await page.locator('#otp').fill('111111');
    await page.locator('#otp-form button[type=submit]').click();
    await waitForOtpError(page);
    await page.locator('#otp').fill(code);
    await page.locator('#otp-form button[type=submit]').click();
    await page.locator('[data-reservation]').waitFor({ state: 'visible' });
    assert.match(await page.locator('[data-reservation-id]').textContent(), /reservation-cn-m0-001/);
    assert.equal(await page.locator('[data-reservation-history] button').count(), 2);
    await page.locator('[data-reservation-history] button').nth(1).click();
    await page.waitForFunction(() => document.querySelector('[data-reservation-id]')?.textContent === 'reservation-cn-m0-camille-history');
    assert.equal(await page.locator('[data-reservation-history] button[aria-pressed="true"]').count(), 1);
    await page.locator('[data-reservation-history] button').first().click();
    await page.waitForFunction(() => document.querySelector('[data-reservation-id]')?.textContent === 'reservation-cn-m0-001');
    const projections = await page.evaluate(async () => Promise.all([
      fetch('/reservations/reservation-cn-m0-other').then((r) => r.status),
      fetch('/reservations/absent').then((r) => r.status),
    ]));
    assert.deepEqual(projections, [404, 404]);
    const replay = await page.evaluate(async ({ email, code }) => {
      const response = await fetch('/auth/otp/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }) });
      return { status: response.status, body: await response.json() };
    }, { email: 'camille.chez-nours@example.com', code });
    assert.equal(replay.status, 401);
    assert.equal(replay.body.code, 'INVALID_OR_EXPIRED_CODE');
    await page.getByRole('button', { name: /déconnecter|sign out|cerrar sesión/i }).click();
    await page.locator('[data-screen="home"]:not([hidden])').waitFor();
  }

  // New challenge supersedes the earlier proof; browser remains on generic OTP state.
  await openSignin(page, f.origin);
  const superseded = await revealCode(page);
  let latest = superseded;
  for (let attempt = 0; attempt < 10 && latest === superseded; attempt += 1) {
    await page.getByRole('button', { name: /renvoyer|send another|enviar otro/i }).click();
    latest = await revealCode(page);
  }
  assert.notEqual(latest, superseded);
  const supersededResult = await verifyInBrowser(page, 'camille.chez-nours@example.com', superseded);
  assert.equal(supersededResult.status, 401);
  assert.equal(supersededResult.body.code, 'INVALID_OR_EXPIRED_CODE');

  // Expiry is controlled by advancing the injected service clock, not a sleep.
  await openSignin(page, f.origin, 'en');
  const expired = await revealCode(page);
  f.clock.value += 30_001;
  const expiredResult = await verifyInBrowser(page, 'camille.chez-nours@example.com', expired);
  assert.equal(expiredResult.status, 401);
  assert.equal(expiredResult.body.code, 'INVALID_OR_EXPIRED_CODE');

  // Exhausted attempts and request throttling keep the same generic browser message.
  await openSignin(page, f.origin, 'es');
  const exhausted = await revealCode(page);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.locator('#otp').fill('222222');
    await page.locator('#otp-form button[type=submit]').click();
    await waitForOtpError(page);
  }
  const exhaustedResult = await verifyInBrowser(page, 'camille.chez-nours@example.com', exhausted);
  assert.equal(exhaustedResult.status, 401);
  assert.equal(exhaustedResult.body.code, 'INVALID_OR_EXPIRED_CODE');

  // A separate isolated database makes request throttling deterministic.
  const throttle = await fixture(t, { ratePerEmail: 2 });
  const throttleContext = await throttle.browser.newContext();
  t.after(() => throttleContext.close());
  const throttlePage = await throttleContext.newPage();
  await openSignin(throttlePage, throttle.origin);
  await throttlePage.locator('[data-back-email]').click();
  await throttlePage.locator('#email-form button[type=submit]').click();
  await throttlePage.locator('#otp').waitFor({ state: 'visible' });
  await throttlePage.locator('[data-back-email]').click();
  await throttlePage.locator('#email-form button[type=submit]').click();
  await throttlePage.locator('#otp').waitFor({ state: 'visible' });
  assert.match(await throttlePage.locator('[data-global-status]').textContent(), /préparé|prepared|preparado/i);
  await throttlePage.locator('[data-back-email]').click();
  await throttlePage.locator('#email-form button[type=submit]').click();
  await throttlePage.locator('#otp').waitFor({ state: 'visible' });
  assert.match(await throttlePage.locator('[data-global-status]').textContent(), /préparé|prepared|preparado/i);
  assert.equal(errors.length, 0, errors.join('\n'));
});

test('a delayed specimen response for the previous stay cannot replace the selected stay document state', async (t) => {
  const f = await fixture(t);
  const customerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('camille.chez-nours@example.com').id;
  f.db.prepare('INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
    'reservation-cn-m0-camille-delayed-doc', customerId,
    JSON.stringify({ checkIn: '2028-03-10', checkOut: '2028-03-12' }),
    JSON.stringify({ currency: 'EUR', totalMinor: 22200 }), 1_900_000_000_000,
  );
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  let releaseOldDocument;
  let markOldDocumentIntercepted;
  const oldDocumentIntercepted = new Promise((resolve) => { markOldDocumentIntercepted = resolve; });
  await page.route('**/api/v1/me/reservations/reservation-cn-m0-001/documents/specimen', async (route) => {
    await new Promise((resolve) => { releaseOldDocument = resolve; markOldDocumentIntercepted(); });
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      reservationId: 'reservation-cn-m0-001', documentId: 'specimen-old-stay-001', sequence: 7, locale: 'fr',
      createdAt: '2028-01-01T00:00:00.000Z', sha256: 'a'.repeat(64),
      downloadPath: '/api/v1/me/reservations/reservation-cn-m0-001/documents/specimen-old-stay-001',
    }) });
  });
  t.after(() => releaseOldDocument?.());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openSignin(page, f.origin, 'fr');
  const code = await revealCode(page);
  await page.locator('#otp').fill(code);
  await page.locator('#otp-form button[type=submit]').click();
  await page.locator('[data-reservation-id]').waitFor({ state: 'visible' });
  await page.locator('[data-document-specimen-create]').click();
  await oldDocumentIntercepted;
  await page.locator('[data-reservation-history] button').nth(1).click();
  await page.waitForFunction(() => document.querySelector('[data-reservation-id]')?.textContent === 'reservation-cn-m0-camille-delayed-doc');
  releaseOldDocument();
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('[data-document-specimen-metadata]').isHidden(), true);
  assert.equal(await page.locator('[data-document-specimen-status]').isHidden(), true);
  assert.equal(await page.locator('[data-document-specimen-create]').isDisabled(), false);
  assert.deepEqual(errors, []);
});

test('real browser calendar selection reveals an illustrative quote in all locales and stays non-bookable', async (t) => {
  const f = await fixture(t);
  const browserContext = await f.browser.newContext();
  t.after(() => browserContext.close());
  const page = await browserContext.newPage();
  await page.goto(`${f.origin}/?local-demo=1`);
  assert.match(await page.locator('[data-property-capacity]').textContent(), /Capacité maximale : 6 voyageurs/);
  await page.locator('[data-availability-entry]').click();
  await page.locator('[data-calendar-days] [data-calendar-date]').first().waitFor();
  assert.match(await page.locator('[data-quote-empty]').textContent(), /arriv|arrival|llegada/i);
  const calendarDates = page.locator('[data-calendar-days] [data-calendar-date]');
  const enabledDates = page.locator('[data-calendar-days] .calendar-open:not([disabled])');
  const month = new Date().toISOString().slice(0, 7);
  assert.equal(await calendarDates.count(), new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate());
  await enabledDates.first().waitFor();
  const openValues = await enabledDates.evaluateAll((buttons) => buttons.map((button) => button.dataset.calendarDate));
  const pair = openValues.slice(0, -1).map((value, index) => [value, openValues[index + 1]]).find(([from, to]) => (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) === 86_400_000);
  assert.ok(pair, 'calendar should expose two adjacent open dates');
  await page.locator(`[data-calendar-date="${pair[0]}"]`).click();
  await page.locator(`[data-calendar-date="${pair[1]}"]`).click();
  await page.locator('[data-quote-details]').waitFor({ state: 'visible' });
  assert.match(await page.locator('[data-booking-dates] [name=from]').inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(await page.locator('[data-booking-dates] [name=to]').inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(await page.locator('[data-quote-total]').textContent(), /€|EUR/);
  assert.match(await page.locator('[data-quote-period]').textContent(), /\d/);
  assert.match(await page.locator('[data-quote-panel] .quote-warning').textContent(), /maquette|mockup|maqueta/i);
  assert.match(await page.locator('[data-i18n="bookingDisabled"]').textContent(), /fermée|closed|cerrada/i);
  assert.equal(await page.locator('a[href*="payment"],button[data-checkout]').count(), 0);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.match(await page.locator('[data-property-capacity]').textContent(), /Maximum occupancy: 6 guests/);
  assert.match(await page.locator('[data-quote-panel] .quote-warning').textContent(), /mockup amounts/i);
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  assert.match(await page.locator('[data-property-capacity]').textContent(), /Capacidad máxima: 6 viajeros/);
  assert.match(await page.locator('[data-i18n="bookingDisabled"]').textContent(), /seguirá cerrada/i);
  await page.locator('[data-booking-entry]').click();
  await page.locator('[data-screen="booking"]:not([hidden])').waitFor();
  const nationality = page.locator('[data-booker-nationality]');
  const travellerCount = page.locator('[data-traveller-count-input]');
  assert.equal(await travellerCount.getAttribute('max'), '6');
  assert.match(await page.locator('[data-traveller-capacity]').textContent(), /6/);
  await travellerCount.fill('7');
  assert.equal(await travellerCount.evaluate((input) => input.validity.rangeOverflow), true);
  await travellerCount.fill('2');
  assert.ok(await nationality.locator('option').count() > 190, 'recognized country/region options should be available');
  assert.deepEqual(await nationality.locator('option').evaluateAll((options) => options.slice(1, 3).map((option) => option.value)), ['FR', 'ES']);
  await nationality.selectOption('FR');
  await page.locator('[data-traveller-count-input]').fill('2');
  assert.equal(await page.locator('[data-traveller-list]').isHidden(), true);
  await nationality.selectOption('ES');
  assert.equal(await page.locator('[data-traveller-list]').isVisible(), true);
  assert.equal(await page.locator('[data-traveller-list] input').count(), 2);
  assert.deepEqual(await page.locator('[data-traveller-list] input').evaluateAll((inputs) => inputs.map((input) => input.required)), [true, true]);
});

test('direct checkout itemizes the cleaning fee, tourist tax and refundable deposit', async (t) => {
  let submitted;
  const f = await fixture(t, {
    smoobuPricing: {
      readMaxGuests: async () => 4,
      readNights: async dates => dates.map(date => ({ date, status: 'AVAILABLE', priceMinor: 12000 })),
      readQuote: async () => ({ available: true, totalMinor: 24648, cleaningFeeMinor: 6000, touristTaxMinor: 648 }),
    },
    smoobuGuestCheckout: {
      readDepositMinor: async () => 25000,
      async start(booking) { submitted = booking; return {}; },
      async status() {
        return { ...submitted, bookingId: 99, state: 'confirmed', stripeState: 'paid',
          totalMinor: 24648, cleaningFeeMinor: 6000, touristTaxMinor: 648, depositMinor: 25000, paymentTotalMinor: 49648, currency: 'EUR' };
      },
    },
  });
  const page = await f.browser.newPage();
  await page.goto(f.origin);
  await page.locator('#analytics-reject').click();
  assert.match(await page.locator('[data-property-capacity]').textContent(), /4 voyageurs/);
  await page.locator('[data-availability-entry]').click();
  const availableDates = page.locator('[data-calendar-days] .calendar-open:not([disabled])');
  if (await availableDates.count() < 2) await page.locator('[data-calendar-next]').click();
  await availableDates.first().click();
  await availableDates.nth(1).click();
  const quoteDeposit = page.locator('[data-guest-deposit="quote"]');
  await quoteDeposit.waitFor({ state: 'visible' });
  assert.match(await quoteDeposit.textContent(), /Caution remboursable\s*250/);
  assert.match(await page.locator('[data-guest-cleaning="quote"]').textContent(), /Frais de ménage\s*60/);
  assert.match(await page.locator('[data-quote-accommodation]').textContent(), /180/);
  assert.match(await page.locator('[data-guest-tourist-tax="quote"]').textContent(), /Taxe de séjour\s*6,48/);
  assert.match(await page.locator('[data-quote-total]').textContent(), /496/);
  await page.locator('[data-locale="en"]').click();
  assert.match(await quoteDeposit.textContent(), /Refundable security deposit/);
  assert.equal(await page.locator('[data-guest-cleaning="quote"] dt').textContent(), 'Cleaning fee');
  assert.match(await page.locator('[data-guest-cleaning="quote"] [data-cleaning-amount]').textContent(), /60/);
  await page.locator('[data-booking-entry]').click();
  assert.match(await page.locator('[data-guest-deposit="summary"]').textContent(), /250/);
  assert.match(await page.locator('[data-guest-cleaning="summary"] [data-cleaning-amount]').textContent(), /60/);
  assert.match(await page.locator('[data-guest-tourist-tax="summary"]').textContent(), /Tourist tax\s*€6\.48/);
  assert.match(await page.locator('[data-booking-summary-total]').textContent(), /496/);
  await page.locator('[name=bookerFirstName]').fill('Camille');
  await page.locator('[name=bookerLastName]').fill('Exemple');
  await page.locator('[name=bookerEmail]').fill('camille@example.com');
  await page.locator('[data-booker-nationality]').selectOption('FR');
  const pay = page.locator('[data-demo-checkout-submit]');
  const acceptance = page.locator('[name=acceptBookingTerms]');
  const terms = page.locator('[data-booking-terms-scroll]');
  await terms.locator('#article-16').waitFor();
  assert.equal(await terms.getAttribute('lang'), 'en');
  assert.equal(await acceptance.isChecked(), false);
  assert.equal(await acceptance.isDisabled(), true);
  assert.equal(await pay.isDisabled(), true);
  const disabledWidth = (await pay.boundingBox()).width;
  await terms.press('PageDown');
  await page.waitForFunction(() => document.querySelector('[data-booking-terms-scroll]').scrollTop > 0);
  assert.equal(await acceptance.isDisabled(), true);
  await terms.press('End');
  await page.locator('[name=acceptBookingTerms]:enabled').waitFor();
  await page.locator('[data-locale="es"]').click();
  await page.locator('[data-booking-terms-scroll][lang="es"] #article-16').waitFor();
  assert.equal(await acceptance.isDisabled(), true);
  await terms.press('End');
  await page.locator('[name=acceptBookingTerms]:enabled').waitFor();
  assert.equal(await page.locator('[name=bookerFirstName]').inputValue(), 'Camille');
  assert.equal(await pay.isDisabled(), true);
  await acceptance.check();
  assert.equal(await pay.isEnabled(), true);
  assert.equal((await pay.boundingBox()).width, disabledWidth);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = (await pay.boundingBox()).width;
  assert.ok((await acceptance.boundingBox()).height < 24);
  await acceptance.uncheck();
  assert.equal((await pay.boundingBox()).width, mobileWidth);
  await acceptance.check();
  await pay.click();
  const receiptDeposit = page.locator('[data-guest-deposit="return"]');
  await receiptDeposit.waitFor({ state: 'visible' });
  assert.match(await receiptDeposit.textContent(), /250/);
  assert.match(await page.locator('[data-guest-cleaning="return"] [data-cleaning-amount]').textContent(), /60/);
  assert.match(await page.locator('[data-guest-tourist-tax="return"]').textContent(), /Tasa turística\s*6,48/);
  assert.match(await page.locator('[data-demo-checkout-total]').textContent(), /496/);
  assert.equal(submitted.expectedMinor, 24648);
  assert.equal(submitted.expectedDepositMinor, 25000);
  assert.equal(submitted.termsAcceptance.version, '2026-12-16');
  assert.equal(submitted.termsAcceptance.language, 'es');
  assert.equal(submitted.termsAcceptance.scrolledToEnd, true);
  assert.match(submitted.termsAcceptance.sha256, /^[a-f0-9]{64}$/);
  assert.equal(submitted.guestFirstName, 'Camille');
  assert.equal(submitted.guestLastName, 'Exemple');
});

test('browser checkout persists an atomic hold and keeps browser return separate from simulated payment event', async (t) => {
  const f = await fixture(t);
  f.clock.value = Date.parse('2028-01-01T12:00:00.000Z');
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let droppedHoldResponse = false;
  await page.route('**/__test/checkout/flows/**', async (route) => {
    if (!droppedHoldResponse && route.request().method() === 'POST' && route.request().url().endsWith('/holds')) {
      droppedHoldResponse = true;
      const committed = await route.fetch();
      assert.equal(committed.status(), 201);
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ code: 'SYNTHETIC_RESPONSE_DROPPED' }) });
      return;
    }
    await route.continue();
  });
  await page.goto(`${f.origin}/?local-demo=1`);
  await page.locator('[data-availability-entry]').click();
  const checkoutDates = page.locator('[data-calendar-days] .calendar-open:not([disabled])');
  await checkoutDates.first().waitFor();
  const checkoutValues = await checkoutDates.evaluateAll((buttons) => buttons.map((button) => button.dataset.calendarDate));
  const checkoutPair = checkoutValues.slice(0, -1).map((value, index) => [value, checkoutValues[index + 1]]).find(([from, to]) => (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) === 86_400_000);
  assert.ok(checkoutPair, 'calendar should expose two adjacent open dates');
  await page.locator(`[data-calendar-date="${checkoutPair[0]}"]`).click();
  await page.locator(`[data-calendar-date="${checkoutPair[1]}"]`).click();
  await page.locator('[data-booking-entry]').click();
  await page.locator('[name=bookerFirstName]').fill('Camille');
  await page.locator('[name=bookerLastName]').fill('Exemple');
  await page.locator('[name=bookerEmail]').fill('camille@example.com');
  await page.locator('[data-booker-nationality]').selectOption('FR');
  await page.locator('[data-traveller-count-input]').fill('2');
  assert.equal(await page.locator('[data-demo-checkout-submit]').isDisabled(), false);
  assert.equal(await page.locator('[data-booking-form]').evaluate((form) => form.checkValidity()), true);
  const firstHoldResponse = page.waitForResponse((response) => response.url().endsWith('/holds') && response.request().method() === 'POST');
  await page.locator('[data-demo-checkout-submit]').click();
  assert.equal((await firstHoldResponse).status(), 503);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_holds').get().n, 1);
  await page.locator('[data-demo-checkout-submit]').click();
  await page.locator('[data-screen="checkout"]:not([hidden])').waitFor();
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_holds').get().n, 1);
  assert.match(await page.locator('[data-demo-checkout-period]').textContent(), /\d.*\d/);
  assert.match(await page.locator('[data-demo-checkout-state]').textContent(), /prêt|ready|listo/i);
  assert.match(await page.locator('[data-demo-checkout-expiry]').textContent(), /2028/);

  assert.equal(await page.locator('[data-demo-return]').count(), 0);
  assert.equal(await page.locator('[data-demo-event]').count(), 0);
  assert.deepEqual(errors, []);
});

test('320px keyboard journey keeps the guest flow usable without horizontal page overflow', async (t) => {
  const f = await fixture(t);
  const context = await f.browser.newContext({ viewport: { width: 320, height: 800 }, reducedMotion: 'reduce' });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(`${f.origin}/?local-demo=1`);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('skip-link')), true);
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
  const noHorizontalOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  assert.equal(await noHorizontalOverflow(), true, 'home should fit a 320 CSS-pixel viewport');

  await page.locator('[data-availability-entry]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-screen="availability"]:not([hidden])').waitFor();
  assert.equal(await noHorizontalOverflow(), true, 'availability and quote should fit a 320 CSS-pixel viewport');
  // Move to a fully future month so this journey is deterministic regardless of
  // the day on which the suite runs. Past-date greying is covered separately.
  const initialCalendarMonth = await page.locator('[data-calendar-month]').textContent();
  await page.locator('[data-calendar-next]').click();
  await page.waitForFunction((previous) => document.querySelector('[data-calendar-month]')?.textContent !== previous, initialCalendarMonth);
  // Month navigation renders the new label before the availability request
  // completes. Wait for the projected nights as well so the keyboard journey
  // never samples a transient empty calendar.
  await page.waitForFunction(() => document.querySelectorAll('[data-calendar-days] .calendar-open:not([disabled])').length > 1);
  const keyboardDates = page.locator('[data-calendar-days] .calendar-open:not([disabled])');
  const keyboardValues = await keyboardDates.evaluateAll((buttons) => buttons.map((button) => button.dataset.calendarDate));
  const keyboardPair = keyboardValues.slice(0, -1).map((value, index) => [value, keyboardValues[index + 1]]).find(([from, to]) => (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) === 86_400_000);
  assert.ok(keyboardPair, 'calendar should expose two adjacent open dates');
  await page.locator(`[data-calendar-date="${keyboardPair[0]}"]`).focus();
  await page.keyboard.press('Enter');
  await page.locator(`[data-calendar-date="${keyboardPair[1]}"]`).focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-quote-details]').waitFor({ state: 'visible' });
  await page.locator('[data-booking-entry]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-screen="booking"]:not([hidden])').waitFor();
  assert.equal(await noHorizontalOverflow(), true, 'booking details should fit a 320 CSS-pixel viewport');
  assert.equal(await page.locator('[data-booking-form]').isVisible(), true);
});

test('owner subdomain completes password and TOTP sign-in before showing French operations', async (t) => {
  const exceptionId = '123e4567-e89b-42d3-a456-426614174000';
  let reviewedException = null;
  const stripeTestBookingService = {
    ownerOperationsSnapshot: () => ({
      stripeTestAttempts: [],
      stripeTestExceptions: reviewedException ? [] : [{
        exceptionId, attemptId: null, eventId: 'evt_synthetic_unlinked', exceptionCode: 'STRIPE_EVENT_UNLINKED',
        status: 'OPEN', correlationId: 'corr_synthetic_unlinked', createdAt: new Date(2_000_000_000_000).toISOString(),
      }],
      reviewedStripeTestExceptions: reviewedException ? [reviewedException] : [],
    }),
    reviewUnlinkedEventException: (id, ownerCustomerId, note) => {
      assert.equal(id, exceptionId);
      reviewedException = { exceptionId: id, eventId: 'evt_synthetic_unlinked', exceptionCode: 'STRIPE_EVENT_UNLINKED', reviewNote: note, reviewedAt: new Date(2_000_000_000_000).toISOString() };
      return { ...reviewedException, status: 'RESOLVED', paymentStateChanged: false, inventoryStateChanged: false, ownerCustomerId };
    },
  };
  const f = await fixture(t, { stripeTestBookingService });
  const expiredFlow = f.bookingDemoService.createFlow();
  const expiredQuote = f.bookingDemoService.createQuote(expiredFlow.flowId, { checkIn: '2028-02-21', checkOut: '2028-02-23', guestCount: 3 });
  const expiredHold = f.bookingDemoService.createHold(expiredFlow.flowId, expiredQuote.quoteId, 'owner-browser-expired-hold');
  f.clock.value += 1_800_001;
  const activeFlow = f.bookingDemoService.createFlow();
  const activeQuote = f.bookingDemoService.createQuote(activeFlow.flowId, { checkIn: '2028-02-16', checkOut: '2028-02-18', guestCount: 2 });
  const activeHold = f.bookingDemoService.createHold(activeFlow.flowId, activeQuote.quoteId, 'owner-browser-active-hold');
  const context = await f.browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const ownerOrigin = f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost');
  await page.goto(`${ownerOrigin}/?local-demo=1`);
  await page.locator('#owner-password-form').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-locale]').first().isVisible(), false);
  assert.equal(await page.locator('[data-owner-content]').isVisible(), false);

  await page.locator('#owner-email').fill('owner.chez-nours@example.com');
  await page.locator('#owner-password').fill(f.ownerPassword);
  await page.locator('#owner-password-form button[type="submit"]').click();
  await page.locator('#owner-mfa-form').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-owner-content]').isVisible(), false);

  await page.locator('#owner-mfa-code').fill(totp(f.ownerTotpSecret, f.clock.value).code);
  await page.locator('#owner-mfa-form button[type="submit"]').click();
  await page.locator('[data-owner-content]').waitFor({ state: 'visible' });
  assert.match(await page.locator('[data-screen="owner"]').textContent(), /Vue des opérations/);
  assert.match(await page.locator('[data-owner-channel-age]').textContent(), /dernière synchronisation/i);
  assert.match(await page.locator('.owner-alert').textContent(), /données de canal d’exemple sont périmées/i);
  assert.equal(await page.locator('[data-locale]').first().isVisible(), false);
  const reservations = await page.locator('[data-owner-reservations]').textContent();
  assert.match(reservations, /reservation-cn-m0-001/);
  assert.doesNotMatch(reservations, /@|camille\.chez-nours/i);
  const holds = await page.locator('[data-owner-holds]').textContent();
  assert.match(holds, new RegExp(activeHold.holdId));
  assert.match(holds, new RegExp(expiredHold.holdId));
  assert.match(holds, /Active|Actif/i);
  assert.match(holds, /Expirée|Expired|Caduc/i);
  const reviewForm = page.locator('.owner-exception-review');
  await reviewForm.locator('textarea').fill('Reviewed synthetic event; no matching local attempt.');
  await reviewForm.getByRole('button', { name: /fermer l’exception/i }).click();
  await page.getByText(/Revue enregistrée · aucun paiement ni inventaire modifié/).waitFor();
  assert.match(await page.locator('[data-owner-work-items]').textContent(), /no matching local attempt/i);
});
