import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresStripeBookingService } from '../src/postgres-stripe-booking-service.mjs';

function fixture() {
  const attempts = new Map();
  const webhooks = new Set();
  const repository = {
    async getHold() { return { hold_id: 'h1', flow_id: 'f1', quote_id: 'q1', status: 'ACTIVE', expires_at: new Date(Date.now() + 2_700_000), check_in: '2030-01-01', check_out: '2030-01-02', guest_count: 2, currency: 'EUR', line_items: [{ code: 'RATE', label: 'Rate', amountMinor: 1000, currency: 'EUR' }], total_minor: 1000, pricing_version: 'v1', terms_sha256: 'a'.repeat(64), house_rules_sha256: 'b'.repeat(64) }; },
    async createStripeAttempt() { const row = { attempt_id: 'a1', flow_id: 'f1', hold_id: 'h1', quote_id: 'q1', status: 'CREATING' }; attempts.set('a1', row); return row; },
    async updateAttempt(id, fields) { const row = { ...attempts.get(id), ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) }; attempts.set(id, row); return row; },
    async getAttempt(id) { return attempts.get(id) ?? null; },
    async recordWebhook({ eventId }) { if (webhooks.has(eventId)) return { processing_state: 'DUPLICATE' }; webhooks.add(eventId); return { processing_state: 'RECEIVED' }; },
  };
  const stripeAdapter = {
    async createCheckoutSession({ attemptId }) { return { sessionId: 'cs_test_1', checkoutUrl: 'https://checkout.stripe.com/test', attemptId, holdId: 'h1', expiresAt: new Date(Date.now() + 1_000_000).toISOString() }; },
    verifyWebhook() { return { supported: true, event: { id: 'evt_1', type: 'checkout.session.completed', livemode: false, data: { object: { id: 'cs_test_1', metadata: { attempt_id: 'a1' } } } } }; },
    async retrieveCheckoutSession() { return { id: 'cs_test_1', livemode: false, mode: 'payment', client_reference_id: 'h1', currency: 'eur', amount_total: 1000, expires_at: Math.floor((Date.now() + 1_000_000) / 1000), payment_method_types: ['card'], metadata: { environment: 'm1-test', attempt_id: 'a1', hold_id: 'h1', quote_id: 'q1', quote_sha256: 'x', terms_sha256: 'a'.repeat(64), house_rules_sha256: 'b'.repeat(64) }, status: 'complete', payment_status: 'paid', payment_intent: 'pi_1' }; },
    validateRetrievedSession() { return { classification: 'PAYMENT_VERIFIED', reasonCodes: [] }; },
  };
  return { repository, stripeAdapter };
}

test('Postgres Stripe service starts checkout and idempotently ingests webhook', async () => {
  const f = fixture();
  const service = new PostgresStripeBookingService({ ...f });
  const session = await service.startCheckout('f1', 'h1');
  assert.equal(session.sessionId, 'cs_test_1');
  const first = await service.ingestWebhook('{}', 'sig');
  assert.equal(first.processingState, 'APPLIED');
  assert.equal((await service.getAttemptStatus('a1')).status, 'PAYMENT_VERIFIED');
  assert.equal((await service.ingestWebhook('{}', 'sig')).duplicateEvent, true);
});
