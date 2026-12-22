import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createMeteoblueForecast } from '../server/meteoblue-forecast.mjs';

test('Meteoblue forecast coalesces requests, caches village data and retries after a failure', async () => {
  let time = Date.parse('2026-12-15T08:00:00Z');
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
        pictocode: [9, null, 1],
      } });
    },
  });
  const expected = [
    { date: '2026-12-15', low: -3, high: 5, precipitationChance: 0, pictocode: 9 },
    { date: '2026-12-16', low: 1, high: 6, precipitationChance: null },
  ];
  assert.deepEqual(await Promise.all([forecast(), forecast()]), [expected, expected]);
  assert.equal(calls, 1);
  time += 4 * 60 * 60 * 1000;
  assert.deepEqual(await forecast(), expected);
  assert.equal(calls, 1);
  time += 24 * 60 * 60 * 1000;
  assert.deepEqual(await forecast(), []);
  assert.deepEqual(await forecast(), []);
  assert.equal(calls, 2);
  time += 60 * 60 * 1000;
  assert.deepEqual(await forecast(), expected);
  assert.equal(calls, 3);
});

test('arrival day gets a fresh forecast and later visits reuse it, including after a restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'chez-nours-weather-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let time = Date.parse('2026-12-14T20:00:00Z');
  let calls = 0;
  const options = {
    apiKey: 'fixture-key', cacheFile: join(dir, 'forecast.json'), now: () => time,
    fetchImpl: async () => {
      calls++;
      return Response.json({ data_day: {
        time: ['2026-12-15', '2026-12-16', '2026-12-17'],
        temperature_min: [-3, 1, 0], temperature_max: [calls, 6, 8],
      } });
    },
  };
  const stay = { arrival: '2026-12-15' };
  const read = createMeteoblueForecast(options);
  assert.equal((await read(stay))[0].high, 1);
  time = Date.parse('2026-12-14T23:10:00Z'); // Already arrival day in Paris.
  assert.equal((await read(stay))[0].high, 2);
  const restarted = createMeteoblueForecast(options);
  time = Date.parse('2026-12-16T08:00:00Z');
  assert.equal((await restarted(stay))[0].high, 2);
  assert.equal(calls, 2);
  assert.equal((await restarted({ arrival: '2026-12-16' }))[0].high, 3);
  assert.equal((await restarted(stay))[0].high, 2);
  assert.equal(calls, 3);
});
