import test from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { openDatabase } from '../services/identity/src/database.mjs';
import { LocalMailSink } from '../services/identity/src/mail-sink.mjs';
import { LocalAuthService } from '../services/identity/src/service.mjs';
import { BookingDemoService } from '../services/identity/src/booking-demo-service.mjs';
import { assertLocalRuntime } from '../services/identity/src/runtime.mjs';
import { totp } from '../services/identity/src/security.mjs';
import { createBookingServer } from '../server/app.mjs';

const repositoryRoot = resolve(import.meta.dirname, '../..');
const identityRoot = resolve(repositoryRoot, 'booking/services/identity');
const seed = JSON.parse(readFileSync(resolve(identityRoot, 'fixtures/seed.json'), 'utf8'));

async function backendFixture(t, { stripeTestBookingService = null, beds24Client = null, beds24WriteClient = null, beds24WebhookSecret = null, stripeTestAllowRealEmail = false, guestDepositSettings = null } = {}) {
  const directory = mkdtempSync(resolve(tmpdir(), 'chez-nours-m1-backend-'));
  const publicDirectory = resolve(directory, 'public');
  mkdirSync(publicDirectory);
  writeFileSync(resolve(publicDirectory, 'index.html'), '<!doctype html><html lang="fr"><head><title>Chez Nours</title><script src="/app.js" defer></script></head><body>Skeleton</body></html>');
  writeFileSync(resolve(publicDirectory, 'app.js'), 'window.__SKELETON_LOADED__ = true;');
  const db = openDatabase(resolve(directory, 'identity.sqlite'), resolve(identityRoot, 'migrations'));
  const mailSink = new LocalMailSink();
  const clock = { value: 2_000_000_000_000 };
  const ownerSecret = 'bG9jYWwtdGVzdC1vd25lci1zZWNyZXQ';
  const ownerPassword = 'local-test-owner-password';
  const service = new LocalAuthService({
    db,
    pepper: 'm1-backend-test-pepper',
    mailSink,
    now: () => clock.value,
    ratePerEmail: 20,
    ratePerIp: 50,
  });
  const bookingDemoService = new BookingDemoService({ db, now: () => clock.value });
  service.seedFixtures(seed, ownerSecret, ownerPassword);
  const demoMailKey = 'synthetic-demo-capability';
  let origin;
  const ownerOrigin = () => origin?.replace('127.0.0.1', 'owner.chez-nours.localhost');
  const server = createBookingServer({
    service,
    bookingDemoService,
    stripeTestBookingService,
    guestDepositSettings,
    beds24Client,
    beds24WriteClient,
    beds24WebhookSecret,
    beds24SyncDb: db,
    mailSink,
    expectedOrigin: () => origin,
    ownerOrigin,
    demoMailKey,
    publicDirectory,
    stripeTestAllowRealEmail,
  });
  await new Promise((resolveListen, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolveListen));
  origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolveClose) => server.close(resolveClose));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });

  async function request(path, { method = 'GET', body, rawBody, cookie, csrf, requestOrigin = origin, requestHost, fetchSite = 'same-origin', headers = {} } = {}) {
    const requestHeaders = { ...headers };
    if (requestHost) requestHeaders.Host = requestHost;
    if (body !== undefined && rawBody === undefined) requestHeaders['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD') {
      if (requestOrigin !== null) requestHeaders.Origin = requestOrigin;
      if (fetchSite !== null) requestHeaders['Sec-Fetch-Site'] = fetchSite;
    }
    if (cookie) requestHeaders.Cookie = cookie;
    if (csrf) requestHeaders['X-CSRF-Token'] = csrf;
    let response;
    let text;
    if (requestHost) {
      const target = new URL(`${origin}${path}`);
      const raw = await new Promise((resolveRequest, rejectRequest) => {
        const outgoing = httpRequest({
          hostname: '127.0.0.1', port: target.port, method,
          path: `${target.pathname}${target.search}`, headers: requestHeaders,
        }, resolveRequest);
        outgoing.on('error', rejectRequest);
        if (rawBody !== undefined) outgoing.write(rawBody);
        else if (body !== undefined) outgoing.write(JSON.stringify(body));
        outgoing.end();
      });
      const chunks = [];
      for await (const chunk of raw) chunks.push(chunk);
      text = Buffer.concat(chunks).toString('utf8');
      const rawHeaders = raw.headers;
      response = {
        status: raw.statusCode,
        headers: { get(name) {
          const value = rawHeaders[String(name).toLowerCase()];
          return Array.isArray(value) ? value.join(', ') : value ?? null;
        } },
      };
    } else {
      response = await fetch(`${origin}${path}`, {
        method,
        headers: requestHeaders,
        body: rawBody !== undefined ? rawBody : (body === undefined ? undefined : JSON.stringify(body)),
      });
      text = await response.text();
    }
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { response, text, json, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  async function login(email = 'camille.chez-nours@example.com') {
    await request('/auth/otp/start', { method: 'POST', body: { email } });
    const mail = await request(`/__test/mail/latest?email=${encodeURIComponent(email)}`, { headers: { 'X-Demo-Mail-Key': demoMailKey } });
    return request('/auth/otp/verify', { method: 'POST', body: { email, code: mail.json.code, deviceLabel: 'M1 integration' } });
  }

  return { db, service, mailSink, clock, ownerSecret, ownerPassword, demoMailKey, origin, request, login };
}

test('Stripe webhook endpoint preserves the signed raw body and stays restricted to the guest loopback host', async (t) => {
  let seen;
  const stripeTestBookingService = {
    async ingestWebhook(rawBody, signature) {
      seen = { rawBody: Buffer.from(rawBody), signature };
      return { accepted: true };
    },
  };
  const f = await backendFixture(t, { stripeTestBookingService });
  const rawBody = '{ "id":"evt_local", "data": { "object": {"amount": 1000}} }';
  const result = await f.request('/api/v1/webhooks/stripe-test', {
    method: 'POST', rawBody, headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=test' },
    requestOrigin: null, fetchSite: null,
  });
  assert.equal(result.response.status, 200);
  assert.deepEqual(seen, { rawBody: Buffer.from(rawBody), signature: 't=1,v1=test' });
  const owner = await f.request('/api/v1/webhooks/stripe-test', {
    method: 'POST', rawBody, requestHost: new URL(f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost')).host,
    requestOrigin: null, fetchSite: null,
  });
  assert.equal(owner.response.status, 404);
  assert.equal(seen.rawBody.toString(), rawBody);
});

test('Beds24 communication webhook re-reads the booking and applies a redacted info-code plan', async (t) => {
  const writes = [];
  let bookingStatus = 'confirmed';
  const beds24Client = {
    async readBookingForCommunication(id) {
      assert.equal(String(id), '321');
      return {
        state: 'fresh',
        data: {
          id: 321,
          status: bookingStatus,
          arrival: '2026-11-13',
          invoiceBalance: 0,
          policeRequired: false,
          infoItems: [],
          modifiedTime: '2026-11-12T20:00:00Z',
        },
      };
    },
  };
  const beds24WriteClient = {
    async applyInfoCodePlan(input) {
      writes.push(input);
      return { state: 'fresh', applied: true };
    },
  };
  const f = await backendFixture(t, {
    beds24Client,
    beds24WriteClient,
    beds24WebhookSecret: 'staging-secret',
  });

  const result = await f.request('/api/v1/webhooks/beds24', {
    method: 'POST', requestOrigin: null,
    headers: { 'x-beds24-webhook-secret': 'staging-secret' },
    body: { id: 321, status: 'modify' },
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.json.accepted, true);
  assert.equal(result.json.event, 'BOOKING_MODIFIED');
  assert.equal(result.json.accessReleased, true);
  assert.deepEqual(writes[0].addCodes, ['CN_PAYMENT_RECEIVED', 'CN_PAYMENT_COMPLETE', 'CN_ACCESS_RELEASED']);
  assert.equal(JSON.stringify(result.json).includes('guest@example.com'), false);

  bookingStatus = 'cancelled';
  const cancelled = await f.request('/api/v1/webhooks/beds24', {
    method: 'POST', requestOrigin: null,
    headers: { 'x-beds24-webhook-secret': 'staging-secret' },
    body: { id: 321, status: 'cancel' },
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.json.accessReleased, false);
  assert.equal(cancelled.json.event, 'BOOKING_CANCELLED');
  assert.equal(writes.at(-1).addCodes.includes('CN_ACCESS_REVOKED'), true);
});

test('Beds24 communication webhook fails closed without the configured secret', async (t) => {
  const f = await backendFixture(t, {
    beds24Client: { async readBookingForCommunication() { throw new Error('must not read'); } },
    beds24WriteClient: { async applyInfoCodePlan() { throw new Error('must not write'); } },
    beds24WebhookSecret: 'staging-secret',
  });
  const result = await f.request('/api/v1/webhooks/beds24', {
    method: 'POST', requestOrigin: null,
    headers: { 'x-beds24-webhook-secret': 'wrong-secret' },
    body: { id: 321, status: 'new' },
  });
  assert.equal(result.response.status, 404);
});

test('booking runtime remains loopback-only and refuses production', () => {
  assert.throws(() => assertLocalRuntime({ NODE_ENV: 'production', AUTH_HOST: '127.0.0.1' }), /refuses production/);
  assert.throws(() => assertLocalRuntime({ AUTH_HOST: '0.0.0.0' }), /loopback/);
  assert.deepEqual(assertLocalRuntime({ AUTH_HOST: '127.0.0.1', AUTH_PORT: '4392' }), { host: '127.0.0.1', port: 4392 });
});

test('versioned synthetic availability and quote endpoints never enable booking', async (t) => {
  const f = await backendFixture(t);
  const availability = await f.request('/api/v1/availability?from=2028-02-12&to=2028-02-15');
  assert.equal(availability.response.status, 200);
  assert.equal(availability.json.environment, 'SYNTHETIC_REVIEW_FIXTURE');
  assert.equal(availability.json.bookable, false);
  assert.equal(availability.json.nights.length, 3);
  assert.ok(availability.json.nights.every((night) => ['AVAILABLE', 'UNAVAILABLE'].includes(night.status)));
  const quote = await f.request('/api/v1/quotes', { method: 'POST', body: { checkIn: '2028-02-12', checkOut: '2028-02-15' } });
  assert.equal(quote.response.status, 200);
  assert.equal(quote.json.warningCode, 'ILLUSTRATIVE_ONLY_NOT_A_PRICE');
  assert.equal(quote.json.validForPayment, false);
  assert.equal(quote.json.totalMinor, 74000);
  assert.equal((await f.request('/api/v1/availability?from=2028-02-15&to=2028-02-12')).response.status, 400);
  assert.equal((await f.request('/api/v1/quotes', { method: 'POST', body: { checkIn: '2028-02-15', checkOut: '2028-02-12' } })).response.status, 400);
});

test('local checkout uses persisted synthetic flows, atomic holds and append-only simulated events', async (t) => {
  const f = await backendFixture(t);
  assert.equal((await f.request('/__test/checkout/flows', { method: 'POST' })).response.status, 404);
  const headers = { 'X-Demo-Mail-Key': f.demoMailKey };
  const linkedFlow = await f.request('/__test/checkout/flows', {
    method: 'POST', headers, body: { bookerEmail: 'payment.guest@example.com' },
  });
  assert.equal(linkedFlow.response.status, 201);
  assert.equal(Object.hasOwn(linkedFlow.json, 'bookerEmail'), false);
  assert.equal(f.db.prepare('SELECT booker_email FROM booking_demo_flows WHERE flow_id = ?').get(linkedFlow.json.flowId).booker_email, 'payment.guest@example.com');
  const realAddress = await f.request('/__test/checkout/flows', {
    method: 'POST', headers, body: { bookerEmail: 'guest@real-domain.fr' },
  });
  assert.equal(realAddress.response.status, 400);
  assert.equal(realAddress.json.code, 'SYNTHETIC_EMAIL_REQUIRED');
  const flow = await f.request('/__test/checkout/flows', { method: 'POST', headers });
  assert.equal(flow.response.status, 201);
  assert.match(flow.json.flowId, /^[0-9a-f-]{36}$/i);
  const flowRoute = `/__test/checkout/flows/${flow.json.flowId}`;
  const overCapacity = await f.request(`${flowRoute}/quotes`, {
    method: 'POST', headers, body: { checkIn: '2028-02-12', checkOut: '2028-02-14', guestCount: 7 },
  });
  assert.equal(overCapacity.response.status, 422);
  assert.equal(overCapacity.json.code, 'GUEST_COUNT_EXCEEDS_CAPACITY');
  const quote = await f.request(`${flowRoute}/quotes`, {
    method: 'POST', headers, body: { checkIn: '2028-02-12', checkOut: '2028-02-14', guestCount: 6 },
  });
  assert.equal(quote.response.status, 201);
  assert.equal(quote.json.guestCount, 6);
  assert.equal(quote.json.validForPayment, false);
  const createHold = () => f.request(`${flowRoute}/holds`, {
    method: 'POST', headers: { ...headers, 'Idempotency-Key': 'http-hold-key-0001' }, body: { quoteId: quote.json.quoteId },
  });
  const hold = await createHold();
  assert.equal(hold.response.status, 201);
  assert.equal(hold.json.bookingCreated, false);
  assert.equal(hold.json.paymentCreated, false);
  assert.equal(hold.json.checkIn, '2028-02-12');
  assert.equal((await createHold()).json.holdId, hold.json.holdId);

  const secondFlow = await f.request('/__test/checkout/flows', { method: 'POST', headers });
  const secondRoute = `/__test/checkout/flows/${secondFlow.json.flowId}`;
  const secondQuote = await f.request(`${secondRoute}/quotes`, {
    method: 'POST', headers, body: { checkIn: '2028-02-13', checkOut: '2028-02-15', guestCount: 2 },
  });
  const collision = await f.request(`${secondRoute}/holds`, {
    method: 'POST', headers: { ...headers, 'Idempotency-Key': 'http-hold-key-0002' }, body: { quoteId: secondQuote.json.quoteId },
  });
  assert.equal(collision.response.status, 409);
  assert.equal(collision.json.code, 'DEMO_STAY_UNAVAILABLE');

  const holdRoute = `${flowRoute}/holds/${hold.json.holdId}`;
  const event = { eventId: 'http-provider-event-01', outcome: 'SUCCEEDED' };
  const applied = await f.request(`${holdRoute}/payment-events`, { method: 'POST', headers, body: event });
  assert.equal(applied.json.status, 'SIMULATED_SUCCEEDED');
  assert.equal(applied.json.paymentCreated, false);
  const replay = await f.request(`${holdRoute}/payment-events`, { method: 'POST', headers, body: event });
  assert.equal(replay.json.duplicateEvent, true);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, 2);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_payment_events').get().n, 1);
});

test('server keeps ordinary HTML capability-free and injects it only for explicit local-demo shells', async (t) => {
  const f = await backendFixture(t);
  const shell = await f.request('/fr/reservation/reservation-cn-m0-001');
  assert.equal(shell.response.status, 200);
  assert.match(shell.response.headers.get('content-type'), /^text\/html/);
  assert.match(shell.response.headers.get('cache-control'), /no-store/);
  assert.doesNotMatch(shell.response.headers.get('content-security-policy'), /nonce-/);
  assert.doesNotMatch(shell.text, /window\.__CN_LOCAL_DEMO__=Object\.freeze/);
  assert.doesNotMatch(shell.text, new RegExp(f.demoMailKey));
  assert.match(shell.text, /data-max-guests="6"/);
  const demoShell = await f.request('/?local-demo=1');
  assert.equal(demoShell.response.status, 200);
  assert.match(demoShell.response.headers.get('content-security-policy'), /nonce-/);
  assert.match(demoShell.text, /window\.__CN_LOCAL_DEMO__=Object\.freeze/);
  assert.match(demoShell.text, /maxGuests:6/);
  assert.match(demoShell.text, /data-max-guests="6"/);
  assert.match(demoShell.text, new RegExp(f.demoMailKey));
  assert.doesNotMatch(shell.text, /maxGuests:/);
  const asset = await f.request('/app.js');
  assert.equal(asset.response.status, 200);
  assert.match(asset.response.headers.get('x-content-type-options'), /nosniff/);
  assert.doesNotMatch(asset.text, new RegExp(f.demoMailKey));
  assert.equal((await f.request('/missing.js')).response.status, 404);
});

test('Stripe return and cancel shells receive test capability only when Stripe test mode is configured', async (t) => {
  const stripeTestBookingService = {
    getAttemptStatus: () => ({ status: 'PAYMENT_VERIFIED' }),
    ownerOperationsSnapshot: () => ({ stripeTestAttempts: [], stripeTestExceptions: [] }),
  };
  const f = await backendFixture(t, { stripeTestBookingService });
  for (const path of ['/payment/return?attempt=3bd5ba5a-6b1f-4e76-9425-51757c7b125a&session_id=cs_test_fixture', '/payment/cancel?attempt=3bd5ba5a-6b1f-4e76-9425-51757c7b125a']) {
    const shell = await f.request(path);
    assert.equal(shell.response.status, 200);
    assert.match(shell.response.headers.get('cache-control'), /no-store/);
    assert.match(shell.response.headers.get('content-security-policy'), /nonce-/);
    assert.match(shell.text, /stripeTestEnabled:true/);
    assert.match(shell.text, new RegExp(f.demoMailKey));
  }
  const plain = await f.request('/');
  assert.doesNotMatch(plain.text, /stripeTestEnabled:true/);
});

test('staging-only real email flag is injected explicitly and defaults off', async (t) => {
  const enabled = await backendFixture(t, { stripeTestAllowRealEmail: true });
  const enabledShell = await enabled.request('/?local-demo=1');
  assert.match(enabledShell.text, /stripeTestAllowRealEmail:true/);

  const disabled = await backendFixture(t);
  const disabledShell = await disabled.request('/?local-demo=1');
  assert.match(disabledShell.text, /stripeTestAllowRealEmail:false/);
});

test('same-origin synthetic OTP, protected mail reveal, reservation authorization, sessions, and logout compose end to end', async (t) => {
  const f = await backendFixture(t);
  const email = 'camille.chez-nours@example.com';
  const start = await f.request('/auth/otp/start', { method: 'POST', body: { email } });
  const unknown = await f.request('/auth/otp/start', { method: 'POST', body: { email: 'unknown@example.com' } });
  assert.equal(start.response.status, 202);
  assert.deepEqual(start.json, unknown.json);
  assert.equal((await f.request(`/__test/mail/latest?email=${encodeURIComponent(email)}`)).response.status, 404);
  assert.equal((await f.request('/__test/mail/latest?email=real-address%40not-example.invalid', { headers: { 'X-Demo-Mail-Key': f.demoMailKey } })).response.status, 404);
  const mail = await f.request(`/__test/mail/latest?email=${encodeURIComponent(email)}`, { headers: { 'X-Demo-Mail-Key': f.demoMailKey } });
  assert.equal(mail.response.status, 200);
  assert.match(mail.json.code, /^\d{6}$/);
  const login = await f.request('/auth/otp/verify', { method: 'POST', body: { email, code: mail.json.code, deviceLabel: 'Browser' } });
  assert.equal(login.response.status, 200);
  assert.match(login.response.headers.get('set-cookie'), /HttpOnly/);
  const own = await f.request('/reservations/reservation-cn-m0-001', { cookie: login.cookie });
  assert.deepEqual(own.json, {
    id: 'reservation-cn-m0-001',
    itinerary: { checkIn: '2028-11-13', checkOut: '2028-11-15' },
    billing: { currency: 'EUR', totalMinor: 12345 },
  });
  const foreign = await f.request('/reservations/reservation-cn-m0-other', { cookie: login.cookie });
  const absent = await f.request('/reservations/absent', { cookie: login.cookie });
  assert.equal(foreign.response.status, 404);
  assert.deepEqual(foreign.json, absent.json);
  const sessions = await f.request('/account/sessions', { cookie: login.cookie });
  assert.equal(sessions.response.status, 200);
  assert.equal(sessions.json.sessions.length, 1);
  const logout = await f.request('/auth/logout', { method: 'POST', cookie: login.cookie, csrf: login.json.csrfToken, body: {} });
  assert.equal(logout.response.status, 200);
  assert.deepEqual(logout.json, { ok: true });
  assert.match(logout.response.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await f.request('/reservations/reservation-cn-m0-001', { cookie: login.cookie })).response.status, 401);
});

test('customer reservation history lists only the authenticated customer records', async (t) => {
  const f = await backendFixture(t);
  const login = await f.login();
  const customerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('camille.chez-nours@example.com').id;
  const otherCustomerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('other.chez-nours@example.com').id;
  const insert = f.db.prepare('INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at) VALUES (?, ?, ?, ?, ?)');
  insert.run('reservation-cn-m0-camille-older', customerId,
    JSON.stringify({ checkIn: '2028-03-10', checkOut: '2028-03-12' }),
    JSON.stringify({ currency: 'EUR', totalMinor: 22200 }), 1_900_000_000_000);
  insert.run('reservation-cn-m0-other-history', otherCustomerId,
    JSON.stringify({ checkIn: '2028-04-10', checkOut: '2028-04-12' }),
    JSON.stringify({ currency: 'EUR', totalMinor: 33300 }), 2_100_000_000_000);
  const unauthorized = await f.request('/api/v1/me/reservations');
  assert.equal(unauthorized.response.status, 401);
  const history = await f.request('/api/v1/me/reservations', { cookie: login.cookie });
  assert.equal(history.response.status, 200);
  assert.deepEqual(history.json.reservations.map((reservation) => reservation.id), [
    'reservation-cn-m0-001', 'reservation-cn-m0-camille-older',
  ]);
  assert.ok(history.json.reservations.every((reservation) => !Object.hasOwn(reservation, 'primaryCustomerId')));
});

test('published guest welcome projection requires authentication and primary reservation ownership', async (t) => {
  const f = await backendFixture(t);
  f.clock.value = Date.parse('2028-11-10T12:00:00Z');
  const path = '/api/v1/me/reservations/reservation-cn-m0-001/welcome?locale=fr';
  assert.equal((await f.request(path)).response.status, 401);
  const guest = await f.login();
  const response = await f.request(path, { cookie: guest.cookie });
  assert.equal(response.response.status, 200);
  assert.equal(response.response.headers.get('cache-control'), 'no-store');
  assert.equal(response.json.environment, 'SYNTHETIC_REVIEW_FIXTURE');
  assert.equal(response.json.releaseStatus, 'LOCKED');
  assert.equal(Object.hasOwn(response.json, 'content'), false);
  assert.equal(Object.hasOwn(response.json, 'version'), false);
  assert.equal(response.json.locale, 'fr');
  assert.equal((await f.request(`${path}&demoState=released`, { cookie: guest.cookie })).response.status, 404);
  const preview = await f.request(`${path}&demoState=released`, {
    cookie: guest.cookie,
    headers: { 'X-Demo-Mail-Key': f.demoMailKey },
  });
  assert.equal(preview.response.status, 200);
  assert.equal(preview.json.releaseStatus, 'RELEASED');
  assert.equal(preview.json.protectedContentIncluded, true);
  assert.equal(preview.json.content.title, 'Message de bienvenue · exemple');
  for (const locale of ['en', 'es']) {
    const localized = await f.request(`/api/v1/me/reservations/reservation-cn-m0-001/welcome?locale=${locale}&demoState=released`, {
      cookie: guest.cookie, headers: { 'X-Demo-Mail-Key': f.demoMailKey },
    });
    assert.equal(localized.response.status, 200);
    assert.equal(localized.json.locale, locale);
  }
  const foreign = await f.request('/api/v1/me/reservations/reservation-cn-m0-other/welcome?locale=fr&demoState=released', {
    cookie: guest.cookie, headers: { 'X-Demo-Mail-Key': f.demoMailKey },
  });
  const absent = await f.request('/api/v1/me/reservations/missing/welcome?locale=fr', { cookie: guest.cookie });
  assert.equal(foreign.response.status, 404);
  assert.deepEqual(foreign.json, absent.json);
  assert.equal((await f.request('/api/v1/me/reservations/reservation-cn-m0-001/welcome?locale=de', { cookie: guest.cookie })).response.status, 400);
});

test('stay specimen is stable, exact-byte hashed, localized, and reservation/session protected', async (t) => {
  const f = await backendFixture(t);
  const guest = await f.login();
  assert.equal(guest.response.status, 200);

  const created = await Promise.all(['fr', 'en', 'es'].map((locale) => f.request(
    '/api/v1/me/reservations/reservation-cn-m0-001/documents/specimen',
    { method: 'POST', cookie: guest.cookie, csrf: guest.json.csrfToken, body: { locale } },
  )));
  assert.ok(created.every((result) => result.response.status === 200));
  const docs = created.map((result) => result.json);
  assert.deepEqual(docs.map((doc) => doc.sequence).sort(), [1, 2, 3]);
  assert.deepEqual(docs.map((doc) => doc.locale).sort(), ['en', 'es', 'fr']);

  const replay = await f.request('/api/v1/me/reservations/reservation-cn-m0-001/documents/specimen', {
    method: 'POST', cookie: guest.cookie, csrf: guest.json.csrfToken, body: { locale: 'fr' },
  });
  assert.equal(replay.response.status, 200);
  assert.equal(replay.json.documentId, docs.find((doc) => doc.locale === 'fr').documentId);
  assert.equal(replay.json.sequence, docs.find((doc) => doc.locale === 'fr').sequence);

  for (const doc of docs) {
    const row = f.db.prepare('SELECT html, sha256 FROM stay_confirmation_specimens WHERE document_id = ?').get(doc.documentId);
    assert.ok(row);
    assert.equal(createHash('sha256').update(row.html, 'utf8').digest('hex'), row.sha256);
    assert.equal(row.sha256, doc.sha256);
    const downloaded = await f.request(doc.downloadPath, { cookie: guest.cookie });
    assert.equal(downloaded.response.status, 200);
    assert.equal(downloaded.response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(downloaded.text, row.html);
    assert.equal(createHash('sha256').update(downloaded.text, 'utf8').digest('hex'), row.sha256);
  }

  const ownDoc = docs[0];
  const foreign = await f.request(`/api/v1/me/reservations/reservation-cn-m0-other/documents/${encodeURIComponent(ownDoc.documentId)}`, {
    cookie: guest.cookie,
  });
  assert.equal(foreign.response.status, 404);
  const logout = await f.request('/auth/logout', { method: 'POST', cookie: guest.cookie, csrf: guest.json.csrfToken, body: {} });
  assert.equal(logout.response.status, 200);
  const afterLogout = await f.request(ownDoc.downloadPath, { cookie: guest.cookie });
  assert.equal(afterLogout.response.status, 401);
});

test('unsafe routes reject missing/wrong Origin, cross-site metadata, and missing CSRF', async (t) => {
  const f = await backendFixture(t);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, requestOrigin: null })).response.status, 403);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, requestOrigin: 'https://evil.example' })).response.status, 403);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, fetchSite: 'cross-site' })).response.status, 403);
  const login = await f.login();
  assert.equal((await f.request('/auth/session/rotate', { method: 'POST', cookie: login.cookie, body: {} })).response.status, 403);
  const rotated = await f.request('/auth/session/rotate', { method: 'POST', cookie: login.cookie, csrf: login.json.csrfToken, body: {} });
  assert.equal(rotated.response.status, 200);
  assert.notEqual(rotated.cookie, login.cookie);
});

