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
