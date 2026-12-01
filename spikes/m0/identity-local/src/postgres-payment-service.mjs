import { randomUUID } from 'node:crypto';

export class PostgresPaymentService {
  constructor({ database } = {}) {
    if (!database || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
  }

  async createPayment({ paymentId = randomUUID(), bookingId, amountMinor, currency = 'EUR' } = {}) {
    if (!bookingId || !Number.isSafeInteger(amountMinor) || amountMinor < 1) throw new Error('PAYMENT_INPUT_INVALID');
    return this.database.transaction(async (tx) => {
      const booking = await tx.query('SELECT booking_id, status, total_minor, currency FROM bookings WHERE booking_id = $1 FOR UPDATE', [bookingId]);
      if (!booking.rowCount || booking.rows[0].status !== 'PENDING') throw new Error('BOOKING_NOT_PAYABLE');
      if (Number(booking.rows[0].total_minor) !== amountMinor || booking.rows[0].currency !== currency) throw new Error('PAYMENT_AMOUNT_MISMATCH');
      const existing = await tx.query('SELECT * FROM payment_transactions WHERE booking_id = $1', [bookingId]);
      if (existing.rowCount) return existing.rows[0];
      const row = (await tx.query(
        `INSERT INTO payment_transactions(payment_id, booking_id, provider, status, amount_minor, currency)
         VALUES ($1, $2, 'STRIPE', 'PENDING', $3, $4) RETURNING *`,
        [paymentId, bookingId, amountMinor, currency],
      )).rows[0];
      await tx.query(
        `INSERT INTO application_outbox(outbox_id, topic, aggregate_id, payload)
         VALUES ($1, 'stripe.checkout.requested', $2, $3::jsonb)`,
        [randomUUID(), bookingId, JSON.stringify({ paymentId: row.payment_id, bookingId, amountMinor, currency })],
      );
      return row;
    });
  }

  async applyEvent({ eventId, eventType, paymentId, payload = {} } = {}) {
    if (!eventId || !eventType || !paymentId) throw new Error('PAYMENT_EVENT_INVALID');
    return this.database.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO payment_events(event_id, payment_id, event_type, payload)
         VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`,
        [eventId, paymentId, eventType, JSON.stringify(payload)],
      );
      if (!inserted.rowCount) return { duplicate: true };
      const payment = await tx.query('SELECT payment_id, booking_id, status FROM payment_transactions WHERE payment_id = $1 FOR UPDATE', [paymentId]);
      if (!payment.rowCount) throw new Error('PAYMENT_NOT_FOUND');
      let nextStatus;
      if (eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded') nextStatus = 'PAID';
      else if (eventType === 'refund.created' || eventType === 'refund.updated') nextStatus = 'REFUNDED';
      else if (eventType === 'payment_intent.payment_failed') nextStatus = 'FAILED';
      else nextStatus = 'MANUAL_REVIEW';
      const updated = await tx.query('UPDATE payment_transactions SET status = $1, provider_event_id = $2, updated_at = clock_timestamp() WHERE payment_id = $3 RETURNING *', [nextStatus, eventId, paymentId]);
      await tx.query('UPDATE payment_events SET state = $1, processed_at = clock_timestamp() WHERE event_id = $2', [nextStatus === 'MANUAL_REVIEW' ? 'MANUAL_REVIEW' : 'APPLIED', eventId]);
      if (nextStatus === 'PAID') await tx.query("UPDATE bookings SET status = 'CONFIRMED', updated_at = clock_timestamp() WHERE booking_id = $1", [payment.rows[0].booking_id]);
      return { duplicate: false, payment: updated.rows[0], bookingConfirmed: nextStatus === 'PAID' };
    });
  }
}