test('owner endpoint preserves OTP plus TOTP AAL2 and fresh-action boundary', async (t) => {
  const stripeTestBookingService = {
    ownerOperationsSnapshot: () => ({
      stripeTestAttempts: [{ attemptId: 'attempt-review-001', status: 'MANUAL_REVIEW', reasonCode: 'STRIPE_EVENT_REFERENCE_MISMATCH', createdAt: new Date(2_000_000_000_000).toISOString(), checkoutExpiresAt: new Date(2_000_000_900_000).toISOString() }],
      stripeTestExceptions: [{ exceptionId: 'exception-review-001', attemptId: null, eventId: 'evt_review_001', exceptionCode: 'STRIPE_EVENT_REFERENCE_MISMATCH', status: 'OPEN', correlationId: 'corr-review-001', createdAt: new Date(2_000_000_000_000).toISOString() }],
    }),
    reviewUnlinkedEventException: (exceptionId, ownerCustomerId, note) => ({ exceptionId, ownerCustomerId, note }),
  };
  let bookingDepositMinor = 3000;
  const f = await backendFixture(t, {
    stripeTestBookingService,
    guestDepositSettings: {
      read: async () => bookingDepositMinor,
      async write(amount) { bookingDepositMinor = amount; return amount; },
    },
  });
  const ownerHost = new URL(f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost')).host;
  const password = await f.request('/api/v1/auth/owner/password', {
    method: 'POST',
    requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'),
    requestHost: ownerHost,
    body: { email: 'owner.chez-nours@example.com', password: f.ownerPassword, deviceLabel: 'M1 integration' },
  });
  assert.equal(password.response.status, 200, password.text);
  const notFresh = await f.request('/api/v1/owner/stripe-exceptions/123e4567-e89b-42d3-a456-426614174000/review', {
    method: 'POST', requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'), requestHost: ownerHost,
    cookie: password.cookie, csrf: password.json.csrfToken, body: { note: 'Reviewed this synthetic test event.' },
  });
  assert.equal(notFresh.response.status, 404);
  const elevated = await f.request('/owner/mfa/verify', {
    method: 'POST',
    requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'),
    requestHost: ownerHost,
    cookie: password.cookie,
    csrf: password.json.csrfToken,
    body: { code: totp(f.ownerSecret, f.clock.value).code },
  });
  assert.equal(elevated.response.status, 200);
  const reviewPath = '/api/v1/owner/stripe-exceptions/123e4567-e89b-42d3-a456-426614174000/review';
  const guestHostReview = await f.request(reviewPath, {
    method: 'POST', cookie: elevated.cookie, csrf: elevated.json.csrfToken, body: { note: 'Reviewed this synthetic test event.' },
  });
  assert.equal(guestHostReview.response.status, 404);
  const ownerReview = await f.request(reviewPath, {
    method: 'POST', requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'), requestHost: ownerHost,
    cookie: elevated.cookie, csrf: elevated.json.csrfToken, body: { note: 'Reviewed this synthetic test event.' },
  });
  assert.equal(ownerReview.response.status, 200);
  assert.equal(ownerReview.json.ownerCustomerId,
    f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('owner.chez-nours@example.com').id);
  const action = await f.request('/owner/high-impact', {
    method: 'POST',
    requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'),
    requestHost: ownerHost,
    cookie: elevated.cookie,
    csrf: elevated.json.csrfToken,
    body: { action: 'review-exception', targetId: 'reservation-cn-m0-001' },
  });
  assert.equal(action.response.status, 200);
  const flow = (await f.request('/__test/checkout/flows', {
    method: 'POST', headers: { 'X-Demo-Mail-Key': f.demoMailKey },
  })).json;
  const quote = (await f.request(`/__test/checkout/flows/${flow.flowId}/quotes`, {
    method: 'POST', headers: { 'X-Demo-Mail-Key': f.demoMailKey },
    body: { checkIn: '2028-02-12', checkOut: '2028-02-14', guestCount: 2 },
  })).json;
  const hold = (await f.request(`/__test/checkout/flows/${flow.flowId}/holds`, {
    method: 'POST', headers: { 'X-Demo-Mail-Key': f.demoMailKey, 'Idempotency-Key': 'owner-view-hold-001' },
    body: { quoteId: quote.quoteId },
  })).json;
  const ownerOrigin = f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost');
  const operations = await f.request('/api/v1/owner/operations', {
    requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
  });
  assert.equal(operations.response.status, 200);
  assert.equal(operations.json.depositMinor, 3000);
  const updateDeposit = (depositMinor, options = {}) => f.request('/api/v1/owner/booking-deposit', {
    method: 'POST', requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
    csrf: elevated.json.csrfToken, body: { depositMinor }, ...options,
  });
  assert.equal((await updateDeposit(3500, { requestOrigin: f.origin, requestHost: undefined })).response.status, 404);
  assert.equal((await updateDeposit(3500, { csrf: undefined })).response.status, 403);
  assert.equal((await updateDeposit(-1)).response.status, 400);
  assert.equal((await updateDeposit(3500)).json.depositMinor, 3500);
  assert.equal(bookingDepositMinor, 3500);
  assert.ok(operations.json.reservations.some((reservation) => reservation.id === 'reservation-cn-m0-001'));
  assert.ok(operations.json.holds.some((record) => record.id === hold.holdId && record.status === 'ACTIVE'));
  assert.equal(operations.json.stripeTestAttempts[0].status, 'MANUAL_REVIEW');
  assert.equal(operations.json.stripeTestExceptions[0].correlationId, 'corr-review-001');
  assert.doesNotMatch(operations.text, /camille.chez-nours@example.com/);
  const eventPath = `/__test/checkout/flows/${flow.flowId}/holds/${hold.holdId}/payment-events`;
  const simulatedEvent = await f.request(eventPath, {
    method: 'POST', headers: { 'X-Demo-Mail-Key': f.demoMailKey },
    body: { eventId: 'owner-visible-event-01', outcome: 'FAILED' },
  });
  assert.equal(simulatedEvent.response.status, 200);
  const operationsAfterEvent = await f.request('/api/v1/owner/operations', {
    requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
  });
  assert.equal(operationsAfterEvent.json.workItems.length, 1);
  assert.match(operationsAfterEvent.json.workItems[0].correlationId, /^[0-9a-f-]{36}$/i);
  f.clock.value += 300_001;
  assert.equal((await updateDeposit(4500)).json.code, 'FRESH_AAL2_REQUIRED');
  assert.equal(bookingDepositMinor, 3500);
  assert.equal((await f.request('/owner/high-impact', {
    method: 'POST', requestOrigin: f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost'), requestHost: ownerHost,
    cookie: elevated.cookie, csrf: elevated.json.csrfToken, body: { action: 'review-exception', targetId: 'reservation-cn-m0-001' },
  })).response.status, 403);
});

test('owner Beds24 status is authenticated and redacted', async (t) => {
  const beds24Records = [];
  const beds24Client = {
    propertyId: '1',
    roomId: '2',
    async readPropertyRoomIdentity() { return { property: { id: 'hidden' }, room: { id: 'hidden' } }; },
    async readAvailability() { return { state: 'fresh', data: { availability: { '2027-01-02': true, '2027-01-03': true } } }; },
    async readOffers() { return { state: 'fresh', data: { offers: [{ offerId: 7, price: 250 }] } }; },
    async readBookings() { return { state: 'fresh', data: { records: beds24Records } }; },
    async readPropertyContentProjection() { return { state: 'unknown', reason: 'content_or_config_fields_missing', data: null }; },
  };
  const f = await backendFixture(t, { beds24Client });
  const ownerOrigin = f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost');
  const ownerHost = new URL(ownerOrigin).host;
  const password = await f.request('/api/v1/auth/owner/password', {
    method: 'POST', requestOrigin: ownerOrigin, requestHost: ownerHost,
    body: { email: 'owner.chez-nours@example.com', password: f.ownerPassword, deviceLabel: 'Beds24 status test' },
  });
  const elevated = await f.request('/owner/mfa/verify', {
    method: 'POST', requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: password.cookie,
    csrf: password.json.csrfToken, body: { code: totp(f.ownerSecret, f.clock.value).code },
  });
  const result = await f.request('/api/v1/owner/beds24/status', {
    requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
  });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.json, {
    configured: true,
    identityMatched: true,
    availability: { state: 'fresh', reason: null, nights: 2 },
    offers: { state: 'fresh', reason: null, count: 1 },
    bookings: { state: 'fresh', reason: null, count: 0 },
    content: { state: 'unknown', reason: 'content_or_config_fields_missing', available: false },
  });
  assert.doesNotMatch(result.text, /hidden|250|offerId/);
  const syncStatus = await f.request('/api/v1/owner/beds24/sync', {
    requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
  });
  assert.equal(syncStatus.response.status, 200);
  assert.deepEqual(syncStatus.json, { configured: true, cursor: null, reservations: 0, inbox: {}, outbox: {}, conflicts: { count: 0, lastReason: null } });
  const syncRun = await f.request('/api/v1/owner/beds24/sync', {
    method: 'POST', requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
    csrf: elevated.json.csrfToken, body: {},
  });
  assert.equal(syncRun.response.status, 200);
  assert.equal(syncRun.json.state, 'ready');
  assert.equal(syncRun.json.decisions, 0);
  assert.equal(syncRun.json.conflicts, 0);
  assert.match(syncRun.json.cursorUpdatedAt, /^20\d\d-/);
  beds24Records.push({ id: 101, propertyId: 1, roomId: 2, arrival: '2028-11-14', departure: '2028-11-16', status: 'confirmed', channel: 'direct', modifiedTime: '2026-11-03T10:00:00Z' });
  const overlappingSync = await f.request('/api/v1/owner/beds24/sync', {
    method: 'POST', requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie,
    csrf: elevated.json.csrfToken, body: {},
  });
  assert.equal(overlappingSync.response.status, 200);
  assert.equal(overlappingSync.json.state, 'conflict');
  assert.equal(overlappingSync.json.decisions, 0);
  assert.equal(overlappingSync.json.conflicts, 1);
  const conflictStatus = await f.request('/api/v1/owner/beds24/sync', { requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie });
  assert.equal(conflictStatus.json.conflicts.count, 1);
  assert.equal(conflictStatus.json.conflicts.lastReason, 'manual_reconciliation_required');
  const calendar = await f.request('/api/v1/owner/calendar', { requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie });
  assert.equal(calendar.response.status, 200, calendar.text);
  assert.equal(calendar.json.sourcePolicy, 'BEDS24_READ_ONLY_PRIORITY');
  assert.ok(['OPEN', 'CLOSED'].includes(calendar.json.salesState));
  assert.ok(calendar.json.items.every((item) => ['DIRECT', 'HOLD', 'BEDS24'].includes(item.source)));
  assert.doesNotMatch(calendar.text, /propertyId|roomId|offerId/);
  const continuity = await f.request('/api/v1/owner/continuity/export', { requestOrigin: ownerOrigin, requestHost: ownerHost, cookie: elevated.cookie });
  assert.equal(continuity.response.status, 200);
  assert.equal(continuity.json.sourcePolicy, 'BEDS24_READ_ONLY_PRIORITY');
  assert.equal(Object.hasOwn(continuity.json, 'guests'), false);
  const unauthenticated = await f.request('/api/v1/owner/beds24/status', { requestHost: ownerHost, requestOrigin: ownerOrigin });
  assert.equal(unauthenticated.response.status, 401);
  const unauthenticatedSync = await f.request('/api/v1/owner/beds24/sync', { requestHost: ownerHost, requestOrigin: ownerOrigin });
  assert.equal(unauthenticatedSync.response.status, 401);
});

