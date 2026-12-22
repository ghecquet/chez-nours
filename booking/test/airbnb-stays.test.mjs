import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { createAirbnbStays } from '../server/airbnb-stays.mjs';
import { createBookingServer } from '../server/app.mjs';
import { readSmoobuGuidePin } from '../server/guide-pdf.mjs';
import { sha256 } from '../services/identity/src/security.mjs';

const event = { action: 'newReservation', user: 8, data: { id: 100, apartment: { id: 7 } } };

function fixture() {
  let now = Date.parse('2026-12-14T12:00:00Z');
  const booking = {
    id: 100, apartment: { id: 7 }, channel: { name: 'Airbnb' },
    type: 'reservation', 'is-blocked-booking': false,
    'reference-id': 'HMTEST1234', 'created-at': '2026-12-10 15:00',
    arrival: '2026-12-15', departure: '2026-12-18',
  };
  const writes = [];
  const reads = [];
  let field = null;
  const stays = createAirbnbStays({
    key: 'test', secret: 'test', linkSecret: 'x'.repeat(32), origin: 'https://staging.chez-nours.com',
    pricing: { readIdentity: async () => ({ apartmentId: 7, customerId: 8 }) }, now: () => now,
    async fetchImpl(url, options) {
      if (options.method === 'POST') {
        writes.push(JSON.parse(options.body));
        field = { id: 13, ...writes.at(-1) };
        return Response.json({ status: 201 }, { status: 201 });
      }
      reads.push(url.pathname);
      if (url.pathname === '/api/reservations/100') return Response.json(booking);
      if (url.pathname === '/api/reservations') return Response.json({ bookings: [booking], page: 1, page_count: 1 });
      if (url.pathname === '/api/custom-placeholders') return Response.json({ customPlaceholders: field ? [field] : [] });
      throw new Error('Unexpected provider request');
    },
  });
  return { booking, stays, writes, reads, setTime: value => { now = Date.parse(value); } };
}

test('Smoobu webhook and reconciliation set one booking-specific link, with canonical reservation checks', async () => {
  const { booking, stays, writes, reads, setTime } = fixture();
  assert.equal(await stays.ingest({ ...event, user: 9 }), false);
  assert.equal(await stays.ingest({ ...event, data: { ...event.data, apartment: { id: 99 } } }), false);
  assert.deepEqual(reads, []);
  booking.channel.name = 'Direct';
  assert.equal(await stays.ingest(event), false);
  booking.channel.name = 'Airbnb';
  await Promise.all([stays.ingest(event), stays.ingest(event), stays.reconcile()]);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, 'stayLink');
  assert.equal(writes[0].type, 1);
  assert.equal(writes[0].foreignId, 100);
  const target = new URL(writes[0].defaultValue);
  assert.equal(target.pathname, '/mon-sejour/');
  assert.equal(target.search, '');
  const token = target.hash.slice(1);
  const legacySign = value => createHmac('sha256', 'x'.repeat(32))
    .update(JSON.stringify(['https://staging.chez-nours.com', 'chezNoursStayLink', value]))
    .digest('base64url');
  const legacyPayload = '100.' + legacySign(['100', 'HMTEST1234', '2026-12-10 15:00']);
  assert.equal(token, legacyPayload + '.' + legacySign(legacyPayload));
  const count = reads.length;
  assert.equal(await stays.fromToken(token.replace(/^100/, '101')), null);
  assert.equal(reads.length, count);
  assert.deepEqual(await stays.fromToken(token), {
    reference: 'HMTEST1234', arrival: '2026-12-15', departure: '2026-12-18', guideAvailable: true,
  });
  booking.departure = '2026-12-19';
  assert.equal((await stays.fromToken(token)).departure, '2026-12-19');
  assert.equal(await stays.ingest({ ...event, action: 'updateReservation' }), false);
  booking['reference-id'] = 'REASSIGNED';
  assert.equal(await stays.fromToken(token), null);
  assert.equal(await stays.ingest({ ...event, action: 'updateReservation' }), true);
  assert.notEqual(writes.at(-1).defaultValue, writes[0].defaultValue);
  const currentToken = new URL(writes.at(-1).defaultValue).hash.slice(1);
  booking.type = 'cancellation';
  assert.equal(await stays.fromToken(currentToken), null);
  booking.type = 'reservation';
  setTime('2026-12-20T08:00:00Z');
  assert.equal(await stays.fromToken(currentToken), null);
});

