import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresReservationRepository } from '../src/postgres-reservation-repository.mjs';

test('Postgres reservation repository projects customer-owned booking rows', async () => {
  const database = { async query(sql, values) {
    assert.match(sql, /FROM bookings/);
    assert.deepEqual(values, ['customer-1']);
    return { rows: [{ booking_id: 'booking-1', guest_count: 2, check_in: '2032-02-11', check_out: '2032-02-13', total_minor: 12000, currency: 'EUR', status: 'CONFIRMED' }] };
  } };
  const repository = new PostgresReservationRepository({ database });
  const result = await repository.historyForCustomer('customer-1');
  assert.deepEqual(result[0].itinerary, { checkIn: '2032-02-11', checkOut: '2032-02-13', guestCount: 2 });
  assert.equal(result[0].billing.totalMinor, 12000);
});