test('guest availability and quote use the Beds24 read-only branch without enabling checkout', async (t) => {
  const beds24Client = {
    async readAvailability({ arrival, departure }) {
      const observedAt = Date.now() - 1000;
      return { state: 'fresh', freshness: { state: 'fresh', observedAt: new Date(observedAt).toISOString(), staleAt: new Date(observedAt + 60000).toISOString(), maxAgeMs: 60000 }, context: { kind: 'availability', arrival, departure }, data: { availability: { [arrival]: true, '2027-03-11': true } } };
    },
    async readOffers({ arrival, departure, numAdults, numChildren }) {
      const observedAt = Date.now() - 1000;
      return { state: 'fresh', freshness: { state: 'fresh', observedAt: new Date(observedAt).toISOString(), staleAt: new Date(observedAt + 60000).toISOString(), maxAgeMs: 60000 }, context: { kind: 'offers', arrival, departure, numAdults, numChildren }, data: { offers: [{ offerId: 7, offerName: 'Flexible', price: 240, unitsAvailable: 1 }] } };
    },
  };
  const f = await backendFixture(t, { beds24Client });
  const availability = await f.request('/api/v1/availability?from=2027-03-10&to=2027-03-12');
  assert.equal(availability.response.status, 200);
  assert.equal(availability.json.environment, 'BEDS24_READ_ONLY');
  assert.equal(availability.json.bookable, false);
  const quote = await f.request('/api/v1/quotes', {
    method: 'POST', body: { checkIn: '2027-03-10', checkOut: '2027-03-12', guestCount: 2 },
  });
  assert.equal(quote.response.status, 200);
  assert.equal(quote.json.environment, 'BEDS24_READ_ONLY');
  assert.equal(quote.json.validForPayment, false);
  assert.equal(quote.json.totalMinor, 24000);
});

