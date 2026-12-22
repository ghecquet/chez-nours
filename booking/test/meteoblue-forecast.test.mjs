import assert from 'node:assert/strict';
import test from 'node:test';
import { createMeteoblueForecast } from '../server/meteoblue-forecast.mjs';

test('Meteoblue forecast coalesces requests, caches village data and retries after a failure', async () => {
  let time = 0;
  let calls = 0;
  const forecast = createMeteoblueForecast({
    apiKey: 'fixture-key',
    now: () => time,
    fetchImpl: async (url, options) => {
      assert.equal(url.origin + url.pathname, 'https://my.meteoblue.com/packages/basic-day');
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        lat: '42.89', lon: '-0.11', asl: '850', temperature: 'C', format: 'json', apikey: 'fixture-key',
      });
      assert.equal(options.redirect, 'error');
      calls++;
      if (calls === 2) return new Response(null, { status: 503 });
      return Response.json({ data_day: {
        time: ['2026-12-15', '2026-12-16', '2026-12-17'],
        temperature_min: [-3, 1, null], temperature_max: [5, 6, 8], precipitation_probability: [0, null, 50],
      } });
    },
  });
  const expected = [
    { date: '2026-12-15', low: -3, high: 5, precipitationChance: 0 },
    { date: '2026-12-16', low: 1, high: 6, precipitationChance: null },
  ];
  assert.deepEqual(await Promise.all([forecast(), forecast()]), [expected, expected]);
  assert.equal(calls, 1);
  time += 4 * 60 * 60 * 1000;
  assert.deepEqual(await forecast(), []);
  assert.deepEqual(await forecast(), []);
  assert.equal(calls, 2);
  time += 10 * 60 * 1000;
  assert.deepEqual(await forecast(), expected);
  assert.equal(calls, 3);
});
