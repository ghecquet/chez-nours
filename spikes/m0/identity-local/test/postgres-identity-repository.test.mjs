import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresIdentityRepository } from '../src/postgres-identity-repository.mjs';

function fakeDatabase() {
  const calls = [];
  return { calls, async transaction(fn) { return fn({ query: async (text, values) => { calls.push({ text, values }); return { rowCount: 1, rows: [{ customer_id: 'c1', challenge_id: 'otp1', session_id: 's1' }] }; } }); }, async query(text, values) { calls.push({ text, values }); return { rowCount: 1, rows: [{ session_id: 's1', role: 'customer' }] }; } };
}

test('Postgres identity repository uses async parameterized customer, OTP and session queries', async () => {
  const db = fakeDatabase();
  const repo = new PostgresIdentityRepository({ database: db });
  assert.equal((await repo.ensureCustomer({ email: 'Guest@Example.net' })).customer_id, 'c1');
  assert.equal((await repo.createOtpChallenge({ emailHash: 'e', codeHash: 'c', requestIpHash: 'i', expiresAt: new Date() })).challenge_id, 'otp1');
  assert.equal((await repo.createSession({ customerId: 'c1', tokenHash: 't', csrfHash: 'x', idleExpiresAt: new Date(), absoluteExpiresAt: new Date() })).session_id, 's1');
  assert.equal((await repo.findSession('t')).role, 'customer');
  assert.ok(db.calls.every(({ text }) => !text.includes('?')));
});