test('explicit local demo capability uses synthetic availability even when Beds24 is configured', async (t) => {
  const beds24Client = {
    async readAvailability() { throw new Error('demo must not call Beds24'); },
    async readOffers() { throw new Error('demo must not call Beds24'); },
  };
  const f = await backendFixture(t, { beds24Client });
  const demoHeaders = { 'X-Demo-Mail-Key': 'synthetic-demo-capability' };
  const availability = await f.request('/api/v1/availability?from=2027-03-11&to=2027-03-14', { headers: demoHeaders });
  assert.equal(availability.response.status, 200);
  assert.equal(availability.json.environment, 'SYNTHETIC_REVIEW_FIXTURE');
  const quote = await f.request('/api/v1/quotes', {
    method: 'POST', headers: demoHeaders, body: { checkIn: '2027-03-11', checkOut: '2027-03-14', guestCount: 2 },
  });
  assert.equal(quote.response.status, 200);
  assert.equal(quote.json.environment, 'SYNTHETIC_REVIEW_FIXTURE');
  assert.equal(quote.json.warningCode, 'ILLUSTRATIVE_ONLY_NOT_A_PRICE');
});

test('month availability projects Beds24 daily prices without enabling checkout', async (t) => {
  const fresh = (data, context) => ({ state: 'fresh', freshness: { state: 'fresh', observedAt: new Date(Date.now() - 1000).toISOString(), staleAt: new Date(Date.now() + 59000).toISOString(), maxAgeMs: 60000 }, context, data });
  const beds24Client = {
    async readAvailabilityCalendar() {
      return fresh({ availability: { '2027-03-10': true, '2027-03-11': true } }, { kind: 'availability-calendar' });
    },
    async readCalendar() {
      return fresh({ calendar: [{ from: '2027-03-10', to: '2027-03-11', numAvail: 1, price1: 120 }] }, { kind: 'calendar' });
    },
  };
  const f = await backendFixture(t, { beds24Client });
  const availability = await f.request('/api/v1/availability?from=2027-03-10&to=2027-03-12&view=month');
  assert.equal(availability.response.status, 200);
  assert.deepEqual(availability.json.nights.map(({ date, priceMinor, priceCurrency }) => ({ date, priceMinor, priceCurrency })), [
    { date: '2027-03-10', priceMinor: 12000, priceCurrency: 'EUR' },
    { date: '2027-03-11', priceMinor: 12000, priceCurrency: 'EUR' },
  ]);
  assert.equal(availability.json.bookable, false);
});