test('the Airbnb PDF is available before arrival with a valid stay link and is revoked on cancellation', async t => {
  const { booking, stays, writes } = fixture();
  const directory = await mkdtemp(join(tmpdir(), 'chez-nours-guide-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, 'fr.pdf'), '%PDF-private-fixture');
  const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));
  let origin;
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 4 }, expectedOrigin: () => origin, publicDirectory, guidePdfDirectory: directory,
    demoMailKey: 'fixture',
    airbnbStays: stays, airbnbWebhookToken: 'receiver-token',
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  const webhook = token => fetch(origin + '/api/v1/webhooks/smoobu-airbnb?token=' + token, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event),
  });
  assert.equal((await webhook('wrong')).status, 404);
  assert.deepEqual(await (await webhook('receiver-token')).json(), { received: true, synced: true });

  const guide = origin + '/airbnb/guide/fr.pdf';
  const weather = origin + '/airbnb/weather';
  const account = await fetch(origin + '/airbnb/');
  assert.equal(account.status, 200);
  assert.match(await account.text(), /data-screen="account"/);
  assert.equal((await fetch(guide)).status, 404);
  assert.equal((await fetch(weather)).status, 404);
  const token = new URL(writes[0].defaultValue).hash.slice(1);
  const session = await fetch(origin + '/airbnb/session', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
  });
  assert.equal(session.status, 200);
  const cookie = session.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  const headers = { Cookie: cookie.split(';')[0] };
  assert.deepEqual(await (await fetch(weather, { headers })).json(), { days: null });
  const guideDetails = await fetch(origin + '/airbnb/guide?locale=fr', { headers });
  assert.deepEqual((await guideDetails.json()).pdfLocales, ['fr', 'en', 'es']);
  const response = await fetch(guide, { headers });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('content-disposition'), /^attachment; filename=".*\.pdf"$/);
  assert.equal(await response.text(), '%PDF-private-fixture');
  assert.equal((await fetch(origin + '/airbnb/guide/es.pdf', { headers })).status, 404);
  booking.type = 'cancellation';
  assert.equal((await fetch(guide, { headers })).status, 404);
  assert.equal((await fetch(weather, { headers })).status, 404);
  const logout = await fetch(origin + '/airbnb/logout', { method: 'POST', headers: { Origin: origin } });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /^__Secure-cn_airbnb=; Max-Age=0; Path=\/airbnb\/;/);
});

