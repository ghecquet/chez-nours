const CACHE_MS = 4 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function createMeteoblueForecast({ apiKey, fetchImpl = fetch, now = Date.now }) {
  const url = new URL('https://my.meteoblue.com/packages/basic-day');
  // Cauterets village. The same forecast serves every stay.
  url.search = new URLSearchParams({
    lat: '42.89', lon: '-0.11', asl: '850', temperature: 'C', format: 'json', apikey: apiKey,
  });
  let days = [];
  let nextRead = 0;
  let pending;

  async function refresh() {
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
        if (typeof date !== 'string' || !ISO_DAY.test(date) || !Number.isFinite(low) || !Number.isFinite(high)) return [];
        return [{ date, low, high, precipitationChance: Number.isFinite(chance) && chance >= 0 && chance <= 100 ? chance : null }];
      });
    } catch {
      return [];
    }
  }

  return async function readForecast() {
    if (now() < nextRead) return days;
    pending ??= refresh().then(forecast => {
      days = forecast;
      nextRead = now() + (days.length ? CACHE_MS : RETRY_MS);
      return days;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}
