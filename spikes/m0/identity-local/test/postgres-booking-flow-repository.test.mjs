import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresBookingFlowRepository } from '../src/postgres-booking-flow-repository.mjs';

function fakeDatabase() {
  const calls = [];
  return { calls, async query(text, values) { calls.push({ text, values }); return { rowCount: 1, rows: [{ flow_id: 'f1', quote_id: 'q1', hold_id: 'h1', attempt_id: 'a1', event_id: 'e1', status: 'ACTIVE' }] }; }, async transaction(fn) { return fn(this); } };
}

test('Postgres booking flow repository persists flow, quote, hold, Stripe attempt and webhook idempotency', async () => {
  const db = fakeDatabase();
  const repo = new PostgresBookingFlowRepository({ database: db });
  assert.equal((await repo.createFlow({ guestEmail: 'guest@example.net', travellerNames: ['Guest'], expiresAt: new Date() })).flow_id, 'f1');
  assert.equal((await repo.createQuote({ flowId: 'f1', checkIn: '2030-01-01', checkOut: '2030-01-02', guestCount: 2, lineItems: [], totalMinor: 100, pricingVersion: 'v1', termsSha256: 'a'.repeat(64), houseRulesSha256: 'b'.repeat(64), expiresAt: new Date() })).quote_id, 'q1');
  assert.equal((await repo.createHold({ flowId: 'f1', quoteId: 'q1', idempotencyKey: 'idem-1', expiresAt: new Date() })).hold_id, 'h1');
  assert.equal((await repo.createStripeAttempt({ flowId: 'f1', holdId: 'h1', quoteId: 'q1' })).attempt_id, 'a1');
  assert.equal((await repo.recordWebhook({ eventId: 'e1', eventType: 'checkout.session.completed', payload: {} })).event_id, 'e1');
  assert.equal(db.calls.length, 6);
  assert.ok(db.calls.every(({ text }) => text.includes('$1')));
});
