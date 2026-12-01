import { randomUUID } from 'node:crypto';
import { transaction } from './database.mjs';
import { normalizeEmail, sha256 } from './security.mjs';
import { DurableWorkQueue } from './durable-work-queue.mjs';

const PROPERTY_ID = 'chez-nours-demo';
const ENVIRONMENT = 'SYNTHETIC_REVIEW_FIXTURE';
const FLOW_TTL_MS = 24 * 60 * 60 * 1000;
const QUOTE_TTL_MS = 10 * 60 * 1000;
const HOLD_TTL_MS = 30 * 60 * 1000;
const PRICING_VERSION = 'm1-illustrative-pricing-v1';
const TERMS_VERSION = 'm1-synthetic-terms-v1';
const TERMS_SOURCE = 'Synthetic placeholder only; not approved terms.';
const HOUSE_RULES_VERSION = 'm1-synthetic-house-rules-v1';
const HOUSE_RULES_SOURCE = 'Synthetic placeholder only; not approved house rules.';

export class BookingDemoError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.name = 'BookingDemoError';
    this.code = code;
    this.status = status;
  }
}

function isoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

function nightsBetween(checkIn, checkOut, { synthetic = true } = {}) {
  const first = Date.parse(`${checkIn}T12:00:00Z`);
  const last = Date.parse(`${checkOut}T12:00:00Z`);
  const nights = (last - first) / 86_400_000;
  if (!Number.isInteger(nights) || nights < 1 || nights > 31) throw new BookingDemoError('INVALID_DATE_RANGE', 400);
  const nightsList = [];
  for (let index = 0; index < nights; index += 1) {
    const date = new Date(first + index * 86_400_000).toISOString().slice(0, 10);
    if (synthetic && Number(date.slice(-2)) % 5 === 0) throw new BookingDemoError('DEMO_STAY_UNAVAILABLE', 409);
    nightsList.push(date);
  }
  return nightsList;
}

function allNightDates(checkIn, checkOut) {
  const first = Date.parse(`${checkIn}T12:00:00Z`);
  const last = Date.parse(`${checkOut}T12:00:00Z`);
  const result = [];
  for (let instant = first; instant < last; instant += 86_400_000) result.push(new Date(instant).toISOString().slice(0, 10));
  return result;
}

function canonicalJson(value) {
  return JSON.stringify(value);
}

function timestamp(value) {
  return new Date(Number(value)).toISOString();
}

