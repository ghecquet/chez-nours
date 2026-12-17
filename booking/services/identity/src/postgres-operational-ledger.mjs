import { randomUUID } from 'node:crypto';
import { lockBookingInventory } from './postgres-booking-lock.mjs';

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
         ON CONFLICT (booking_id) DO UPDATE SET
           status = CASE WHEN EXCLUDED.status = 'PENDING' THEN bookings.status ELSE EXCLUDED.status END,
           guest_email = EXCLUDED.guest_email, guest_count = EXCLUDED.guest_count,
           check_in = EXCLUDED.check_in, check_out = EXCLUDED.check_out,
           total_minor = EXCLUDED.total_minor, currency = EXCLUDED.currency,
           provider_booking_id = COALESCE(EXCLUDED.provider_booking_id, bookings.provider_booking_id),
           provider_reference = COALESCE(EXCLUDED.provider_reference, bookings.provider_reference),
           provider_status = CASE WHEN EXCLUDED.status = 'PENDING' THEN COALESCE(bookings.provider_status, EXCLUDED.provider_status)
                                  ELSE COALESCE(EXCLUDED.provider_status, bookings.provider_status) END,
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
      await lockBookingInventory(tx);
      const prior = await findBookingCreate(tx, bookingId);
      if (prior) return prior;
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

async function findBookingCreate(tx, bookingId) {
  const result = await tx.query(
    `SELECT outbox_id, state, payload, last_error AS reason FROM application_outbox
     WHERE topic = 'beds24.booking.create' AND aggregate_id = $1
     ORDER BY CASE state WHEN 'DONE' THEN 0 WHEN 'PROCESSING' THEN 1 WHEN 'MANUAL_REVIEW' THEN 2
                         WHEN 'FAILED' THEN 3 ELSE 4 END, created_at, outbox_id
     LIMIT 1`,
    [String(bookingId)],
  );
  return result.rows[0] ?? null;
}

async function finishBookingCreate(tx, { outboxId, bookingId, providerBookingId = null, reason = null }) {
  await tx.query(
    `UPDATE application_outbox
        SET state = $2, payload = payload || $3::jsonb, last_error = $4, updated_at = clock_timestamp()
      WHERE outbox_id = $1`,
    [outboxId, reason ? 'MANUAL_REVIEW' : 'DONE', JSON.stringify(reason ? {} : { providerBookingId }), reason],
  );
  await tx.query(
    `UPDATE bookings
        SET status = $2, provider_booking_id = COALESCE($3, provider_booking_id),
            provider_status = $4, updated_at = clock_timestamp()
      WHERE booking_id = $1 AND status = 'PENDING'`,
    [bookingId, reason ? 'MANUAL_REVIEW' : 'CONFIRMED', providerBookingId, reason ? 'MANUAL_REVIEW' : 'found'],
  );
}

