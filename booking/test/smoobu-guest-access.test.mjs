import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSmoobuGuestAccess } from '../services/smoobu/src/guest-access.mjs';
import { PostgresGuestService } from '../services/identity/src/postgres-guest-service.mjs';
import { PostgresAuthError } from '../services/identity/src/postgres-auth-service.mjs';
import { createBookingServer } from '../server/app.mjs';

const booking = {
  id: 100,
  type: 'modification of booking',
  apartment: { id: 7 },
  channel: { id: 2045 },
  arrival: '2027-01-03',
  departure: '2027-01-09',
  adults: 2,
  children: 1,
  'is-blocked-booking': false,
  'price-paid': 'Yes',
  price: 600,
  notice: 'CN-M11-CHECKOUT-eeaff233-fbab-4a2d-943f-d71b7aad1d35',
  email: 'traveller@chez-nours.com',
};

function fixture() {
  const calls = [];
  const inbox = [];
  const delivery = {};
  const current = new Map([
    [100, booking],
    [101, { ...booking, id: 101, channel: { id: 65 } }],
    [102, { ...booking, id: 102, 'price-paid': 'No' }],
    [103, { ...booking, id: 103, type: 'cancellation' }],
    [104, { ...booking, id: 104, apartment: { id: 8 } }],
    [105, { ...booking, id: 105, 'is-blocked-booking': true }],
    [106, { ...booking, id: 106, notice: 'Imported booking' }],
    [107, { ...booking, id: 107, type: 'reservation', email: 'another@chez-nours.com' }],
    [108, { ...booking, id: 108, arrival: '2026-12-01', departure: '2026-12-04' }],
  ]);
  const access = createSmoobuGuestAccess({
    key: 'stub', secret: 'stub', directChannelId: 2045, pricing: { readIdentity: async () => ({ apartmentId: 7, customerId: 8 }) },
    now: () => Date.parse('2026-12-14T12:00:00Z'),
    async fetchImpl(url, options) {
      calls.push({ path: url.pathname, method: options.method, body: options.body });
      if (url.pathname === '/api/reservations') {
        const page = Number(url.searchParams.get('page'));
        assert.equal(url.searchParams.get('apartmentId'), '7');
        assert.equal(url.searchParams.get('departureFrom'), '2026-12-14');
        assert.equal(url.searchParams.get('excludeBlocked'), 'true');
        return Response.json({ page, page_count: 2, bookings: [...current.values()].slice(...(page === 1 ? [0, 3] : [3])) });
      }
      if (options.method === 'POST' && url.pathname.endsWith('/send-message-to-host')) {
        const { subject, messageBody, internal } = JSON.parse(options.body);
        assert.equal(internal, false);
        if (!delivery.hideMessage) inbox.push({ subject, messageHtml: messageBody, type: 1 });
        if (delivery.loseResponse) throw new Error('test drops the Smoobu response');
        return new Response(null, { status: 201 });
      }
      if (url.pathname === '/api/reservations/100/messages') {
        assert.equal(url.searchParams.get('onlyRelatedToGuest'), 'true');
        return Response.json({ messages: inbox });
      }
      if (options.method === 'POST') return new Response(null, { status: 201 });
      const id = Number(url.pathname.split('/').at(-1));
      const row = current.get(id);
      if (options.method === 'DELETE' && row) {
        current.set(id, { ...row, type: 'cancellation' });
        return Response.json({ success: true });
      }
      return row ? Response.json(row) : new Response(null, { status: 404 });
    },
  });
  return { access, calls, current, delivery };
}

test('Smoobu guest stays use a scoped index, and only expose eligible authoritative direct bookings', async () => {
  const { access, calls, current } = fixture();
  const stays = await access.history('traveller@chez-nours.com');
  assert.deepEqual(stays, [{
    id: '100', status: 'CONFIRMED',
    itinerary: { checkIn: '2027-01-03', checkOut: '2027-01-09', guestCount: 3 },
    billing: { totalMinor: 60000, currency: 'EUR' },
  }]);
  assert.deepEqual(await access.history('unknown@chez-nours.com'), []);
  assert.equal((await access.history('another@chez-nours.com'))[0]?.id, '107');
  assert.equal(await access.findOwned('traveller@chez-nours.com', '107'), null);
  assert.equal(await access.findOwned('traveller@chez-nours.com', '100/messages'), null);
  assert.equal(calls.filter(call => call.path === '/api/reservations').length, 2);
  current.set(100, { ...booking, type: 'cancellation' });
  assert.deepEqual(await access.history('traveller@chez-nours.com'), []);
});