function overlaps(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

function reservationRows(db) {
  return db.prepare('SELECT id, itinerary_json FROM reservations ORDER BY id').all().map((row) => ({
    id: row.id,
    itinerary: JSON.parse(row.itinerary_json),
  }));
}

function flowView(row) {
  return {
    environment: ENVIRONMENT,
    flowId: row.flow_id,
    createdAt: timestamp(row.created_at),
    expiresAt: timestamp(row.expires_at),
  };
}

function quoteView(row) {
  return {
    environment: ENVIRONMENT,
    quoteId: row.quote_id,
    flowId: row.flow_id,
    stay: { checkIn: row.check_in, checkOut: row.check_out },
    guestCount: Number(row.guest_count),
    currency: row.currency,
    lineItems: JSON.parse(row.line_items_json),
    totalMinor: Number(row.total_minor),
    pricingVersion: row.pricing_version,
    terms: { version: row.terms_version, sha256: row.terms_sha256, approved: false },
    houseRules: { version: row.house_rules_version, sha256: row.house_rules_sha256, approved: false },
    createdAt: timestamp(row.created_at),
    expiresAt: timestamp(row.expires_at),
    validForPayment: false,
    bookingCreated: false,
    paymentCreated: false,
  };
}

function holdView(db, row, { duplicateEvent = false, processingResult = undefined } = {}) {
  const quote = db.prepare('SELECT * FROM booking_demo_quotes WHERE quote_id = ? AND flow_id = ?').get(row.quote_id, row.flow_id);
  const stripeExtension = db.prepare(
    'SELECT claims_until FROM m1_stripe_test_hold_extensions WHERE hold_id = ?',
  ).get(row.hold_id);
  return {
    environment: ENVIRONMENT,
    holdId: row.hold_id,
    flowId: row.flow_id,
    quote: quoteView(quote),
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: timestamp(row.created_at),
    expiresAt: timestamp(Math.max(Number(row.expires_at), Number(stripeExtension?.claims_until ?? 0))),
    bookingCreated: false,
    paymentCreated: false,
    ...(duplicateEvent ? { duplicateEvent: true } : {}),
    ...(processingResult ? { eventProcessingResult: processingResult } : {}),
  };
}

export class BookingDemoService {
  constructor({ db, now = () => Date.now(), maxGuests = 6, allowRealEmail = false }) {
    if (!db || typeof db.prepare !== 'function') throw new TypeError('db is required');
    if (!Number.isSafeInteger(maxGuests) || maxGuests < 1 || maxGuests > 99) throw new TypeError('maxGuests must be an integer from 1 to 99');
    this.db = db;
    this.now = now;
    this.maxGuests = maxGuests;
    this.allowRealEmail = allowRealEmail === true;
    this.workQueue = new DurableWorkQueue({ db, now });
  }

  createFlow({ bookerEmail = null, bookerFirstName = null, bookerLastName = null, bookerPhone = null, bookerNationality = null, travellerNames = [] } = {}) {
    const normalizedEmail = bookerEmail === null ? null : normalizeEmail(bookerEmail);
    if (bookerEmail !== null && (!normalizedEmail || (!this.allowRealEmail && !normalizedEmail.endsWith('@example.com')))) {
      throw new BookingDemoError('SYNTHETIC_EMAIL_REQUIRED', 400);
    }
    if (normalizedEmail) {
      const existingCustomer = this.db.prepare('SELECT role, status FROM customers WHERE normalized_email = ?').get(normalizedEmail);
      if (existingCustomer && (existingCustomer.role !== 'customer' || existingCustomer.status !== 'ACTIVE')) {
        throw new BookingDemoError('SYNTHETIC_EMAIL_UNAVAILABLE', 409);
      }
    }
    const now = this.now();
    const flowId = randomUUID();
    const row = { flow_id: flowId, created_at: now, expires_at: now + FLOW_TTL_MS, booker_email: normalizedEmail };
    this.db.prepare(`INSERT INTO booking_demo_flows(flow_id, created_at, expires_at, booker_email, booker_first_name, booker_last_name, booker_phone, booker_nationality, traveller_names_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(row.flow_id, row.created_at, row.expires_at, row.booker_email, bookerFirstName, bookerLastName, bookerPhone, bookerNationality, JSON.stringify(Array.isArray(travellerNames) ? travellerNames : []));
    return flowView(row);
  }

  assertFlow(flowId) {
    if (typeof flowId !== 'string' || !/^[0-9a-f-]{36}$/i.test(flowId)) throw new BookingDemoError('DEMO_FLOW_NOT_FOUND', 404);
    const flow = this.db.prepare('SELECT * FROM booking_demo_flows WHERE flow_id = ?').get(flowId);
    if (!flow) throw new BookingDemoError('DEMO_FLOW_NOT_FOUND', 404);
    if (Number(flow.expires_at) <= this.now()) throw new BookingDemoError('DEMO_FLOW_EXPIRED', 410);
    return flow;
  }

  createQuote(flowId, { checkIn, checkOut, guestCount, pricing = null }) {
    const flow = this.assertFlow(flowId);
    if (!isoDate(checkIn) || !isoDate(checkOut) || checkIn >= checkOut) throw new BookingDemoError('INVALID_DATE_RANGE', 400);
    const nights = nightsBetween(checkIn, checkOut, { synthetic: !pricing });
    if (!Number.isSafeInteger(guestCount) || guestCount < 1 || guestCount > 99) throw new BookingDemoError('INVALID_GUEST_COUNT', 400);
    if (guestCount > this.maxGuests) throw new BookingDemoError('GUEST_COUNT_EXCEEDS_CAPACITY', 422);
    const now = this.now();
    if (Number(flow.expires_at) <= now) throw new BookingDemoError('DEMO_FLOW_EXPIRED', 410);
    const defaultLineItems = [
      { code: 'ACCOMMODATION_SAMPLE', label: 'Illustrative accommodation amount', amountMinor: 68_000, currency: 'EUR' },
      { code: 'FEES_SAMPLE', label: 'Illustrative mandatory-fees amount', amountMinor: 6_000, currency: 'EUR' },
    ];
    const lineItems = Array.isArray(pricing?.lineItems) && pricing.lineItems.length > 0
      ? pricing.lineItems.map((item) => ({ code: String(item.code ?? 'PROVIDER_RATE'), label: String(item.label ?? 'Accommodation'), amountMinor: Number(item.amountMinor), currency: String(item.currency ?? 'EUR') }))
      : defaultLineItems;
    if (lineItems.some((item) => !Number.isSafeInteger(item.amountMinor) || item.amountMinor < 0 || item.currency !== 'EUR')
      || (pricing?.totalMinor != null && Number(pricing.totalMinor) !== lineItems.reduce((sum, item) => sum + item.amountMinor, 0))) {
      throw new BookingDemoError('INVALID_PROVIDER_PRICING', 409);
    }
    const quoteId = randomUUID();
    this.db.prepare(
      `INSERT INTO booking_demo_quotes
       (quote_id, flow_id, check_in, check_out, guest_count, currency, line_items_json, total_minor,
        pricing_version, terms_version, terms_sha256, house_rules_version, house_rules_sha256, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'EUR', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      quoteId, flowId, checkIn, checkOut, guestCount, canonicalJson(lineItems),
      lineItems.reduce((sum, line) => sum + line.amountMinor, 0), pricing ? 'beds24-staging-v1' : PRICING_VERSION,
      TERMS_VERSION, sha256(TERMS_SOURCE), HOUSE_RULES_VERSION, sha256(HOUSE_RULES_SOURCE), now, now + QUOTE_TTL_MS,
    );
    return quoteView(this.db.prepare('SELECT * FROM booking_demo_quotes WHERE quote_id = ?').get(quoteId));
  }

  reapExpired(now = this.now()) {
    const expired = this.db.prepare(
      `SELECT h.hold_id FROM booking_demo_holds h
       LEFT JOIN m1_stripe_test_hold_extensions e ON e.hold_id = h.hold_id
       LEFT JOIN m1_stripe_test_attempts a ON a.attempt_id = e.attempt_id
       WHERE h.status = 'ACTIVE' AND h.expires_at <= ?
         AND (a.attempt_id IS NULL OR a.status NOT IN ('CREATING', 'OPEN', 'VERIFYING', 'MANUAL_REVIEW'))`,
    ).all(now);
    for (const { hold_id: holdId } of expired) {
      this.db.prepare("UPDATE booking_demo_holds SET status = 'EXPIRED', payment_status = 'EXPIRED' WHERE hold_id = ? AND status = 'ACTIVE'").run(holdId);
      this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(holdId);
    }
    return expired.length;
  }

  quoteFingerprint(quote) {
    return sha256(canonicalJson({
      checkIn: quote.check_in,
      checkOut: quote.check_out,
      guestCount: Number(quote.guest_count),
      quoteId: quote.quote_id,
      currency: quote.currency,
      lineItems: JSON.parse(quote.line_items_json),
      totalMinor: Number(quote.total_minor),
      pricingVersion: quote.pricing_version,
      termsVersion: quote.terms_version,
      termsSha256: quote.terms_sha256,
      houseRulesVersion: quote.house_rules_version,
      houseRulesSha256: quote.house_rules_sha256,
    }));
  }

  createHold(flowId, quoteId, idempotencyKey) {
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8 || idempotencyKey.length > 200) {
      throw new BookingDemoError('IDEMPOTENCY_KEY_REQUIRED', 400);
    }
    return transaction(this.db, () => {
      const flow = this.assertFlow(flowId);
      const now = this.now();
      this.reapExpired(now);
      const quote = this.db.prepare('SELECT * FROM booking_demo_quotes WHERE quote_id = ? AND flow_id = ?').get(quoteId, flowId);
      if (!quote) throw new BookingDemoError('DEMO_QUOTE_NOT_FOUND', 404);
      const prior = this.db.prepare(
        `SELECT * FROM booking_demo_holds
         WHERE operation = 'create-hold' AND flow_id = ? AND idempotency_key = ?`,
      ).get(flowId, idempotencyKey);
      const fingerprint = this.quoteFingerprint(quote);
      if (prior) {
        if (prior.request_fingerprint !== fingerprint || prior.quote_id !== quoteId) throw new BookingDemoError('IDEMPOTENCY_CONFLICT', 409);
        return holdView(this.db, prior);
      }
      if (Number(flow.expires_at) <= now) throw new BookingDemoError('DEMO_FLOW_EXPIRED', 410);
      if (Number(quote.expires_at) <= now) throw new BookingDemoError('DEMO_QUOTE_EXPIRED', 410);
      if (Number(quote.guest_count) > this.maxGuests) throw new BookingDemoError('GUEST_COUNT_EXCEEDS_CAPACITY', 422);
      if (reservationRows(this.db).some(({ itinerary }) => overlaps(quote.check_in, quote.check_out, itinerary.checkIn, itinerary.checkOut))) {
        throw new BookingDemoError('DEMO_STAY_UNAVAILABLE', 409);
      }
      const nightDates = nightsBetween(quote.check_in, quote.check_out, { synthetic: quote.pricing_version === PRICING_VERSION });
      const holdId = randomUUID();
      const expiresAt = now + HOLD_TTL_MS;
      this.db.prepare(
        `INSERT INTO booking_demo_holds
         (hold_id, flow_id, quote_id, operation, idempotency_key, request_fingerprint, created_at, expires_at, status, payment_status)
         VALUES (?, ?, ?, 'create-hold', ?, ?, ?, ?, 'ACTIVE', 'PENDING')`,
      ).run(holdId, flowId, quoteId, idempotencyKey, fingerprint, now, expiresAt);
      for (const nightDate of nightDates) {
        try {
          this.db.prepare(
            'INSERT INTO booking_demo_night_claims(property_id, night_date, hold_id) VALUES (?, ?, ?)',
          ).run(PROPERTY_ID, nightDate, holdId);
        } catch (error) {
          if (error.code === 'ERR_SQLITE_ERROR' && /UNIQUE constraint failed/.test(error.message)) {
            throw new BookingDemoError('DEMO_STAY_UNAVAILABLE', 409);
          }
          throw error;
        }
      }
      const hold = this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ?').get(holdId);
      return holdView(this.db, hold);
    });
  }

  getHold(flowId, holdId) {
    return transaction(this.db, () => {
      this.assertFlow(flowId);
      this.reapExpired();
      const row = this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ? AND flow_id = ?').get(holdId, flowId);
      if (!row) throw new BookingDemoError('DEMO_HOLD_NOT_FOUND', 404);
      return holdView(this.db, row);
    });
  }

  appendSimulatedPaymentEvent(flowId, holdId, { eventId, outcome }) {
    if (typeof eventId !== 'string' || eventId.length < 8 || eventId.length > 200) throw new BookingDemoError('EVENT_ID_REQUIRED', 400);
    if (!['SUCCEEDED', 'FAILED'].includes(outcome)) throw new BookingDemoError('INVALID_SIMULATED_OUTCOME', 400);
    return transaction(this.db, () => {
      this.assertFlow(flowId);
      this.reapExpired();
      const hold = this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ? AND flow_id = ?').get(holdId, flowId);
      if (!hold) throw new BookingDemoError('DEMO_HOLD_NOT_FOUND', 404);
      const fingerprint = sha256(canonicalJson({ holdId, outcome }));
      const prior = this.db.prepare('SELECT * FROM booking_demo_payment_events WHERE flow_id = ? AND event_id = ?').get(flowId, eventId);
      if (prior) {
        if (prior.hold_id !== holdId || prior.request_fingerprint !== fingerprint) throw new BookingDemoError('EVENT_ID_CONFLICT', 409);
        return holdView(this.db, hold, { duplicateEvent: true, processingResult: prior.processing_result });
      }
      const now = this.now();
      const active = hold.status === 'ACTIVE' && Number(hold.expires_at) > now;
      const processingResult = active ? 'APPLIED' : 'REJECTED_CLOSED';
      const correlationId = randomUUID();
      this.db.prepare(
        `INSERT INTO booking_demo_payment_events
         (event_row_id, flow_id, hold_id, event_id, outcome, request_fingerprint, processing_result, correlation_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(randomUUID(), flowId, holdId, eventId, outcome, fingerprint, processingResult, correlationId, now);
      this.workQueue.enqueuePaymentReconciliationInTransaction({ flowId, holdId, eventId, outcome, correlationId, now });
      if (active) {
        const status = outcome === 'SUCCEEDED' ? 'SIMULATED_SUCCEEDED' : 'SIMULATED_FAILED';
        this.db.prepare('UPDATE booking_demo_holds SET status = ?, payment_status = ? WHERE hold_id = ? AND status = \'ACTIVE\'')
          .run(status, status, holdId);
        this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(holdId);
      }
      const updated = this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ?').get(holdId);
      return holdView(this.db, updated, { processingResult });
    });
  }

  unavailableNights(from, to) {
    return transaction(this.db, () => {
      this.reapExpired();
      const unavailable = new Map();
      for (const { itinerary } of reservationRows(this.db)) {
        for (const date of allNightDates(itinerary.checkIn, itinerary.checkOut)) {
          if (date >= from && date < to) unavailable.set(date, 'SYNTHETIC_CONFIRMED_RESERVATION');
        }
      }
      const claims = this.db.prepare(
        "SELECT night_date FROM booking_demo_night_claims WHERE night_date >= ? AND night_date < ?",
      ).all(from, to);
      for (const { night_date: date } of claims) unavailable.set(date, 'SYNTHETIC_ACTIVE_HOLD');
      return Object.fromEntries(unavailable);
    });
  }

  ownerOperationsSnapshot() {
    return transaction(this.db, () => {
      this.reapExpired();
      const reservations = reservationRows(this.db).map(({ id, itinerary }) => ({
        id,
        status: 'CONFIRMED',
        checkIn: itinerary.checkIn,
        checkOut: itinerary.checkOut,
        guestCount: null,
      }));
      const holds = this.db.prepare(
        `SELECT h.hold_id, h.status, h.expires_at, q.check_in, q.check_out, q.guest_count
         FROM booking_demo_holds h JOIN booking_demo_quotes q
           ON q.quote_id = h.quote_id AND q.flow_id = h.flow_id
         ORDER BY h.created_at DESC`,
      ).all().map((row) => ({
        id: row.hold_id,
        status: row.status,
        checkIn: row.check_in,
        checkOut: row.check_out,
        guestCount: Number(row.guest_count),
        expiresAt: timestamp(row.expires_at),
      }));
      return { reservations, holds, workItems: this.workQueue.ownerProjection() };
    });
  }
}