test('a valid stay link gets its Igloohome PIN and filled guide before check-in', async t => {
  const { booking, stays, writes, setTime } = fixture();
  const directory = await mkdtemp(join(tmpdir(), 'chez-nours-guide-access-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const guideCredentialsFile = join(directory, 'credentials.json');
  await writeFile(guideCredentialsFile, JSON.stringify({
    wifiPassword: 'fixture-wifi', skiLockerCode: '0000', propertyAddress: 'Fixture address',
    buildingEntranceCode: 'A0297#',
  }), { mode: 0o600 });
  let placeholderReads = 0;
  let available = true;
  const readGuidePin = id => readSmoobuGuidePin({
    key: 'test', secret: 'test',
    async fetchImpl(url, options) {
      assert.equal(url.pathname, '/api/reservations/100/placeholders');
      assert.equal(options.method, 'GET');
      placeholderReads++;
      return Response.json({ placeholders: [
        { key: 'guestEmail', value: 'fixture@example.com' },
        { key: 'igloohomeLockCode', value: available ? '001234' : '' },
      ] });
    },
  }, id);
  let origin;
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 4 }, expectedOrigin: () => origin,
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
    guidePdfDirectory: fileURLToPath(new URL('../server/guide-templates/', import.meta.url)),
    guideTemplates: true, guideCredentialsFile, readGuidePin, demoMailKey: 'fixture', airbnbStays: stays,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  await stays.ingest(event);
  const token = new URL(writes[0].defaultValue).hash.slice(1);
  const session = await fetch(origin + '/airbnb/session', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
  });
  assert.equal(session.status, 200);
  const headers = { Cookie: session.headers.get('set-cookie').split(';')[0] };
  const guide = origin + '/airbnb/guide';
  const download = guide + '/fr.pdf';
  assert.equal((await fetch(guide)).status, 404);
  assert.equal((await fetch(download)).status, 404);
  assert.equal(placeholderReads, 0);

  const details = await fetch(guide, { headers });
  assert.equal(details.headers.get('cache-control'), 'no-store');
  const payload = await details.json();
  assert.equal(payload.igloohomeCode, '001234');
  assert.equal(payload.wifiNetwork, 'Les Fauvettes');
  assert.equal(payload.wifiPassword, 'fixture-wifi');
  assert.equal(payload.buildingEntranceCode, 'A0297#');
  assert.equal(payload.skiLockerCode, '0000');
  assert.equal(payload.propertyAddress, 'Fixture address');
  assert.equal(payload.skiLockerAddress, '4 rue du Pont-Neuf, Cauterets');
  assert.equal(payload.guestEmail, undefined);
  const response = await fetch(download, { headers });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const filled = await response.arrayBuffer();
  const doc = await PDFDocument.load(filled);
  assert.equal(doc.getPageCount(), 11);
  assert.equal(doc.getForm().getFields().length, 0);
  assert.equal(placeholderReads, 2);

  available = false;
  assert.equal((await (await fetch(guide, { headers })).json()).igloohomeCode, undefined);
  const withoutPin = await (await fetch(download, { headers })).arrayBuffer();
  assert.notDeepEqual(filled, withoutPin);
  assert.equal(placeholderReads, 4);

  available = true;
  booking.departure = '2026-12-19';
  assert.equal((await (await fetch(guide, { headers })).json()).igloohomeCode, '001234');
  setTime('2026-12-20T08:00:00Z');
  assert.equal((await fetch(guide, { headers })).status, 404);
  setTime('2026-12-14T12:00:00Z');
  booking.type = 'cancellation';
  assert.equal((await fetch(guide, { headers })).status, 404);
  assert.equal(placeholderReads, 5);
});

test('a staging weather preview can read forecasts without access to reservations or private fields', async t => {
  const token = 'isolated-weather-preview';
  const stagingWeatherPreview = {
    tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60_000).toISOString(),
    arrival: '2026-12-15', departure: '2026-12-17',
  };
  const days = [{ date: '2026-12-15', low: -2, high: 6, precipitationChance: 20 }];
  let origin;
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 4 }, expectedOrigin: () => origin, demoMailKey: 'fixture',
    airbnbStays: { fromToken: async () => null }, stagingWeatherPreview,
    guidePdfDirectory: fileURLToPath(new URL('../server/guide-templates/', import.meta.url)),
    readGuidePin: async () => { throw new Error('The preview must never look up private codes'); },
    readStayForecast: async ({ arrival }) => {
      assert.equal(arrival, stagingWeatherPreview.arrival);
      return days;
    },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  const base = origin + '/mon-sejour/';
  const open = token => fetch(base + 'session', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
  });
  assert.equal((await open('wrong-token')).status, 404);
  const session = await open(token);
  assert.deepEqual(await session.json(), {
    reference: 'DEMO-METEO', arrival: '2026-12-15', departure: '2026-12-17', preview: true,
  });
  const headers = { Cookie: session.headers.get('set-cookie').split(';')[0] };
  assert.deepEqual(await (await fetch(base + 'weather', { headers })).json(), { days });
  const guide = await (await fetch(base + 'guide?locale=fr', { headers })).json();
  for (const field of ['pdfLocales', 'propertyAddress', 'buildingEntranceCode', 'wifiPassword', 'skiLockerCode', 'igloohomeCode']) {
    assert.equal(guide[field], undefined);
  }
  assert.equal((await fetch(base + 'guide/fr.pdf', { headers })).status, 404);
  stagingWeatherPreview.expiresAt = '2000-01-01T00:00:00Z';
  assert.equal((await fetch(base + 'weather', { headers })).status, 404);
});
