import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresPaymentService } from '../src/postgres-payment-service.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres payment boundary is idempotent and confirms only canonical success', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  try {
    await database.migrate();
    await database.query('TRUNCATE payment_events, application_outbox, payment_transactions, bookings, command_results, night_allocations, holds CASCADE');
    await database.query("INSERT INTO holds(id, status, expires_at) VALUES ('payment-hold', 'ACTIVE', now() + interval '1 hour')");
    await database.query("INSERT INTO bookings(booking_id, hold_id, status, guest_email, guest_count, check_in, check_out, total_minor, currency) VALUES ('payment-booking', 'payment-hold', 'PENDING', 'guest@example.com', 2, '2030-05-01', '2030-05-03', 120000, 'EUR')");
    const service = new PostgresPaymentService({ database });
    const payment = await service.createPayment({ paymentId: 'payment-id', bookingId: 'payment-booking', amountMinor: 120000 });
    assert.equal(payment.status, 'PENDING');
    assert.equal((await service.createPayment({ paymentId: 'different', bookingId: 'payment-booking', amountMinor: 120000 })).payment_id, 'payment-id');
    const applied = await service.applyEvent({ eventId: 'evt-paid', eventType: 'payment_intent.succeeded', paymentId: 'payment-id' });
    assert.equal(applied.bookingConfirmed, true);
    assert.equal((await service.applyEvent({ eventId: 'evt-paid', eventType: 'payment_intent.succeeded', paymentId: 'payment-id' })).duplicate, true);
    assert.equal((await database.query("SELECT status FROM bookings WHERE booking_id = 'payment-booking'")).rows[0].status, 'CONFIRMED');
  } finally { await database.close(); }
});
