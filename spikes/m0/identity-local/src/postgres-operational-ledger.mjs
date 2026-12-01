import { randomUUID } from 'node:crypto';

/**
 * PostgreSQL operational ledger for the payment/provider boundary.
 *
 * This repository is intentionally asynchronous and contains no SQLite
 * compatibility path. It records the durable facts needed to reconcile a
 * Stripe payment with a Beds24 booking and an outbox command.
 */
export class PostgresOperationalLedger {
  constructor({ database, now = () => new Date() } = {}) {
    if (!database || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
    this.now = now;
  }

  async recordStripeEvent({ eventId, eventType, payload, state = 'RECEIVED' } = {}) {
    if (!eventId || !eventType) throw new Error('STRIPE_EVENT_ID_REQUIRED');
    return this.database.transaction(async (tx) => {
      const result = await tx.query(
        `INSERT INTO payment_events(event_id, event_type, payload, state)
         VALUES ($1, $2, $3::jsonb, $4)
         ON CONFLICT (event_id) DO NOTHING
         RETURNING event_id, state`,
        [String(eventId), String(eventType), JSON.stringify(payload ?? {}), state],
      );
      return { eventId: String(eventId), inserted: result.rowCount === 1, state: result.rows[0]?.state ?? 'DUPLICATE' };
    });
  }

  async upsertBooking({ bookingId, holdId, status = 'PENDING', guestEmail, guestCount, checkIn, checkOut, totalMinor, currency = 'EUR', providerBookingId = null, providerReference = null, providerStatus = null } = {}) {
    if (!bookingId || !holdId || !guestEmail) throw new Error('BOOKING_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      const result = await tx.query(
        `INSERT INTO bookings(booking_id, hold_id, status, guest_email, guest_count, check_in, check_out, total_minor, currency, provider_booking_id, provider_reference, provider_status)
         VALUES ($1, $2, $3, $4, $5, $6::date, $7::date, $8, $9, $10, $11, $12)
         ON CONFLICT (booking_id) DO UPDATE SET status = EXCLUDED.status,
           guest_email = EXCLUDED.guest_email, guest_count = EXCLUDED.guest_count,
           check_in = EXCLUDED.check_in, check_out = EXCLUDED.check_out,
           total_minor = EXCLUDED.total_minor, currency = EXCLUDED.currency,
           provider_booking_id = COALESCE(EXCLUDED.provider_booking_id, bookings.provider_booking_id),
           provider_reference = COALESCE(EXCLUDED.provider_reference, bookings.provider_reference),
           provider_status = COALESCE(EXCLUDED.provider_status, bookings.provider_status),
           updated_at = clock_timestamp()
         RETURNING booking_id, status, provider_booking_id, provider_reference, provider_status`,
        [String(bookingId), String(holdId), status, String(guestEmail), Number(guestCount), checkIn, checkOut, Number(totalMinor), String(currency), providerBookingId, providerReference, providerStatus],
      );
      return result.rows[0];
    });
  }

  async recordPayment({ paymentId = randomUUID(), bookingId, providerReference = null, status = 'PENDING', amountMinor, currency = 'EUR', providerEventId = null } = {}) {
    if (!bookingId || !amountMinor) throw new Error('PAYMENT_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      const result = await tx.query(
        `INSERT INTO payment_transactions(payment_id, booking_id, provider, provider_reference, status, amount_minor, currency, provider_event_id)
         VALUES ($1, $2, 'STRIPE', $3, $4, $5, $6, $7)
         ON CONFLICT (provider, provider_event_id) DO UPDATE SET status = EXCLUDED.status, updated_at = clock_timestamp()
         RETURNING payment_id, booking_id, status`,
        [String(paymentId), String(bookingId), providerReference, status, Number(amountMinor), String(currency), providerEventId],
      );
      return result.rows[0];
    });
  }

  async enqueueBeds24Create({ outboxId = randomUUID(), bookingId, payload } = {}) {
    if (!bookingId || !payload) throw new Error('PROVIDER_OUTBOX_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      const result = await tx.query(
        `INSERT INTO application_outbox(outbox_id, topic, aggregate_id, payload)
         VALUES ($1, 'beds24.booking.create', $2, $3::jsonb)
         ON CONFLICT (outbox_id) DO NOTHING
         RETURNING outbox_id, state, payload`,
        [String(outboxId), String(bookingId), JSON.stringify(payload)],
      );
      return result.rows[0] ?? { outbox_id: String(outboxId), state: 'DUPLICATE' };
    });
  }

  async updateOutbox(outboxId, { state, payload = undefined, lastError = undefined } = {}) {
    const result = await this.database.query(
      `UPDATE application_outbox
          SET state = COALESCE($2, state),
              payload = COALESCE($3::jsonb, payload),
              last_error = $4,
              attempts = attempts + 1,
              updated_at = clock_timestamp()
        WHERE outbox_id = $1
        RETURNING outbox_id, state, attempts, last_error`,
      [String(outboxId), state ?? null, payload === undefined ? null : JSON.stringify(payload), lastError ?? null],
    );
    return result.rows[0] ?? null;
  }
}

export async function runPostgresBeds24OutboxOnce({ database, providerWrite, limit = 20 } = {}) {
  if (!database || !providerWrite) return { processed: 0, failed: 0 };
  const result = await database.query(
    `SELECT outbox_id, aggregate_id, payload FROM application_outbox
     WHERE topic = 'beds24.booking.create' AND state = 'READY'
     ORDER BY created_at LIMIT $1`,
    [Number(limit)],
  );
  let processed = 0; let failed = 0;
  for (const row of result.rows) {
    const payload = row.payload ?? {};
    try {
      await providerWrite.createBooking({
        arrival: payload.arrival,
        departure: payload.departure,
        numAdults: Number(payload.guestCount),
        firstName: payload.firstName || 'Chez',
        lastName: payload.lastName || 'Nours',
        email: payload.guestEmail || 'staging@example.com',
        country: payload.country || 'FR',
        mobile: payload.mobile || undefined,
        commandId: payload.providerReference,
      });
      const observed = await providerWrite.findBookingByReference(payload.providerReference);
      if (observed?.state !== 'found') throw new Error('BEDS24_CREATE_READBACK_FAILED');
      await database.query(`UPDATE application_outbox SET state = 'DONE', payload = payload || $2::jsonb, attempts = attempts + 1, updated_at = clock_timestamp() WHERE outbox_id = $1`, [row.outbox_id, JSON.stringify({ providerBookingId: String(observed.bookingId) })]);
      await database.query(`UPDATE bookings SET status = 'CONFIRMED', provider_booking_id = $2, provider_status = 'found', updated_at = clock_timestamp() WHERE booking_id = $1`, [row.aggregate_id, String(observed.bookingId)]);
      processed += 1;
    } catch (error) {
      await database.query(`UPDATE application_outbox SET state = 'MANUAL_REVIEW', last_error = $2, attempts = attempts + 1, updated_at = clock_timestamp() WHERE outbox_id = $1`, [row.outbox_id, String(error?.message ?? error)]);
      await database.query(`UPDATE bookings SET status = 'MANUAL_REVIEW', provider_status = 'MANUAL_REVIEW', updated_at = clock_timestamp() WHERE booking_id = $1`, [row.aggregate_id]);
      failed += 1;
    }
  }
  return { processed, failed };
}
