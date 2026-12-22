import { readFile, rename, writeFile } from 'node:fs/promises';

const RETRY_MS = 60 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const parisDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short' });

export function createMeteoblueForecast({ apiKey, keyFile, cacheFile, fetchImpl = fetch, now = Date.now }) {
  const cache = cacheFile
    ? readFile(cacheFile, 'utf8').then(JSON.parse).then(value => new Map(
      Object.entries(value).filter(([date, entry]) => ISO_DAY.test(date) && Array.isArray(entry?.days)
        && Number.isInteger(entry.attempts) && Number.isFinite(entry.retryAt)),
    )).catch(() => new Map())
    : Promise.resolve(new Map());
  let pending;

  async function refresh(key) {
    const url = new URL('https://my.meteoblue.com/packages/basic-day');
    // Cauterets village. The same forecast serves every stay.
    url.search = new URLSearchParams({
      lat: '42.89', lon: '-0.11', asl: '850', temperature: 'C', format: 'json', apikey: key,
    });
    try {
      const response = await fetchImpl(url, {
        headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return [];
      }
      const { data_day: daily } = await response.json();
      if (!Array.isArray(daily?.time)) return [];
      return daily.time.slice(0, 7).flatMap((date, index) => {
        const low = daily.temperature_min?.[index];
        const high = daily.temperature_max?.[index];
        const chance = daily.precipitation_probability?.[index];
        const pictocode = daily.pictocode?.[index];
        if (typeof date !== 'string' || !ISO_DAY.test(date) || !Number.isFinite(low) || !Number.isFinite(high)) return [];
        return [{
          date, low, high,
          precipitationChance: Number.isFinite(chance) && chance >= 0 && chance <= 100 ? chance : null,
          ...(Number.isInteger(pictocode) ? { pictocode } : {}),
        }];
      });
    } catch {
      return [];
    }
  }

  async function save(snapshots) {
    if (!cacheFile) return;
    try {
      await writeFile(cacheFile + '.next', JSON.stringify(Object.fromEntries(snapshots)), { mode: 0o600 });
      await rename(cacheFile + '.next', cacheFile);
    } catch { /* The in-memory request limit still applies. */ }
  }

  async function refreshToday(snapshots, today, previous) {
    const key = keyFile ? await readFile(keyFile, 'utf8').then(value => value.trim()).catch(() => '') : apiKey;
    if (!key) return null;
    const entry = { days: [], attempts: (previous?.attempts ?? 0) + 1, retryAt: now() + RETRY_MS };
    snapshots.set(today, entry);
    for (const date of [...snapshots.keys()].sort().slice(0, -14)) snapshots.delete(date);
    // Record the attempt before the network call so a restart cannot repeat it.
    await save(snapshots);
    entry.days = await refresh(key);
    await save(snapshots);
    return entry.days;
  }

  return async function readForecast({ arrival } = {}) {
    const snapshots = await cache;
    const today = parisDate.format(now());
    const current = snapshots.get(today);
    const staySnapshot = ISO_DAY.test(arrival) && arrival <= today
      ? [...snapshots.keys()].sort().find(date => date >= arrival && date <= today
          && snapshots.get(date).days.some(day => day.date === today))
      : undefined;
    if (staySnapshot) return snapshots.get(staySnapshot).days;
    if (pending) return pending;
    if (current && (current.days.length || current.attempts >= 2 || now() < current.retryAt)) return current.days;
    pending = refreshToday(snapshots, today, current).finally(() => { pending = undefined; });
    return pending;
  };
}