test('month availability keeps future prices when the requested month starts in the past', async (t) => {
  const today = new Date().toISOString().slice(0, 10);
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 3);
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 3);
  const from = start.toISOString().slice(0, 10);
  const to = end.toISOString().slice(0, 10);
  const beds24Client = {
    async readAvailabilityCalendar() {
      const availability = {};
      for (let current = new Date(`${today}T12:00:00Z`); current < end; current.setUTCDate(current.getUTCDate() + 1)) availability[current.toISOString().slice(0, 10)] = true;
      return { state: 'fresh', data: { availability } };
    },
    async readCalendar({ startDate, endDate }) {
      assert.equal(startDate, today);
      return { state: 'fresh', data: { calendar: [{ from: startDate, to: endDate, numAvail: 1, price1: 100 }] } };
    },
  };
  const f = await backendFixture(t, { beds24Client });
  const availability = await f.request(`/api/v1/availability?from=${from}&to=${to}&view=month`);
  assert.equal(availability.response.status, 200);
  assert.ok(availability.json.nights.some((night) => night.date === today && night.priceMinor === 10000));
});

test('Beds24 quota/provider failures fail closed instead of returning an internal error', async (t) => {
  const beds24Client = {
    async readAvailabilityCalendar() { throw Object.assign(new Error('provider quota'), { code: 'BEDS24_HTTP_ERROR', status: 429 }); },
    async readAvailability() { throw Object.assign(new Error('provider quota'), { code: 'BEDS24_HTTP_ERROR', status: 429 }); },
    async readOffers() { throw Object.assign(new Error('provider quota'), { code: 'BEDS24_HTTP_ERROR', status: 429 }); },
  };
  const f = await backendFixture(t, { beds24Client });
  const availability = await f.request('/api/v1/availability?from=2027-03-10&to=2027-03-12&view=month');
  assert.equal(availability.response.status, 200);
  assert.equal(availability.json.providerState, 'unknown');
  assert.equal(availability.json.bookable, false);
  const quote = await f.request('/api/v1/quotes', { method: 'POST', body: { checkIn: '2027-03-10', checkOut: '2027-03-12', guestCount: 2 } });
  assert.equal(quote.response.status, 200);
  assert.equal(quote.json.warningCode, 'PROVIDER_OBSERVATION_UNKNOWN');
  assert.equal(quote.json.totalMinor, null);
});