test('Smoobu sends an OTP only after verifying the current recipient by reservation reference', async () => {
  const { access, calls, current } = fixture();
  assert.equal(await access.sendCode('traveller@chez-nours.com', '100', '104291', 'es'), true);
  assert.deepEqual(calls.map(call => call.path), [
    '/api/reservations/100', '/api/reservations/100/messages/send-message-to-guest',
  ]);
  const message = JSON.parse(calls[1].body);
  assert.match(message.subject, /código de acceso/);
  assert.match(message.messageBody, /104291/);
  assert.equal(Object.keys(message).sort().join(','), 'messageBody,subject');
  current.set(100, { ...booking, email: 'changed@chez-nours.com' });
  assert.equal(await access.sendCode('traveller@chez-nours.com', '100', '104291', 'es'), false);
  assert.equal(await access.sendCode('traveller@chez-nours.com', '101', '104291', 'es'), false);
  assert.equal(calls.filter(call => call.method === 'POST').length, 1);
});

test('stay requests appear as incoming Smoobu messages for the verified booking', async () => {
  const { access, calls, current, delivery } = fixture();
  assert.equal(await access.sendStayRequest(booking.email, '100', 'request-id', 'CANCELLATION', 'Merci <test>\n& à bientôt.'), true);
  const post = calls.find(call => call.method === 'POST');
  assert.equal(post.path, '/api/reservations/100/messages/send-message-to-host');
  const body = JSON.parse(post.body);
  assert.equal(body.internal, false);
  assert.match(body.subject, /^Demande d’annulation · réservation 100/);
  assert.match(body.messageBody, /<strong>Demande d’annulation de la réservation 100<\/strong>/);
  assert.match(body.messageBody, /request-id/);
  assert.match(body.messageBody, /Merci &lt;test&gt;<br>&amp; à bientôt/);
  assert.match(body.messageBody, /La réservation reste active/);
  assert.equal(calls.at(-1).path, '/api/reservations/100/messages');
  delivery.loseResponse = true;
  assert.equal(await access.sendStayRequest(booking.email, '100', 'change-id', 'MODIFICATION', 'Décaler mon séjour.'), true);
  assert.match(JSON.parse(calls.filter(call => call.method === 'POST').at(-1).body).subject, /^Demande de modification/);
  delivery.hideMessage = true;
  assert.equal(await access.sendStayRequest(booking.email, '100', 'missing-id', 'MODIFICATION', 'Changer ma date.'), false);
  current.set(100, { ...booking, type: 'cancellation' });
  assert.equal(await access.sendStayRequest(booking.email, '100', 'request-id', 'CANCELLATION', 'Example'), false);
  assert.equal(calls.filter(call => call.method !== 'GET').length, 3);
});

test('only an owned stay can be cancelled and a cancellation email requires Smoobu readback', async () => {
  const { access, calls } = fixture();
  assert.equal(await access.cancelStay(booking.email, '107', 2000), false);
  assert.equal(await access.cancelStay(booking.email, '100', 60001), false);
  assert.equal(await access.sendCancellationConfirmation(booking.email, '100', 2000, 'en'), false);
  assert.deepEqual(calls.filter(call => call.method !== 'GET'), []);
  assert.equal(await access.cancelStay(booking.email, '100', 2000), true);
  assert.equal(await access.sendCancellationConfirmation(booking.email, '100', 2000, 'en'), true);
  assert.deepEqual(calls.filter(call => call.method !== 'GET').map(call => [call.method, call.path]), [
    ['DELETE', '/api/reservations/100'],
    ['POST', '/api/reservations/100/messages/send-message-to-guest'],
  ]);
  assert.match(JSON.parse(calls.at(-1).body).messageBody, /Booking 100 is cancelled.*refund is pending/);
});

