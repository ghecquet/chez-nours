import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresStripeBridge } from '../src/postgres-stripe-bridge.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres Stripe bridge persists checkout reference and deduplicates verified webhook', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  try {
    await database.migrate();
    await database.query('TRUNCATE payment_events, application_outbox, payment_transactions, bookings, command_results, night_allocations, holds CASCADE');
    await database.query("INSERT INTO holds(id, status, expires_at) VALUES ('bridge-hold', 'ACTIVE', now() + interval '1 hour')");
    await database.query("INSERT INTO bookings(booking_id, hold_id, status, guest_email, guest_count, check_in, check_out, total_minor, currency) VALUES ('bridge-booking', 'bridge-hold', 'PENDING', 'guest@example.com', 2, '2030-06-01', '2030-06-03', 120000, 'EUR')");
    await database.query("INSERT INTO payment_transactions(payment_id, booking_id, provider, status, amount_minor, currency) VALUES ('bridge-payment', 'bridge-booking', 'STRIPE', 'PENDING', 120000, 'EUR')");
    await database.query("INSERT INTO application_outbox(outbox_id, topic, aggregate_id, payload) VALUES ('bridge-outbox', 'stripe.checkout.requested', 'bridge-booking', '{}')");
    const bridge = new PostgresStripeBridge({ database, stripeAdapter: { async createCheckoutSession() { return { sessionId: 'cs_test_bridge', checkoutUrl: 'https://checkout.stripe.com/cs_test_bridge' }; } } });
    const session = await bridge.createCheckout({ paymentId: 'bridge-payment', bookingId: 'bridge-booking', hold: {}, quote: {}, attemptId: 'attempt', idempotencyKey: 'idempotency', checkoutExpiresAt: new Date(Date.now() + 1_800_000).toISOString() });
    assert.equal(session.sessionId, 'cs_test_bridge');
    assert.equal((await database.query("SELECT provider_reference FROM payment_transactions WHERE payment_id = 'bridge-payment'")).rows[0].provider_reference, 'cs_test_bridge');
    const event = { id: 'evt_bridge', type: 'checkout.session.completed', livemode: false, data: { object: { id: 'cs_test_bridge' } } };
    assert.equal((await bridge.reconcileWebhook({ verified: { supported: true, event } })).applied, true);
    assert.equal((await bridge.reconcileWebhook({ verified: { supported: true, event } })).duplicate, true);
    assert.equal((await database.query("SELECT status FROM bookings WHERE booking_id = 'bridge-booking'")).rows[0].status, 'CONFIRMED');
  } finally { await database.close(); }
});
