import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { createAuthServer } from '../src/server.mjs';
import { sessionCookie } from '../src/cookies.mjs';
import { assertLocalRuntime } from '../src/runtime.mjs';
import { totp } from '../src/security.mjs';

async function httpFixture(t) {
  const f = fixture();
  let origin;
  const sinkKey = 'test-sink-key';
  const server = createAuthServer({ service: f.service, mailSink: f.sink, expectedOrigin: () => origin, sinkKey, enableTestSink: true });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); f.close(); });
  async function request(path, { method = 'GET', body, cookie, csrf, requestOrigin = origin, fetchSite = 'same-origin', headers = {} } = {}) {
    const requestHeaders = { ...headers };
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
    if (method !== 'GET') {
      if (requestOrigin !== null) requestHeaders.Origin = requestOrigin;
      if (fetchSite !== null) requestHeaders['Sec-Fetch-Site'] = fetchSite;
    }
    if (cookie) requestHeaders.Cookie = cookie;
    if (csrf) requestHeaders['X-CSRF-Token'] = csrf;
    const response = await fetch(`${origin}${path}`, { method, headers: requestHeaders, body: body === undefined ? undefined : JSON.stringify(body) });
    let json;
    try { json = await response.json(); } catch { json = null; }
    return { response, json, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  async function login(email = 'camille.chez-nours@example.com') {
    await request('/auth/otp/start', { method: 'POST', body: { email } });
    const code = f.sink.latestFor(email).code;
    return request('/auth/otp/verify', { method: 'POST', body: { email, code, deviceLabel: 'HTTP test' } });
  }
  return { ...f, origin, sinkKey, request, login };
}

test('runtime refuses production/non-loopback and cookie policy distinguishes local exception', () => {
  assert.throws(() => assertLocalRuntime({ NODE_ENV: 'production' }), /refuses production/);
  assert.throws(() => assertLocalRuntime({ AUTH_HOST: '0.0.0.0' }), /loopback/);
  const local = sessionCookie({ token: 'x' });
  assert.match(local, /HttpOnly/);
  assert.match(local, /SameSite=Lax/);
  assert.doesNotMatch(local, /Secure/);
  const production = sessionCookie({ token: 'x', production: true });
  assert.match(production, /^__Host-cn_session=/);
  assert.match(production, /; Secure/);
  assert.doesNotMatch(production, /Domain=/);
});

test('HTTP OTP flow is generic and test delivery requires explicit sink capability', async (t) => {
  const f = await httpFixture(t);
  const known = await f.request('/auth/otp/start', { method: 'POST', body: { email: 'camille.chez-nours@example.com' } });
  const unknown = await f.request('/auth/otp/start', { method: 'POST', body: { email: 'unknown@example.com' } });
  assert.equal(known.response.status, 202);
  assert.deepEqual(known.json, unknown.json);
  assert.equal((await f.request('/__test/mail/latest?email=camille.chez-nours%40example.com')).response.status, 404);
  const sink = await f.request('/__test/mail/latest?email=camille.chez-nours%40example.com', { headers: { 'X-Test-Sink-Key': f.sinkKey } });
  assert.equal(sink.response.status, 200);
  assert.match(sink.json.code, /^\d{6}$/);
});

test('HTTP OTP start stays generic when local delivery throws and records only redacted operator evidence', async (t) => {
  const f = await httpFixture(t);
  f.service.mailSink = { deliver() { throw new Error('injected adapter failure containing unsafe detail'); } };
  const addresses = [
    'camille.chez-nours@example.com',
    'unknown@example.com',
    'closed.chez-nours@example.com',
  ];
  const results = [];
  for (const email of addresses) {
    results.push(await f.request('/auth/otp/start', { method: 'POST', body: { email } }));
  }
  assert.deepEqual(results.map(({ response }) => response.status), [202, 202, 202]);
  assert.deepEqual(results.map(({ json }) => json), [results[0].json, results[0].json, results[0].json]);
  const events = f.db.prepare("SELECT event_type, actor_customer_id, subject_id, metadata_json FROM audit_events WHERE event_type = 'otp.delivery_failed'").all();
  assert.equal(events.length, 1);
  const serialized = JSON.stringify(events);
  for (const email of addresses) assert.equal(serialized.includes(email), false);
  assert.equal(serialized.includes('injected adapter failure'), false);
  assert.equal(serialized.includes('code'), false);
  assert.deepEqual(JSON.parse(events[0].metadata_json), { adapter: 'local-mail-sink', reason: 'adapter_error' });
});

test('HTTP unsafe methods enforce Origin, Fetch Metadata, and CSRF', async (t) => {
  const f = await httpFixture(t);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, requestOrigin: null })).response.status, 403);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, requestOrigin: 'https://evil.example' })).response.status, 403);
  assert.equal((await f.request('/auth/otp/start', { method: 'POST', body: {}, fetchSite: 'cross-site' })).response.status, 403);
  const login = await f.login();
  assert.equal(login.response.status, 200);
  assert.equal((await f.request('/auth/session/rotate', { method: 'POST', cookie: login.cookie })).response.status, 403);
  assert.equal((await f.request('/auth/session/rotate', { method: 'POST', cookie: login.cookie, csrf: 'wrong' })).response.status, 403);
  const rotated = await f.request('/auth/session/rotate', { method: 'POST', cookie: login.cookie, csrf: login.json.csrfToken });
  assert.equal(rotated.response.status, 200);
  assert.notEqual(rotated.cookie, login.cookie);
});

