export class PostgresStripeBridge {
  constructor({ database, stripeAdapter } = {}) {
    if (!database || !stripeAdapter) throw new TypeError('database and stripeAdapter are required');
    this.database = database;
    this.stripeAdapter = stripeAdapter;
  }

  async createCheckout({ paymentId, bookingId, hold, quote, attemptId, idempotencyKey, checkoutExpiresAt }) {
    const existing = await this.database.query('SELECT provider_reference, status FROM payment_transactions WHERE payment_id = $1', [paymentId]);
    if (!existing.rowCount) throw new Error('PAYMENT_NOT_FOUND');
    if (existing.rows[0].provider_reference) return { sessionId: existing.rows[0].provider_reference, replay: true };
    const session = await this.stripeAdapter.createCheckoutSession({ hold, quote, attemptId, idempotencyKey, checkoutExpiresAt });
    await this.database.transaction(async (tx) => {
      await tx.query('UPDATE payment_transactions SET provider_reference = $1, updated_at = clock_timestamp() WHERE payment_id = $2 AND provider_reference IS NULL', [session.sessionId, paymentId]);
      await tx.query("UPDATE application_outbox SET state = 'DONE', updated_at = clock_timestamp() WHERE topic = 'stripe.checkout.requested' AND aggregate_id = $1 AND state = 'READY'", [bookingId]);
    });
    return { ...session, replay: false };
  }

  async reconcileWebhook({ verified } = {}) {
    if (!verified?.supported) return { applied: false, reason: verified?.reason ?? 'UNSUPPORTED_EVENT' };
    const event = verified.event;
    const sessionId = event.data?.object?.id;
    const paymentIntentId = event.data?.object?.payment_intent?.id ?? event.data?.object?.payment_intent;
    const payment = await this.database.query('SELECT payment_id FROM payment_transactions WHERE provider_reference = $1 OR provider_reference = $2', [sessionId ?? '', paymentIntentId ?? '']);
    if (!payment.rowCount) return { applied: false, reason: 'PAYMENT_NOT_FOUND' };
    return this.database.transaction(async (tx) => {
      const row = await tx.query('SELECT payment_id FROM payment_transactions WHERE payment_id = $1 FOR UPDATE', [payment.rows[0].payment_id]);
      if (!row.rowCount) return { applied: false, reason: 'PAYMENT_NOT_FOUND' };
      const duplicate = await tx.query('SELECT event_id FROM payment_events WHERE event_id = $1', [event.id]);
      if (duplicate.rowCount) return { applied: false, duplicate: true };
      await tx.query('INSERT INTO payment_events(event_id, payment_id, event_type, payload) VALUES ($1, $2, $3, $4::jsonb)', [event.id, row.rows[0].payment_id, event.type, JSON.stringify(event)]);
      const next = event.type === 'checkout.session.completed' ? 'PAID' : event.type.includes('failed') ? 'FAILED' : 'MANUAL_REVIEW';
      await tx.query('UPDATE payment_transactions SET status = $1, provider_event_id = $2, updated_at = clock_timestamp() WHERE payment_id = $3', [next, event.id, row.rows[0].payment_id]);
      await tx.query('UPDATE payment_events SET state = $1, processed_at = clock_timestamp() WHERE event_id = $2', [next === 'MANUAL_REVIEW' ? 'MANUAL_REVIEW' : 'APPLIED', event.id]);
      if (next === 'PAID') await tx.query("UPDATE bookings SET status = 'CONFIRMED', updated_at = clock_timestamp() WHERE booking_id = (SELECT booking_id FROM payment_transactions WHERE payment_id = $1)", [row.rows[0].payment_id]);
      return { applied: true, paymentStatus: next };
    });
  }
}
