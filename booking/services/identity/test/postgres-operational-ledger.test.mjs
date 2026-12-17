import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresOperationalLedger } from '../src/postgres-operational-ledger.mjs';

function fakeDatabase(responses = []) {
  const queries = [];
  return {
    queries,
    async transaction(operation) {
      return operation({
        async query(text, values) {
          queries.push({ text, values });
          return responses.shift() ?? { rowCount: 1, rows: [{ booking_id: 'b1', state: 'READY' }] };
        },
      });
    },
  };
}

test('operational ledger records Stripe event, booking, payment and Beds24 outbox in PostgreSQL transactions', async () => {
  const db = fakeDatabase([
    { rowCount: 1, rows: [{ event_id: 'evt_1', state: 'RECEIVED' }] },
    { rowCount: 1, rows: [{ booking_id: 'b1', status: 'CONFIRMED' }] },
    { rowCount: 1, rows: [{ payment_id: 'p1', booking_id: 'b1', status: 'PAID' }] },
    { rowCount: 1, rows: [] },
    { rowCount: 0, rows: [] },
    { rowCount: 1, rows: [{ outbox_id: 'o1', state: 'READY' }] },
  ]);
  const ledger = new PostgresOperationalLedger({ database: db });
  assert.deepEqual(await ledger.recordStripeEvent({ eventId: 'evt_1', eventType: 'checkout.session.completed', payload: { ok: true } }), { eventId: 'evt_1', inserted: true, state: 'RECEIVED' });
  assert.equal((await ledger.upsertBooking({ bookingId: 'b1', holdId: 'h1', guestEmail: 'guest@example.net', guestCount: 2, checkIn: '2030-01-01', checkOut: '2030-01-03', totalMinor: 20000 })).status, 'CONFIRMED');
  assert.equal((await ledger.recordPayment({ bookingId: 'b1', amountMinor: 20000, status: 'PAID', providerEventId: 'evt_1' })).status, 'PAID');
  assert.equal((await ledger.enqueueBeds24Create({ bookingId: 'b1', payload: { arrival: '2030-01-01' } })).state, 'READY');
  assert.equal(db.queries.length, 6);
  assert.match(db.queries[5].text, /beds24\.booking\.create/);
});