test('month availability is cached briefly to avoid repeated Beds24 quota consumption', async (t) => {
  let availabilityCalls = 0;
  const beds24Client = {
    async readAvailabilityCalendar() {
      availabilityCalls += 1;
      return { state: 'fresh', data: { availability: { '2027-03-10': true, '2027-03-11': true } } };
    },
    async readCalendar() { return { state: 'fresh', data: { calendar: [{ from: '2027-03-10', to: '2027-03-11', numAvail: 1, price1: 100 }] } }; },
  };
  const f = await backendFixture(t, { beds24Client });
  const path = '/api/v1/availability?from=2027-03-10&to=2027-03-12&view=month';
  assert.equal((await f.request(path)).response.status, 200);
  assert.equal((await f.request(path)).response.status, 200);
  assert.equal(availabilityCalls, 1);
});

test('redaction sentinel confines synthetic credentials to explicit delivery channels', async (t) => {
  const f = await backendFixture(t);
  const sentinelEmail = 'redaction-sentinel@example.com';
  const sentinelWrongOtp = '987654';
  const sentinelBadCapability = 'sentinel-invalid-demo-capability';
  const sentinelBadSession = 'sentinel-invalid-session-token';
  const observedUrls = [];
  const errorBodies = [];
  const capturedRuntimeOutput = [];
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  const capture = (...values) => capturedRuntimeOutput.push(values.map(String).join(' '));
  console.log = capture;
  console.warn = capture;
  console.error = capture;

  const recorded = async (path, options) => {
    observedUrls.push(path);
    return f.request(path, options);
  };

  try {
    const ordinaryShell = await recorded('/');
    assert.equal(ordinaryShell.response.status, 200);
    assert.doesNotMatch(ordinaryShell.text, new RegExp(f.demoMailKey));

    const unknownStart = await recorded('/auth/otp/start', { method: 'POST', body: { email: sentinelEmail } });
    assert.equal(unknownStart.response.status, 202);
    assert.doesNotMatch(unknownStart.text, new RegExp(sentinelEmail));

    const verifyFailure = await recorded('/auth/otp/verify', {
      method: 'POST',
      body: { email: sentinelEmail, code: sentinelWrongOtp, deviceLabel: 'Redaction sentinel' },
    });
    assert.equal(verifyFailure.response.status, 401);
    errorBodies.push(verifyFailure.text);

    const capabilityFailure = await recorded('/__test/mail/latest', {
      headers: { 'X-Demo-Mail-Key': sentinelBadCapability },
    });
    assert.equal(capabilityFailure.response.status, 404);
    errorBodies.push(capabilityFailure.text);

    const protectedFailure = await recorded('/reservations/reservation-cn-m0-001', {
      cookie: `cn_session=${sentinelBadSession}`,
    });
    assert.equal(protectedFailure.response.status, 401);
    errorBodies.push(protectedFailure.text);

    const knownEmail = 'camille.chez-nours@example.com';
    const start = await recorded('/auth/otp/start', { method: 'POST', body: { email: knownEmail } });
    assert.equal(start.response.status, 202);
    const demoMail = await recorded(`/__test/mail/latest?email=${encodeURIComponent(knownEmail)}`, {
      headers: { 'X-Demo-Mail-Key': f.demoMailKey },
    });
    assert.equal(demoMail.response.status, 200);
    const deliveredOtp = demoMail.json.code;
    assert.match(deliveredOtp, /^\d{6}$/);

    const auth = await recorded('/auth/otp/verify', {
      method: 'POST',
      body: { email: knownEmail, code: deliveredOtp, deviceLabel: 'Redaction sentinel success' },
    });
    assert.equal(auth.response.status, 200);
    const csrfToken = auth.json.csrfToken;
    const sessionToken = decodeURIComponent(auth.cookie.split('=').slice(1).join('='));
    assert.ok(csrfToken);
    assert.ok(sessionToken);

    const sessions = await recorded('/account/sessions', { cookie: auth.cookie });
    const reservation = await recorded('/reservations/reservation-cn-m0-001', { cookie: auth.cookie });
    const logout = await recorded('/auth/logout', {
      method: 'POST', cookie: auth.cookie, csrf: csrfToken, body: {},
    });
    assert.equal(sessions.response.status, 200);
    assert.equal(reservation.response.status, 200);
    assert.equal(logout.response.status, 200);

    // Explicit, local-only delivery channels are intentionally narrow.
    assert.equal(demoMail.json.code, deliveredOtp);
    assert.equal(auth.json.csrfToken, csrfToken);
    assert.match(auth.response.headers.get('set-cookie'), /HttpOnly/);

    const forbiddenInPublicFailures = [
      sentinelEmail,
      sentinelWrongOtp,
      sentinelBadCapability,
      sentinelBadSession,
      f.demoMailKey,
      deliveredOtp,
      csrfToken,
      sessionToken,
    ];
    const publicFailures = errorBodies.join('\n');
    const runtimeOutput = capturedRuntimeOutput.join('\n');
    const urls = observedUrls.join('\n');
    const ordinaryStatic = ordinaryShell.text;
    for (const secret of forbiddenInPublicFailures) {
      assert.equal(publicFailures.includes(secret), false, `public error leaked sentinel ${secret.slice(0, 4)}`);
      assert.equal(runtimeOutput.includes(secret), false, `runtime output leaked sentinel ${secret.slice(0, 4)}`);
      assert.equal(urls.includes(secret), false, `URL leaked sentinel ${secret.slice(0, 4)}`);
      assert.equal(ordinaryStatic.includes(secret), false, `ordinary shell leaked sentinel ${secret.slice(0, 4)}`);
    }

    const successfulNonDeliveryBodies = [start.text, sessions.text, reservation.text, logout.text].join('\n');
    for (const secret of [sentinelEmail, deliveredOtp, csrfToken, sessionToken, f.demoMailKey]) {
      assert.equal(successfulNonDeliveryBodies.includes(secret), false);
    }
    assert.equal(auth.text.includes(deliveredOtp), false);
    assert.equal(auth.text.includes(sessionToken), false);
    assert.equal(auth.text.includes(f.demoMailKey), false);
    assert.equal(demoMail.text.includes(f.demoMailKey), false);
    assert.equal(demoMail.text.includes(csrfToken), false);
    assert.equal(demoMail.text.includes(sessionToken), false);
  } finally {
    console.log = originalLog;
    console.warn = originalWarn;
    console.error = originalError;
  }
});

