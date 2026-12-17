import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresAuthService } from '../src/postgres-auth-service.mjs';

test('PostgresAuthService exposes async OTP/session methods with generic start response', async () => {
  const queries = [];
  const repository = {
    database: { query: async (text, values) => { queries.push({ text, values }); return text.includes('identity_customers') ? { rows: [{ customer_id: 'c1', status: 'ACTIVE', role: 'customer' }] } : { rows: [] }; } },
    async findCustomerByEmail() { return { customer_id: 'c1', status: 'ACTIVE' }; },
    async createOtpChallenge() { return { challenge_id: 'otp1' }; },
    async latestOtp() { return null; },
    async incrementOtpAttempts() {},
    async consumeOtp() {},
    async createSession() { return { session_id: 's1' }; },
    async findSession() { return null; },
    async revokeSession() {},
  };
  const service = new PostgresAuthService({ repository, pepper: 'test-pepper', now: () => 1_700_000_000_000 });
  assert.deepEqual(await service.startOtp('guest@example.net', '127.0.0.1'), { message: 'If this address is eligible, a code will arrive shortly.' });
  assert.equal(await service.verifyOtp('guest@example.net', '000000'), null);
  assert.equal(queries.length, 0);
});

test('Smoobu OTP gives a generic response, verifies live stay access, and creates one session per code', async () => {
  const email = 'traveller@chez-nours.com';
  const customer = { customer_id: 'c1', role: 'customer', status: 'ACTIVE', normalized_email: email };
  let challenge;
  let eligible = true;
  let allowed = true;
  let consumed = false;
  let sessions = 0;
  let lookups = 0;
  let delivered;
  const delivery = new Promise(resolve => { delivered = resolve; });
  const repository = {
    database: { query: async () => ({ rows: [customer] }) },
    async allowGuestOtpRequest() { return allowed; },
    async ensureGuestCustomer() { return customer; },
    async createOtpChallenge(input) {
      challenge = { challenge_id: 'otp1', customer_id: input.customerId, code_hash: input.codeHash, expires_at: input.expiresAt, attempts: 0, max_attempts: 5 };
    },
    async latestOtp() { return challenge; },
    async consumeOtp() {
      if (consumed) return false;
      consumed = true;
      return true;
    },
    async createSession() { sessions += 1; return { session_id: 's1' }; },
  };
  const auth = new PostgresAuthService({
    repository, pepper: 'test-pepper',
    guestAccess: {
      async history(address) { lookups += 1; return eligible && address === email ? [{ id: '100' }] : []; },
      async sendCode(to, id, code, locale) { delivered({ to, id, code, locale }); },
    },
  });
  assert.deepEqual(await auth.startOtp(email, '127.0.0.1', { locale: 'en' }), { message: 'If this address is eligible, a code will arrive shortly.' });
  const message = await delivery;
  assert.equal(message.id, '100');
  assert.equal(message.locale, 'en');
  assert.equal(message.to, email);
  assert.match(message.code, /^\d{6}$/);
  assert.notEqual(challenge.code_hash, message.code);

  eligible = false;
  assert.equal(await auth.verifyOtp(email, message.code), null);
  assert.equal(sessions, 0);
  eligible = true;
  const results = await Promise.all([auth.verifyOtp(email, message.code), auth.verifyOtp(email, message.code)]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(sessions, 1);

  allowed = false;
  const priorLookups = lookups;
  assert.deepEqual(await auth.startOtp(email), { message: 'If this address is eligible, a code will arrive shortly.' });
  assert.equal(lookups, priorLookups);
});