test('HTTP reservation lookups conceal cross-customer IDs and session list/revoke/logout work', async (t) => {
  const f = await httpFixture(t);
  const login = await f.login();
  const own = await f.request('/reservations/reservation-cn-m0-001', { cookie: login.cookie });
  const foreign = await f.request('/reservations/reservation-cn-m0-other', { cookie: login.cookie });
  const absent = await f.request('/reservations/absent', { cookie: login.cookie });
  assert.equal(own.response.status, 200);
  assert.equal(foreign.response.status, 404);
  assert.deepEqual(foreign.json, absent.json);
  const sessions = await f.request('/account/sessions', { cookie: login.cookie });
  assert.equal(sessions.response.status, 200);
  const id = sessions.json.sessions[0].id;
  assert.equal((await f.request(`/account/sessions/${id}/revoke`, { method: 'POST', cookie: login.cookie, csrf: login.json.csrfToken })).response.status, 200);
  assert.equal((await f.request('/account/sessions', { cookie: login.cookie })).response.status, 401);
  const next = await f.login();
  const logout = await f.request('/auth/logout', { method: 'POST', cookie: next.cookie, csrf: next.json.csrfToken });
  assert.equal(logout.response.status, 200);
  assert.match(logout.response.headers.get('set-cookie'), /Max-Age=0/);
});

test('HTTP owner high-impact route requires allowlist, AAL2, and fresh TOTP', async (t) => {
  const f = await httpFixture(t);
  const customer = await f.login();
  assert.equal((await f.request('/owner/high-impact', { method: 'POST', cookie: customer.cookie, csrf: customer.json.csrfToken, body: { action: 'refund', targetId: 'b1' } })).response.status, 403);
  const owner = await f.login('owner.chez-nours@example.com');
  const code = totp(f.ownerSecret, f.clock.value).code;
  const elevated = await f.request('/owner/mfa/verify', { method: 'POST', cookie: owner.cookie, csrf: owner.json.csrfToken, body: { code } });
  assert.equal(elevated.response.status, 200);
  const action = await f.request('/owner/high-impact', { method: 'POST', cookie: elevated.cookie, csrf: elevated.json.csrfToken, body: { action: 'refund', targetId: 'b1' } });
  assert.equal(action.response.status, 200);
  f.clock.value += 300_001;
  assert.equal((await f.request('/owner/high-impact', { method: 'POST', cookie: elevated.cookie, csrf: elevated.json.csrfToken, body: { action: 'refund', targetId: 'b1' } })).response.status, 403);
});