test('TV guide keeps its published address and relative assets after the production cutover', async t => {
  const f = await backendFixture(t);
  const guide = await f.request('/tv-guide/');
  assert.equal(guide.response.status, 200);
  assert.match(guide.text, /Chez Nours · Guide du séjour/);
  assert.doesNotMatch(guide.text, /__CN_LOCAL_DEMO__/);
  assert.match(guide.text, /src="\/analytics-config\.js"/);
  assert.match(guide.response.headers.get('content-security-policy'), /script-src 'self' https:\/\/www\.googletagmanager\.com/);
  const stylesheet = await f.request('/tv-guide/guide.css');
  assert.equal(stylesheet.response.status, 200);
  assert.match(stylesheet.response.headers.get('content-type'), /text\/css/);
  const config = await f.request('/tv-guide/guide-config.js');
  assert.equal(config.response.status, 200);
  const image = await f.request('/tv-guide/chez-nours.jpeg');
  assert.equal(image.response.status, 200);
  assert.match(image.response.headers.get('content-type'), /image\/jpeg/);
});

test('shared analytics assets are available while owner and API policies stay restricted', async t => {
  const f = await backendFixture(t);
  for (const [path, contentType] of [['/analytics.js', /javascript/], ['/analytics-config.js', /javascript/], ['/analytics.css', /text\/css/]]) {
    const asset = await f.request(path);
    assert.equal(asset.response.status, 200);
    assert.match(asset.response.headers.get('content-type'), contentType);
  }
  const ownerHost = new URL(f.origin.replace('127.0.0.1', 'owner.chez-nours.localhost')).host;
  const owner = await f.request('/', { requestHost: ownerHost });
  assert.equal(owner.response.status, 200);
  assert.doesNotMatch(owner.response.headers.get('content-security-policy'), /googletagmanager|google-analytics/);
  const health = await f.request('/health');
  assert.doesNotMatch(health.response.headers.get('content-security-policy'), /googletagmanager|google-analytics/);
});