test('the Smoobu callback authenticates the URL and requires authoritative cancellation', async (t) => {
  const { access, calls, current } = fixture();
  const stored = new Map();
  const database = {
    async transaction(operation) {
      return operation({
        async query(sql, values) {
          if (sql.includes('INSERT INTO smoobu_cancellations')) stored.set(values[0], values[1]);
          else assert.match(sql, /UPDATE stay_requests/);
        },
      });
    },
  };
  const postgresGuestService = new PostgresGuestService({
    guestAccess: access, database, reservations: {}, auth: { pepper: 'fixture' },
  });
  let origin;
  const server = createBookingServer({
    postgresGuestService, smoobuGuestCheckout: {}, bookingDemoService: { maxGuests: 6 },
    expectedOrigin: () => origin, demoMailKey: 'fixture', smoobuCancellationWebhookToken: 'receiver-token',
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;

  const event = { action: 'cancelReservation', user: 8, data: { id: 100, apartment: { id: 7 }, type: 'cancellation' } };
  const send = (payload, token = 'receiver-token') => fetch(
    origin + '/api/v1/webhooks/smoobu-cancellation?token=' + token, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    },
  );
  assert.equal((await send(event, 'wrong-token')).status, 404);
  assert.equal((await (await send({ ...event, action: 'newReservation' })).json()).synced, false);
  assert.equal((await (await send({ ...event, user: 88 })).json()).synced, false);
  assert.deepEqual(calls, []);
  assert.equal((await (await send(event)).json()).synced, false);
  assert.equal(stored.size, 0);
  current.set(100, { ...booking, type: 'cancellation' });
  assert.equal((await (await send(event)).json()).synced, true);
  assert.equal((await (await send(event)).json()).synced, true);
  assert.equal(stored.size, 1);
  assert.match(stored.get('100'), /^[a-f0-9]{64}$/);
  assert.equal(calls.every(call => call.method === 'GET'), true);
});

test('the welcome guide and requests are available only for an authenticated guest’s eligible stay', async (t) => {
  const { access, current, calls } = fixture();
  const guidePdfDirectory = await mkdtemp(join(tmpdir(), 'chez-nours-account-guide-'));
  t.after(() => rm(guidePdfDirectory, { recursive: true, force: true }));
  await writeFile(join(guidePdfDirectory, 'fr.pdf'), '%PDF-private-fixture');
  t.mock.method(Date, 'now', () => Date.parse('2027-01-02T12:00:00Z'));
  const saved = [];
  const postgresGuestService = new PostgresGuestService({
    guestAccess: access, reservations: {},
    database: {
      async query(sql, values) {
        if (sql.includes('INSERT INTO stay_requests')) {
          if (sql.includes('ON CONFLICT')) {
            const [id, reservation, customer, message] = values;
            const kind = sql.includes("kind = 'CANCELLATION'") ? 'CANCELLATION' : 'MODIFICATION';
            if (saved.some(row => row.reservation === reservation && row.customer === customer && row.kind === kind
              && row.smoobu_delivery && (kind === 'CANCELLATION' || row.message === message))) return { rowCount: 0 };
            assert.doesNotMatch(sql, /cancellation_workflow/);
            saved.push({ id, reservation, customer, kind, message, status: 'REQUESTED', smoobu_delivery: 'SENDING' });
            return { rowCount: 1 };
          }
          const [id, reservation, customer, kind, message] = values;
          saved.push({ id, reservation, customer, kind, message, status: 'REQUESTED' });
          return {};
        }
        if (sql.startsWith('UPDATE stay_requests')) {
          saved.find(row => row.id === values[0]).smoobu_delivery = values[1];
          return {};
        }
        assert.match(sql, /requester_customer_id/);
        const [reservation, customer, message] = values;
        return { rows: saved.filter(row => row.reservation === reservation && row.customer === customer
          && (!sql.includes("kind = 'CANCELLATION'") || row.kind === 'CANCELLATION')
          && (!sql.includes("kind = 'MODIFICATION'") || (row.kind === 'MODIFICATION' && row.message === message))) };
      },
    },
    auth: {
      repository: {
        async ensureGuestCustomer(email) {
          assert.equal(email, booking.email);
          return { customer_id: 'guest', role: 'customer', status: 'ACTIVE' };
        },
      },
      async authenticate(token) {
        if (token !== 'guest-session') throw new PostgresAuthError('UNAUTHENTICATED');
        return { normalized_email: booking.email, customer_id: 'guest' };
      },
      assertCsrf(session, token) {
        if (token !== 'guest-csrf') throw new PostgresAuthError('CSRF_REJECTED', 403);
      },
    },
  });
  let origin;
  const server = createBookingServer({
    postgresGuestService, smoobuGuestCheckout: {}, bookingDemoService: { maxGuests: 6 },
    expectedOrigin: () => origin, demoMailKey: 'fixture-key', guidePdfDirectory,
    airbnbStays: {
      async fromToken(token, { includeIdentity } = {}) {
        if (token === 'airbnb-token') return { reference: 'HMAIRBNB', guideAvailable: true };
        if (token !== 'direct-token' || current.get(100)?.type === 'cancellation') return null;
        return { reference: '100', channel: 'direct', ...(includeIdentity ? { reservationId: '100', email: booking.email } : {}) };
      },
    },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  const guide = (id, headers) => fetch(origin + '/api/v1/me/reservations/' + id + '/guide?locale=en', { headers });
  assert.equal((await guide(100)).status, 401);
  const headers = { Cookie: 'cn_session=guest-session' };
  assert.equal((await guide(107, headers)).status, 404);
  const response = await guide(100, headers);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const weather = (id, headers) => fetch(origin + '/api/v1/me/reservations/' + id + '/weather', { headers });
  assert.equal((await weather(100)).status, 401);
  assert.equal((await weather(107, headers)).status, 404);
  const forecast = await weather(100, headers);
  assert.equal(forecast.status, 200);
  assert.equal(forecast.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await forecast.json(), { days: null });
  const { sections, pdfLocales } = await response.json();
  assert.deepEqual(pdfLocales, ['fr', 'en', 'es']);
  const pdf = (id, headers) => fetch(origin + '/api/v1/me/reservations/' + id + '/guide/fr.pdf', { headers });
  assert.equal((await pdf(100)).status, 401);
  assert.equal((await pdf(107, headers)).status, 404);
  const download = await pdf(100, headers);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get('cache-control'), 'no-store');
  assert.equal(await download.text(), '%PDF-private-fixture');
  assert.equal(sections[0].title, 'The duplex and its amenities');
  assert.equal(sections[0].groups[0][0], 'Downstairs');
  const [checklistTitle, ...checkoutItems] = sections.find(section => section.id === 'departure').groups[1];
  assert.equal(checklistTitle, 'Check-out list');
  assert.equal(checkoutItems.length, 9);
  const requests = (id, method = 'GET', csrfToken, kind = 'MODIFICATION') => fetch(origin + '/api/v1/me/reservations/' + id + '/requests', {
    method,
    headers: method === 'POST'
      ? { ...headers, Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken }
      : headers,
    body: method === 'POST' ? JSON.stringify({ kind, message: 'The reason for my request.' }) : undefined,
  });
  assert.equal((await requests(107)).status, 404);
  assert.equal((await requests(100, 'POST', 'invalid')).status, 403);
  const created = await requests(100, 'POST', 'guest-csrf');
  assert.equal(created.status, 201);
  const modification = await created.json();
  assert.equal(modification.smoobu_delivery, 'ACCEPTED');
  const replay = await (await requests(100, 'POST', 'guest-csrf')).json();
  assert.equal(replay.id, modification.id);
  assert.equal(replay.alreadyOpen, true);
  const { requests: history } = await (await requests(100)).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].status, 'REQUESTED');
  assert.equal(history[0].message, 'The reason for my request.');
  const cancel = () => requests(100, 'POST', 'guest-csrf', 'CANCELLATION').then(response => response.json());
  const [first, second] = await Promise.all([cancel(), cancel()]);
  assert.equal(first.id, second.id);
  assert.equal([first, second].filter(result => result.alreadyOpen).length, 1);
  assert.equal((await cancel()).smoobu_delivery, 'ACCEPTED');
  assert.equal(calls.filter(call => call.method === 'POST').length, 2);
  const privateHeaders = { Cookie: '__Secure-cn_airbnb=direct-token' };
  const linkedGuide = await fetch(origin + '/mon-sejour/guide?locale=en', { headers: privateHeaders });
  assert.deepEqual((await linkedGuide.json()).sections, sections);
  const linkedRequests = (headers, options) => fetch(origin + '/mon-sejour/requests', { ...options, headers });
  assert.equal((await linkedRequests()).status, 404);
  assert.equal((await linkedRequests({ Cookie: '__Secure-cn_airbnb=airbnb-token' })).status, 404);
  const postHeaders = { ...privateHeaders, Origin: origin, 'Content-Type': 'application/json' };
  const body = JSON.stringify({ reservationId: '107', kind: 'MODIFICATION', message: 'A request from the private link.' });
  assert.equal((await linkedRequests({ ...postHeaders, Origin: 'https://other.invalid' }, { method: 'POST', body })).status, 403);
  const linkedCreation = await linkedRequests(postHeaders, { method: 'POST', body });
  assert.equal(linkedCreation.status, 201);
  assert.equal((await linkedCreation.json()).reservationId, '100');
  const { requests: linkedHistory } = await (await linkedRequests(privateHeaders)).json();
  const { requests: emailHistory } = await (await requests(100)).json();
  assert.deepEqual(linkedHistory, emailHistory);
  current.set(100, { ...booking, type: 'cancellation' });
  assert.equal((await guide(100, headers)).status, 404);
  assert.equal((await pdf(100, headers)).status, 404);
  assert.equal((await requests(100)).status, 404);
  assert.equal((await linkedRequests(privateHeaders)).status, 404);
});
