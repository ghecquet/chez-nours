import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres application operations schema is repeatable and supports outbox/payment records', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  try {
    await database.migrate();
    await database.migrate();
    await database.query('TRUNCATE application_outbox, payment_transactions, bookings, owner_operations, command_results, night_allocations, holds CASCADE');
    await database.transaction(async (tx) => {
      await tx.query("INSERT INTO holds(id, status, expires_at) VALUES ('schema-hold', 'ACTIVE', now() + interval '1 hour')");
      await tx.query("INSERT INTO bookings(booking_id, hold_id, status, guest_email, guest_count, check_in, check_out, total_minor, currency) VALUES ('booking-1', 'schema-hold', 'PENDING', 'guest@example.com', 2, '2030-04-01', '2030-04-03', 120000, 'EUR')");
      await tx.query("INSERT INTO payment_transactions(payment_id, booking_id, provider, status, amount_minor, currency) VALUES ('payment-1', 'booking-1', 'STRIPE', 'PENDING', 120000, 'EUR')");
      await tx.query("INSERT INTO application_outbox(outbox_id, topic, aggregate_id, payload) VALUES ('outbox-1', 'booking.payment.requested', 'booking-1', '{\"paymentId\":\"payment-1\"}')");
      await tx.query("INSERT INTO owner_operations(operation_id, operation_type, aggregate_id, actor, payload) VALUES ('op-1', 'REVIEW_PAYMENT', 'booking-1', 'owner', '{}')");
    });
    assert.equal((await database.query('SELECT count(*)::int AS count FROM bookings')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM payment_transactions')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM application_outbox')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM owner_operations')).rows[0].count, 1);
  } finally { await database.close(); }
});
