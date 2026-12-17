import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresBookingFlowService } from '../src/postgres-booking-flow-service.mjs';

test('Postgres booking flow service validates quotes, creates holds and records payment events', async () => {
  const repository = {
    async createFlow() { return { flow_id: 'f1', created_at: new Date(), expires_at: new Date() }; },
    async createQuote(value) { assert.equal(value.flowId, 'f1'); return { quote_id: 'q1' }; },
    async createHold(value) { assert.equal(value.quoteId, 'q1'); return { hold_id: 'h1', status: 'ACTIVE', expires_at: new Date() }; },
    async getHold() { return { hold_id: 'h1', flow_id: 'f1', quote_id: 'q1', status: 'ACTIVE', expires_at: new Date(), check_in: '2030-01-01', check_out: '2030-01-02', guest_count: 2, currency: 'EUR', line_items: [{ amountMinor: 100, currency: 'EUR', label: 'Rate' }], total_minor: 100, pricing_version: 'v1', terms_sha256: 'a'.repeat(64), house_rules_sha256: 'b'.repeat(64) }; },
    async recordPaymentEvent(value) { return { status: 'SUCCEEDED', eventId: value.eventId }; },
  };
  const service = new PostgresBookingFlowService({ repository, now: () => 1_700_000_000_000 });
  assert.equal((await service.createFlow({ guestEmail: 'guest@example.net' })).flowId, 'f1');
  assert.equal((await service.createQuote('f1', { checkIn: '2030-01-01', checkOut: '2030-01-02', guestCount: 2 })).quoteId, 'q1');
  assert.equal((await service.createHold('f1', 'q1', 'idempotency-1')).holdId, 'h1');
  assert.equal((await service.appendSimulatedPaymentEvent('f1', 'h1', { eventId: 'event-1', outcome: 'SUCCEEDED' })).status, 'SUCCEEDED');
});
