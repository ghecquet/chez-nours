import { randomUUID } from 'node:crypto';
import { lockBookingInventory } from './postgres-booking-lock.mjs';

export class PostgresBookingFlowRepository {
  constructor({ database } = {}) {
    if (!database || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
  }

  async createFlow({ flowId = randomUUID(), guestEmail = null, guestFirstName = null, guestLastName = null, guestPhone = null, guestNationality = null, travellerNames = [], expiresAt } = {}) {
    if (!expiresAt) throw new Error('FLOW_EXPIRY_REQUIRED');
    return this.database.transaction(async (tx) => {
      if (guestEmail) {
        await tx.query(
          `INSERT INTO customers(id, normalized_email, role) VALUES ($1, $2, 'customer')
           ON CONFLICT (normalized_email) DO UPDATE SET status = 'ACTIVE'`,
          [randomUUID(), String(guestEmail).trim().toLowerCase()],
        );
      }
      const result = await tx.query(
        `INSERT INTO booking_flows(flow_id, guest_email, guest_first_name, guest_last_name, guest_phone, guest_nationality, traveller_names, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8) RETURNING flow_id, created_at, expires_at`,
        [String(flowId), guestEmail, guestFirstName, guestLastName, guestPhone, guestNationality, JSON.stringify(travellerNames), expiresAt],
      );
      return result.rows[0];
    });
  }

  async createQuote({ quoteId = randomUUID(), flowId, checkIn, checkOut, guestCount, currency = 'EUR', lineItems, totalMinor, pricingVersion, termsSha256, houseRulesSha256, expiresAt } = {}) {
    if (!flowId || !checkIn || !checkOut || !expiresAt) throw new Error('QUOTE_FIELDS_REQUIRED');
    const result = await this.database.query(
      `INSERT INTO booking_quotes(quote_id, flow_id, check_in, check_out, guest_count, currency, line_items, total_minor, pricing_version, terms_sha256, house_rules_sha256, expires_at)
       VALUES ($1, $2, $3::date, $4::date, $5, $6, $7::jsonb, $8, $9, $10, $11, $12)
       RETURNING quote_id, flow_id, check_in, check_out, guest_count, total_minor, currency`,
      [String(quoteId), String(flowId), checkIn, checkOut, Number(guestCount), currency, JSON.stringify(lineItems ?? []), Number(totalMinor), pricingVersion, termsSha256, houseRulesSha256, expiresAt],
    );
    return result.rows[0];
  }

  async createHold({ holdId = randomUUID(), flowId, quoteId, idempotencyKey, expiresAt } = {}) {
    if (!flowId || !quoteId || !idempotencyKey || !expiresAt) throw new Error('HOLD_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      await lockBookingInventory(tx);
      const prior = await tx.query('SELECT hold_id, flow_id, quote_id, status, expires_at FROM booking_holds WHERE idempotency_key = $1', [String(idempotencyKey)]);
      if (prior.rowCount) {
        const row = prior.rows[0];
        if (row.flow_id !== String(flowId) || row.quote_id !== String(quoteId)) throw new Error('IDEMPOTENCY_CONFLICT');
        return row;
      }
      const quote = await tx.query(
        'SELECT check_in::text, check_out::text FROM booking_quotes WHERE quote_id = $1 AND flow_id = $2',
        [String(quoteId), String(flowId)],
      );
      if (!quote.rowCount) throw new Error('QUOTE_NOT_FOUND');
      const { check_in: checkIn, check_out: checkOut } = quote.rows[0];
      const overlap = await tx.query(
        `SELECT 1 FROM booking_holds h JOIN booking_quotes q ON q.quote_id = h.quote_id
           WHERE q.check_in < $2::date AND q.check_out > $1::date
             AND (h.status = 'SUCCEEDED' OR (h.status = 'ACTIVE' AND h.expires_at > clock_timestamp()))
         UNION ALL
         SELECT 1 FROM bookings
           WHERE check_in < $2::date AND check_out > $1::date
             AND status IN ('PENDING', 'CONFIRMED', 'MANUAL_REVIEW')
         LIMIT 1`,
        [checkIn, checkOut],
      );
      if (overlap.rowCount) throw new Error('DEMO_STAY_UNAVAILABLE');
      const result = await tx.query(
        `INSERT INTO booking_holds(hold_id, flow_id, quote_id, status, idempotency_key, expires_at)
         VALUES ($1, $2, $3, 'ACTIVE', $4, $5)
         RETURNING hold_id, flow_id, quote_id, status, expires_at`,
        [String(holdId), String(flowId), String(quoteId), String(idempotencyKey), expiresAt],
      );
      await tx.query(
        `INSERT INTO holds(id, status, expires_at) VALUES ($1, 'ACTIVE', $2)
         ON CONFLICT (id) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
        [String(holdId), expiresAt],
      );
      return result.rows[0];
    });
  }

  async getHold(flowId, holdId) {
    const result = await this.database.query(
      `SELECT h.hold_id, h.flow_id, h.quote_id, h.status, h.expires_at,
              q.check_in, q.check_out, q.guest_count, q.currency, q.line_items,
              q.total_minor, q.pricing_version, q.terms_sha256, q.house_rules_sha256
       FROM booking_holds h JOIN booking_quotes q ON q.quote_id = h.quote_id AND q.flow_id = h.flow_id
       WHERE h.flow_id = $1 AND h.hold_id = $2`,
      [String(flowId), String(holdId)],
    );
    return result.rows[0] ?? null;
  }

  async getFlow(flowId) {
    const result = await this.database.query(
      `SELECT flow_id, guest_email, guest_first_name, guest_last_name, guest_phone,
              guest_nationality, traveller_names, created_at, expires_at
       FROM booking_flows WHERE flow_id = $1`,
      [String(flowId)],
    );
    return result.rows[0] ?? null;
  }

  async recordPaymentEvent({ flowId, holdId, eventId, outcome }) {
    const status = outcome === 'SUCCEEDED' ? 'SUCCEEDED' : 'FAILED';
    const result = await this.database.query(
      `UPDATE booking_holds SET status = $1 WHERE flow_id = $2 AND hold_id = $3 AND status = 'ACTIVE'
       RETURNING hold_id, status, expires_at`,
      [status, String(flowId), String(holdId)],
    );
    if (!result.rowCount) return { status: 'REJECTED_CLOSED', eventId: String(eventId) };
    return { status: result.rows[0].status, eventId: String(eventId), expiresAt: result.rows[0].expires_at };
  }

  async createStripeAttempt({ attemptId = randomUUID(), flowId, holdId, quoteId } = {}) {
    const result = await this.database.query(
      `INSERT INTO stripe_attempts(attempt_id, flow_id, hold_id, quote_id, status)
       VALUES ($1, $2, $3, $4, 'CREATING') RETURNING attempt_id, status`,
      [String(attemptId), String(flowId), String(holdId), String(quoteId)],
    );
    return result.rows[0];
  }

  async getAttempt(attemptId) {
    const result = await this.database.query(
      `SELECT attempt_id, flow_id, hold_id, quote_id, status, checkout_session_id,
              payment_intent_id, provider_event_id, created_at, updated_at
       FROM stripe_attempts WHERE attempt_id = $1`,
      [String(attemptId)],
    );
    return result.rows[0] ?? null;
  }

  async updateAttempt(attemptId, { status, checkoutSessionId = undefined, paymentIntentId = undefined, providerEventId = undefined } = {}) {
    const result = await this.database.query(
      `UPDATE stripe_attempts SET status = COALESCE($2, status),
              checkout_session_id = COALESCE($3, checkout_session_id),
              payment_intent_id = COALESCE($4, payment_intent_id),
              provider_event_id = COALESCE($5, provider_event_id),
              updated_at = clock_timestamp()
       WHERE attempt_id = $1 RETURNING *`,
      [String(attemptId), status ?? null, checkoutSessionId ?? null, paymentIntentId ?? null, providerEventId ?? null],
    );
    return result.rows[0] ?? null;
  }

  async recordWebhook({ eventId, eventType, attemptId = null, payload, processingState = 'RECEIVED' } = {}) {
    const result = await this.database.query(
      `INSERT INTO stripe_webhook_events(event_id, event_type, attempt_id, processing_state, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING event_id, processing_state`,
      [String(eventId), String(eventType), attemptId, processingState, JSON.stringify(payload ?? {})],
    );
    return result.rows[0] ?? { event_id: String(eventId), processing_state: 'DUPLICATE' };
  }

  async updateWebhook(eventId, processingState) {
    const result = await this.database.query(
      `UPDATE stripe_webhook_events SET processing_state = $2, processed_at = clock_timestamp()
       WHERE event_id = $1 RETURNING event_id, processing_state`,
      [String(eventId), String(processingState)],
    );
    return result.rows[0] ?? null;
  }
}