export async function runPostgresBeds24Create({ database, providerWrite, bookingId } = {}) {
  const claim = await database.transaction(async (tx) => {
    await lockBookingInventory(tx);
    const row = await findBookingCreate(tx, bookingId);
    if (!row || row.state !== 'READY') return row ?? { state: 'MISSING' };

    await tx.query(
      `UPDATE application_outbox SET state = 'PROCESSING', attempts = attempts + 1, updated_at = clock_timestamp()
        WHERE outbox_id = $1`,
      [row.outbox_id],
    );
    const booking = await tx.query(
      `SELECT hold_id, status, provider_booking_id, check_in::text, check_out::text FROM bookings WHERE booking_id = $1`,
      [bookingId],
    );
    const stay = booking.rows[0];
    if (stay?.status === 'CONFIRMED' && stay.provider_booking_id) {
      await finishBookingCreate(tx, { outboxId: row.outbox_id, bookingId, providerBookingId: stay.provider_booking_id });
      return { state: 'DONE', providerBookingId: stay.provider_booking_id };
    }
    if (!stay || stay.status !== 'PENDING' || !row.payload?.providerReference
        || row.payload.arrival !== stay.check_in || row.payload.departure !== stay.check_out) {
      await finishBookingCreate(tx, { outboxId: row.outbox_id, bookingId, reason: 'PROVIDER_COMMAND_MISMATCH' });
      return { state: 'MANUAL_REVIEW', reason: 'PROVIDER_COMMAND_MISMATCH' };
    }

    const overlap = await tx.query(
      `SELECT 1 FROM booking_holds h JOIN booking_quotes q ON q.quote_id = h.quote_id
           WHERE h.hold_id <> $3 AND q.check_in < $2::date AND q.check_out > $1::date
             AND (h.status = 'SUCCEEDED' OR (h.status = 'ACTIVE' AND h.expires_at > clock_timestamp()))
         UNION ALL
         SELECT 1 FROM bookings
           WHERE booking_id <> $4 AND check_in < $2::date AND check_out > $1::date
             AND (status IN ('CONFIRMED', 'MANUAL_REVIEW') OR (status = 'PENDING' AND provider_status = 'PROCESSING'))
         LIMIT 1`,
      [stay.check_in, stay.check_out, stay.hold_id, bookingId],
    );
    if (overlap.rowCount || !providerWrite) {
      const reason = overlap.rowCount ? 'DEMO_STAY_UNAVAILABLE' : 'BEDS24_WRITE_NOT_CONFIGURED';
      await finishBookingCreate(tx, { outboxId: row.outbox_id, bookingId, reason });
      return { state: 'MANUAL_REVIEW', reason };
    }
    // Persist the claim before calling the provider. A crashed writer can leave
    // an uncertain booking, so PROCESSING must never be treated as retryable.
    await tx.query("UPDATE bookings SET provider_status = 'PROCESSING', updated_at = clock_timestamp() WHERE booking_id = $1", [bookingId]);
    return { ...row, state: 'CLAIMED' };
  });
  if (claim.state !== 'CLAIMED') return claim;

  const payload = claim.payload;
  let observed;
  let reason = null;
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
  } catch {
    // A provider can commit a create whose response never reaches us.
    reason = 'BEDS24_CREATE_UNCONFIRMED';
  }
  try {
    observed = await providerWrite.findBookingByReference(payload.providerReference);
  } catch {
    reason ??= 'BEDS24_CREATE_READBACK_FAILED';
  }
  if (observed?.state === 'found' && observed.bookingId && observed.status !== 'cancelled'
      && observed.arrival === payload.arrival && observed.departure === payload.departure) {
    reason = null;
  } else {
    reason ??= 'BEDS24_CREATE_READBACK_FAILED';
  }
  const providerBookingId = reason ? null : String(observed.bookingId);
  await database.transaction((tx) => finishBookingCreate(tx, {
    outboxId: claim.outbox_id, bookingId, providerBookingId, reason,
  }));
  return { state: reason ? 'MANUAL_REVIEW' : 'DONE', reason, providerBookingId };
}

export async function runPostgresBeds24OutboxOnce({ database, providerWrite, limit = 20 } = {}) {
  if (!database || !providerWrite) return { processed: 0, failed: 0 };
  const result = await database.query(
    `SELECT candidate.aggregate_id FROM application_outbox candidate
     WHERE candidate.topic = 'beds24.booking.create' AND candidate.state = 'READY'
       AND NOT EXISTS (
         SELECT 1 FROM application_outbox claimed
          WHERE claimed.topic = candidate.topic AND claimed.aggregate_id = candidate.aggregate_id
            AND claimed.state <> 'READY'
       )
     GROUP BY candidate.aggregate_id ORDER BY min(candidate.created_at) LIMIT $1`,
    [Number(limit)],
  );
  let processed = 0; let failed = 0;
  for (const row of result.rows) {
    const outcome = await runPostgresBeds24Create({ database, providerWrite, bookingId: row.aggregate_id });
    if (outcome.state === 'DONE') processed += 1;
    if (outcome.state === 'MANUAL_REVIEW') failed += 1;
  }
  return { processed, failed };
}
