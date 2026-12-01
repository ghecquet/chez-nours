import { randomUUID } from 'node:crypto';
import { transaction } from './database.mjs';
import { sha256 } from './security.mjs';

const TEST_ENVIRONMENT = 'M1_STRIPE_TEST';
export const STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL = 'camille.chez-nours@example.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TERMINAL_EVENTS = new Set(['APPLIED', 'DUPLICATE_EFFECT', 'UNSUPPORTED', 'MANUAL_REVIEW']);
const STRIPE_MIN_SESSION_MS = 30 * 60 * 1000;
const STRIPE_SESSION_START_MARGIN_MS = 15 * 1000;
const STRIPE_WEBHOOK_GRACE_MS = 60 * 1000;

function isCheckoutExpiryValidationError(error) {
  return error?.type === 'StripeInvalidRequestError'
    && error?.statusCode === 400
    && error?.param === 'expires_at';
}

export class StripeTestBookingError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.name = 'StripeTestBookingError';
    this.code = code;
    this.status = status;
  }
}

function fail(code, status = 409) {
  throw new StripeTestBookingError(code, status);
}

function safeCode(value, fallback = 'STRIPE_EVENT_REQUIRES_REVIEW') {
  return typeof value === 'string' && /^[A-Z0-9_]{1,80}$/.test(value) ? value : fallback;
}

function viewAttempt(row, { includeCheckoutUrl = false } = {}) {
  if (!row) return null;
  return Object.freeze({
    environment: TEST_ENVIRONMENT,
    attemptId: row.attempt_id,
    flowId: row.flow_id,
    holdId: row.hold_id,
    quoteId: row.quote_id,
    status: row.status,
    reservationId: row.reservation_id ?? null,
    reasonCode: row.reason_code ?? null,
    checkoutExpiresAt: row.checkout_expires_at === null ? null : new Date(Number(row.checkout_expires_at)).toISOString(),
    ...(includeCheckoutUrl && row.status === 'OPEN' && row.checkout_url ? { checkoutUrl: row.checkout_url } : {}),
  });
}

function eventObject(event) {
  return event?.data?.object && typeof event.data.object === 'object' ? event.data.object : {};
}

function objectId(value) {
  if (typeof value === 'string') return value;
  return typeof value?.id === 'string' ? value.id : null;
}

function eventRefs(event) {
  const object = eventObject(event);
  return {
    object,
    attemptId: typeof object.metadata?.attempt_id === 'string' ? object.metadata.attempt_id : null,
    sessionId: object.object === 'checkout.session' && typeof object.id === 'string' ? object.id : null,
    paymentIntentId: objectId(object.payment_intent),
    stripeObjectId: typeof object.id === 'string' ? object.id : null,
  };
}

function dateRangeOverlaps(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

function nightDates(checkIn, checkOut) {
  const first = Date.parse(`${checkIn}T12:00:00Z`);
  const last = Date.parse(`${checkOut}T12:00:00Z`);
  const result = [];
  for (let instant = first; instant < last; instant += 86_400_000) result.push(new Date(instant).toISOString().slice(0, 10));
  return result;
}

export class StripeTestBookingService {
  constructor({ db, bookingDemoService, stripeAdapter, syntheticCustomerId, now = () => Date.now(), afterConfirmed = null }) {
    if (!db || typeof db.prepare !== 'function') throw new TypeError('db is required');
    if (!bookingDemoService || typeof bookingDemoService.getHold !== 'function') throw new TypeError('bookingDemoService is required');
    if (!stripeAdapter || typeof stripeAdapter.createCheckoutSession !== 'function'
      || typeof stripeAdapter.retrieveCheckoutSession !== 'function'
      || typeof stripeAdapter.listCheckoutSessionsByAttempt !== 'function'
      || typeof stripeAdapter.verifyWebhook !== 'function'
      || typeof stripeAdapter.validateRetrievedSession !== 'function') throw new TypeError('stripeAdapter is required');
    if (typeof syntheticCustomerId !== 'string' || !syntheticCustomerId) throw new TypeError('syntheticCustomerId is required');
    const customer = db.prepare('SELECT id, normalized_email, role, status FROM customers WHERE id = ?').get(syntheticCustomerId);
    if (!customer || customer.role !== 'customer' || customer.status !== 'ACTIVE'
      || customer.normalized_email !== STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL) {
      throw new TypeError(`synthetic customer ${STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL} must be seeded and active`);
    }
    this.db = db;
    this.bookingDemoService = bookingDemoService;
    this.stripeAdapter = stripeAdapter;
    this.syntheticCustomerId = syntheticCustomerId;
    this.afterConfirmed = afterConfirmed;
    this.now = now;
  }

  attemptById(attemptId) {
    if (typeof attemptId !== 'string' || !UUID.test(attemptId)) fail('STRIPE_ATTEMPT_NOT_FOUND', 404);
    return this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId) ?? null;
  }

  requestFingerprint(hold) {
    const quote = hold.quote;
    return sha256(JSON.stringify({
      flowId: hold.flowId,
      holdId: hold.holdId,
      quoteId: quote.quoteId,
      checkIn: quote.stay.checkIn,
      checkOut: quote.stay.checkOut,
      guestCount: quote.guestCount,
      currency: quote.currency,
      totalMinor: quote.totalMinor,
      lineItems: quote.lineItems,
      terms: quote.terms,
      houseRules: quote.houseRules,
    }));
  }

  async startCheckout(flowId, holdId) {
    const hold = this.bookingDemoService.getHold(flowId, holdId);
    if (hold.environment !== 'SYNTHETIC_REVIEW_FIXTURE' || hold.status !== 'ACTIVE'
      || hold.paymentStatus !== 'PENDING' || Date.parse(hold.expiresAt) <= this.now()) {
      transaction(this.db, () => {
        const prior = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(holdId);
        if (!prior) return;
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'EXPIRED', checkout_url = NULL,
           reason_code = 'STRIPE_HOLD_NOT_ACTIVE', updated_at = ?
           WHERE attempt_id = ? AND status IN ('CREATING', 'OPEN', 'VERIFYING')`,
        ).run(this.now(), prior.attempt_id);
      });
      fail('STRIPE_HOLD_NOT_ACTIVE');
    }
    const fingerprint = this.requestFingerprint(hold);
    const selected = transaction(this.db, () => {
      const existing = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(holdId);
      if (existing) {
        if (existing.flow_id !== flowId || existing.quote_id !== hold.quote.quoteId
          || existing.request_fingerprint !== fingerprint) fail('STRIPE_ATTEMPT_CONFLICT');
        return { attempt: existing, expiredQuote: false, created: false };
      }
      if (Date.parse(hold.quote.expiresAt) <= this.now()) return { attempt: null, expiredQuote: true };
      const attemptId = randomUUID();
      const idempotencyKey = `cn_m1_${randomUUID().replaceAll('-', '')}`;
      const createdAt = this.now();
      const checkoutExpiresAt = Math.ceil((createdAt + STRIPE_MIN_SESSION_MS + STRIPE_SESSION_START_MARGIN_MS) / 1000) * 1000;
      const claimsUntil = checkoutExpiresAt + STRIPE_WEBHOOK_GRACE_MS;
      const row = {
        attempt_id: attemptId,
        flow_id: flowId,
        hold_id: holdId,
        quote_id: hold.quote.quoteId,
        idempotency_key: idempotencyKey,
        request_fingerprint: fingerprint,
        status: 'CREATING',
        checkout_expires_at: checkoutExpiresAt,
        created_at: createdAt,
        updated_at: createdAt,
      };
      this.db.prepare(
        `INSERT INTO m1_stripe_test_attempts
         (attempt_id, flow_id, hold_id, quote_id, idempotency_key, request_fingerprint, status, checkout_expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(row.attempt_id, row.flow_id, row.hold_id, row.quote_id, row.idempotency_key,
        row.request_fingerprint, row.status, row.checkout_expires_at, row.created_at, row.updated_at);
      this.db.prepare(
        `INSERT INTO m1_stripe_test_hold_extensions (hold_id, attempt_id, checkout_expires_at, claims_until, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(row.hold_id, row.attempt_id, row.checkout_expires_at, claimsUntil, createdAt);
      return { attempt: row, expiredQuote: false, created: true };
    });
    if (selected.expiredQuote) {
      transaction(this.db, () => {
        this.db.prepare(
          `UPDATE booking_demo_holds SET status = 'EXPIRED', payment_status = 'EXPIRED'
           WHERE hold_id = ? AND status = 'ACTIVE'`,
        ).run(holdId);
        this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(holdId);
      });
      fail('STRIPE_QUOTE_EXPIRED');
    }
    const attempt = selected.attempt;

    if (attempt.status === 'OPEN' && attempt.checkout_url && Number(attempt.checkout_expires_at) > this.now()) {
      return viewAttempt(attempt, { includeCheckoutUrl: true });
    }
    if (attempt.status !== 'CREATING') return viewAttempt(attempt);
    if (Number(attempt.checkout_expires_at) <= this.now()) {
      fail('STRIPE_ATTEMPT_REQUIRES_RECONCILIATION', 503);
    }
    let providerAttempt = attempt;
    let checkoutHold = this.bookingDemoService.getHold(flowId, holdId);
    const createProviderSession = (idempotentReplay) => this.stripeAdapter.createCheckoutSession({
      hold: checkoutHold,
      quote: checkoutHold.quote,
      attemptId: providerAttempt.attempt_id,
      idempotencyKey: providerAttempt.idempotency_key,
      checkoutExpiresAt: new Date(Number(providerAttempt.checkout_expires_at)).toISOString(),
      idempotentReplay,
    });
    let session;
    try {
      session = await createProviderSession(!selected.created);
    } catch (error) {
      if (!isCheckoutExpiryValidationError(error)) throw error;
      // Stripe API v1 doesn't cache idempotency results when parameter validation fails.
      // After this exact expires_at validation response, it is safe to refresh the
      // request window once with the same key; a prior successful create would replay.
      const now = this.now();
      const refreshedExpiry = Math.ceil((now + STRIPE_MIN_SESSION_MS + STRIPE_SESSION_START_MARGIN_MS) / 1000) * 1000;
      const refreshedClaimsUntil = refreshedExpiry + STRIPE_WEBHOOK_GRACE_MS;
      const refreshed = transaction(this.db, () => {
        const current = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attempt.attempt_id);
        if (!current || current.status !== 'CREATING' || Number(current.checkout_expires_at) !== Number(attempt.checkout_expires_at)
          || Number(current.expiry_rebase_count) !== 0 || now >= Number(current.checkout_expires_at)) return null;
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts
           SET checkout_expires_at = ?, expiry_rebase_count = 1, updated_at = ?
           WHERE attempt_id = ? AND status = 'CREATING' AND expiry_rebase_count = 0`,
        ).run(refreshedExpiry, now, attempt.attempt_id);
        this.db.prepare(
          `UPDATE m1_stripe_test_hold_extensions SET checkout_expires_at = ?, claims_until = ?
           WHERE hold_id = ? AND attempt_id = ?`,
        ).run(refreshedExpiry, refreshedClaimsUntil, holdId, attempt.attempt_id);
        return this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attempt.attempt_id);
      });
      if (!refreshed) throw error;
      providerAttempt = refreshed;
      checkoutHold = this.bookingDemoService.getHold(flowId, holdId);
      session = await createProviderSession(true);
    }
    const updated = transaction(this.db, () => {
      const current = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(providerAttempt.attempt_id);
      if (!current) fail('STRIPE_ATTEMPT_NOT_FOUND', 404);
      if (current.status !== 'CREATING') return current;
      this.db.prepare(
        `UPDATE m1_stripe_test_attempts
         SET status = 'OPEN', stripe_session_id = ?, checkout_url = ?, checkout_expires_at = ?, updated_at = ?
         WHERE attempt_id = ? AND status = 'CREATING'`,
      ).run(session.sessionId, session.checkoutUrl, Number(providerAttempt.checkout_expires_at), this.now(), providerAttempt.attempt_id);
      return this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(providerAttempt.attempt_id);
    });
    return viewAttempt(updated, { includeCheckoutUrl: true });
  }

  getAttemptStatus(attemptId) {
    const row = this.attemptById(attemptId);
    if (!row) fail('STRIPE_ATTEMPT_NOT_FOUND', 404);
    return viewAttempt(row);
  }

  async reconcileExpiredCreatingAttempt(attemptId) {
    const attempt = this.attemptById(attemptId);
    if (!attempt) fail('STRIPE_ATTEMPT_NOT_FOUND', 404);
    if (attempt.status !== 'CREATING' || Number(attempt.checkout_expires_at) > this.now()) {
      fail('STRIPE_ATTEMPT_NOT_ELIGIBLE_FOR_RECONCILIATION', 409);
    }

    // A provider query failure must leave the hold and its claims untouched.
    const matches = await this.stripeAdapter.listCheckoutSessionsByAttempt({
      attemptId: attempt.attempt_id,
      createdAt: Number(attempt.created_at),
      expiresAt: Number(attempt.checkout_expires_at),
    });
    const now = this.now();
    return transaction(this.db, () => {
      const current = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId);
      if (!current) fail('STRIPE_ATTEMPT_NOT_FOUND', 404);
      if (current.status !== 'CREATING' || Number(current.checkout_expires_at) > now
        || Number(current.checkout_expires_at) !== Number(attempt.checkout_expires_at)) return viewAttempt(current);

      if (matches.length > 0) {
        const reasonCode = 'STRIPE_SESSION_FOUND_DURING_RECONCILIATION';
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'MANUAL_REVIEW', reason_code = ?, updated_at = ?
           WHERE attempt_id = ? AND status = 'CREATING'`,
        ).run(reasonCode, now, attemptId);
        this.db.prepare(
          `INSERT OR IGNORE INTO m1_stripe_test_owner_exceptions
           (exception_id, idempotency_key, attempt_id, exception_code, status, correlation_id, created_at)
           VALUES (?, ?, ?, ?, 'OPEN', ?, ?)`,
        ).run(randomUUID(), `reconcile:${attemptId}`, attemptId, reasonCode, randomUUID(), now);
        return viewAttempt(this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId));
      }

      this.db.prepare(
        `UPDATE m1_stripe_test_attempts SET status = 'EXPIRED', checkout_url = NULL,
         reason_code = 'STRIPE_NO_SESSION_CREATED', updated_at = ?
         WHERE attempt_id = ? AND status = 'CREATING'`,
      ).run(now, attemptId);
      this.db.prepare(
        `UPDATE booking_demo_holds SET status = 'EXPIRED', payment_status = 'EXPIRED'
         WHERE hold_id = ? AND status = 'ACTIVE'`,
      ).run(attempt.hold_id);
      this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(attempt.hold_id);
      return viewAttempt(this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId));
    });
  }

  ownerOperationsSnapshot() {
    return transaction(this.db, () => {
      const attempts = this.db.prepare(
        `SELECT attempt_id, status, reason_code, created_at, checkout_expires_at
         FROM m1_stripe_test_attempts
         WHERE status IN ('CREATING', 'OPEN', 'VERIFYING', 'MANUAL_REVIEW')
         ORDER BY created_at DESC`,
      ).all().map((row) => ({
        attemptId: row.attempt_id,
        status: row.status,
        reasonCode: row.reason_code ?? null,
        createdAt: new Date(Number(row.created_at)).toISOString(),
        checkoutExpiresAt: row.checkout_expires_at === null ? null : new Date(Number(row.checkout_expires_at)).toISOString(),
      }));
      const exceptions = this.db.prepare(
        `SELECT exception_id, attempt_id, event_id, exception_code, status, correlation_id, created_at
         FROM m1_stripe_test_owner_exceptions
         WHERE status = 'OPEN' ORDER BY created_at DESC`,
      ).all().map((row) => ({
        exceptionId: row.exception_id,
        attemptId: row.attempt_id ?? null,
        eventId: row.event_id ?? null,
        exceptionCode: row.exception_code,
        status: row.status,
        correlationId: row.correlation_id,
        createdAt: new Date(Number(row.created_at)).toISOString(),
      }));
      const reviewedExceptions = this.db.prepare(
        `SELECT e.exception_id, e.event_id, e.exception_code, e.correlation_id,
                r.review_note, r.reviewed_at
         FROM m1_stripe_test_owner_exceptions e
         JOIN m1_stripe_test_exception_reviews r USING (exception_id)
         WHERE e.status = 'RESOLVED' ORDER BY r.reviewed_at DESC LIMIT 10`,
      ).all().map((row) => ({
        exceptionId: row.exception_id,
        eventId: row.event_id ?? null,
        exceptionCode: row.exception_code,
        correlationId: row.correlation_id,
        reviewNote: row.review_note,
        reviewedAt: new Date(Number(row.reviewed_at)).toISOString(),
      }));
      return { stripeTestAttempts: attempts, stripeTestExceptions: exceptions, reviewedStripeTestExceptions: reviewedExceptions };
    });
  }

  reviewUnlinkedEventException(exceptionId, ownerCustomerId, note) {
    if (typeof exceptionId !== 'string' || !UUID.test(exceptionId)) fail('STRIPE_EXCEPTION_NOT_FOUND', 404);
    if (typeof ownerCustomerId !== 'string' || !ownerCustomerId.trim()) fail('OWNER_REQUIRED', 403);
    if (typeof note !== 'string') fail('STRIPE_EXCEPTION_REVIEW_NOTE_REQUIRED', 400);
    const reviewNote = note.trim();
    if (reviewNote.length < 12 || reviewNote.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reviewNote)) {
      fail('STRIPE_EXCEPTION_REVIEW_NOTE_INVALID', 400);
    }
    const now = this.now();
    return transaction(this.db, () => {
      const exception = this.db.prepare(
        `SELECT e.exception_id, e.event_id, e.exception_code, e.status,
                i.processing_state, i.event_type
         FROM m1_stripe_test_owner_exceptions e
         LEFT JOIN m1_stripe_test_event_inbox i USING (event_id)
         WHERE e.exception_id = ?`,
      ).get(exceptionId);
      if (!exception || exception.status !== 'OPEN') fail('STRIPE_EXCEPTION_NOT_OPEN', 409);
      if (exception.exception_code !== 'STRIPE_EVENT_UNLINKED' || !exception.event_id
        || exception.processing_state !== 'MANUAL_REVIEW'
        || exception.event_type !== 'checkout.session.expired') {
        fail('STRIPE_EXCEPTION_REQUIRES_SPECIALIST_RECONCILIATION', 409);
      }
      this.db.prepare(
        `INSERT INTO m1_stripe_test_exception_reviews (exception_id, owner_customer_id, review_note, reviewed_at)
         VALUES (?, ?, ?, ?)`,
      ).run(exceptionId, ownerCustomerId.trim(), reviewNote, now);
      this.db.prepare(
        `UPDATE m1_stripe_test_owner_exceptions SET status = 'RESOLVED', resolved_at = ?
         WHERE exception_id = ? AND status = 'OPEN'`,
      ).run(now, exceptionId);
      return Object.freeze({
        exceptionId,
        eventId: exception.event_id,
        exceptionCode: exception.exception_code,
        status: 'RESOLVED',
        reviewedAt: new Date(now).toISOString(),
        reviewNote,
        paymentStateChanged: false,
        inventoryStateChanged: false,
      });
    });
  }

  matchAttempt(refs) {
    const byAttempt = refs.attemptId
      ? this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(refs.attemptId) ?? null
      : null;
    const bySession = refs.sessionId
      ? this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE stripe_session_id = ?').get(refs.sessionId) ?? null
      : null;
    const byPayment = refs.paymentIntentId
      ? this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE stripe_payment_intent_id = ?').get(refs.paymentIntentId) ?? null
      : null;
    const matches = [byAttempt, bySession, byPayment].filter(Boolean);
    if (new Set(matches.map((row) => row.attempt_id)).size > 1) return { attempt: null, mismatch: true };
    return { attempt: matches[0] ?? null, mismatch: false };
  }

  eventRecord(eventId) {
    return this.db.prepare('SELECT * FROM m1_stripe_test_event_inbox WHERE event_id = ?').get(eventId) ?? null;
  }

  recordEvent(event, rawBody, refs) {
    const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
    const payloadHash = sha256(payload);
    const correlationId = randomUUID();
    return transaction(this.db, () => {
      const existing = this.db.prepare('SELECT * FROM m1_stripe_test_event_inbox WHERE event_id = ?').get(event.id);
      if (existing) return { row: existing, duplicate: true };
      const match = this.matchAttempt(refs);
      const reasonCode = match.mismatch ? 'STRIPE_EVENT_REFERENCE_MISMATCH' : null;
      const state = match.mismatch ? 'MANUAL_REVIEW' : 'RECEIVED';
      this.db.prepare(
        `INSERT INTO m1_stripe_test_event_inbox
         (event_id, event_type, stripe_object_id, attempt_id, payload_sha256, correlation_id,
          processing_state, reason_code, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(event.id, event.type, refs.stripeObjectId, match.attempt?.attempt_id ?? null,
        payloadHash, correlationId, state, reasonCode, this.now());
      if (match.mismatch) this.addException({
        attemptId: null, eventId: event.id, code: reasonCode, correlationId,
      });
      return {
        row: this.db.prepare('SELECT * FROM m1_stripe_test_event_inbox WHERE event_id = ?').get(event.id),
        duplicate: false,
      };
    });
  }

  addException({ attemptId, eventId, code, correlationId }) {
    const safe = safeCode(code);
    const key = `${eventId ?? 'unlinked'}:${attemptId ?? 'unknown'}:${safe}`;
    this.db.prepare(
      `INSERT OR IGNORE INTO m1_stripe_test_owner_exceptions
       (exception_id, idempotency_key, attempt_id, event_id, exception_code, status, correlation_id, created_at)
       VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?)`,
    ).run(randomUUID(), key, attemptId, eventId, safe, correlationId, this.now());
  }

  markEvent(eventId, state, reasonCode = null, attemptId = undefined) {
    const allowed = ['RETRY_WAIT', 'APPLIED', 'DUPLICATE_EFFECT', 'UNSUPPORTED', 'MANUAL_REVIEW'];
    if (!allowed.includes(state)) throw new TypeError('invalid Stripe event state');
    return transaction(this.db, () => {
      const row = this.eventRecord(eventId);
      if (!row) fail('STRIPE_EVENT_NOT_FOUND', 404);
      const resolvedAttemptId = attemptId === undefined ? row.attempt_id : attemptId;
      const processedAt = state === 'RETRY_WAIT' ? null : this.now();
      this.db.prepare(
        `UPDATE m1_stripe_test_event_inbox
         SET attempt_id = ?, processing_state = ?, reason_code = ?, processed_at = ?
         WHERE event_id = ?`,
      ).run(resolvedAttemptId ?? null, state, reasonCode ? safeCode(reasonCode) : null, processedAt, eventId);
      return this.eventRecord(eventId);
    });
  }

  markManualReview({ eventId, attemptId, code, correlationId }) {
    const safe = safeCode(code);
    return transaction(this.db, () => {
      const current = attemptId
        ? this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId)
        : null;
      if (current) {
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'MANUAL_REVIEW', reason_code = ?, updated_at = ?
           WHERE attempt_id = ?`,
        ).run(safe, this.now(), attemptId);
      }
      const inbox = this.eventRecord(eventId);
      this.addException({ attemptId: current?.attempt_id ?? null, eventId, code: safe, correlationId: inbox?.correlation_id ?? correlationId });
      this.db.prepare(
        `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'MANUAL_REVIEW',
         reason_code = ?, processed_at = ? WHERE event_id = ?`,
      ).run(current?.attempt_id ?? null, safe, this.now(), eventId);
      return this.eventRecord(eventId);
    });
  }

  async ingestWebhook(rawBody, signature) {
    const verification = this.stripeAdapter.verifyWebhook(rawBody, signature);
    const { event, supported, reason } = verification;
    const refs = eventRefs(event);
    const received = this.recordEvent(event, rawBody, refs);
    const eventRow = received.row;
    if (received.duplicate && TERMINAL_EVENTS.has(eventRow.processing_state)) {
      return Object.freeze({
        received: true,
        duplicateEvent: true,
        eventId: event.id,
        eventType: event.type,
        processingState: eventRow.processing_state,
        reasonCode: eventRow.reason_code,
        attemptId: eventRow.attempt_id,
        correlationId: eventRow.correlation_id,
      });
    }
    if (eventRow.processing_state === 'MANUAL_REVIEW' && eventRow.reason_code) {
      return Object.freeze({
        received: true, duplicateEvent: received.duplicate, eventId: event.id, eventType: event.type,
        processingState: 'MANUAL_REVIEW', reasonCode: eventRow.reason_code,
        attemptId: eventRow.attempt_id, correlationId: eventRow.correlation_id,
      });
    }
    const matched = this.matchAttempt(refs);
    if (!supported) {
      const matchAttemptId = matched.attempt?.attempt_id ?? null;
      if (reason === 'UNSUPPORTED_PAYMENT_METHOD' || matchAttemptId) {
        this.markManualReview({
          eventId: event.id,
          attemptId: matchAttemptId,
          code: reason === 'UNSUPPORTED_PAYMENT_METHOD' ? reason : 'STRIPE_EVENT_UNSUPPORTED',
          correlationId: eventRow.correlation_id,
        });
        return this.ingestResult(event.id, true, received.duplicate);
      }
      const marked = this.markEvent(event.id, 'UNSUPPORTED', safeCode(reason, 'STRIPE_EVENT_UNSUPPORTED'));
      return Object.freeze({
        received: true, duplicateEvent: received.duplicate, eventId: event.id, eventType: event.type,
        processingState: marked.processing_state, reasonCode: marked.reason_code,
        attemptId: marked.attempt_id, correlationId: marked.correlation_id,
      });
    }
    if (matched.mismatch) return this.ingestResult(event.id, true, received.duplicate);
    if (!matched.attempt) {
      const canCloseAsUnpaidExpiry = event.type === 'checkout.session.expired' && refs.object.payment_status === 'unpaid';
      this.markManualReview({
        eventId: event.id,
        attemptId: null,
        code: canCloseAsUnpaidExpiry ? 'STRIPE_EVENT_UNLINKED' : 'STRIPE_EVENT_UNLINKED_REQUIRES_RECONCILIATION',
        correlationId: eventRow.correlation_id,
      });
      return this.ingestResult(event.id, true, received.duplicate);
    }

    if (event.type === 'checkout.session.completed') {
      return this.processCheckoutCompleted({ event, refs, attempt: matched.attempt, eventRow, received });
    }
    if (event.type === 'checkout.session.expired') {
      return this.processCheckoutExpired({ event, refs, attempt: matched.attempt, eventRow, received });
    }
    if (event.type === 'payment_intent.payment_failed') {
      return this.processPaymentFailure({ event, refs, attempt: matched.attempt, eventRow, received });
    }

    const code = event.type.startsWith('refund.') ? 'STRIPE_REFUND_REQUIRES_REVIEW' : 'STRIPE_DISPUTE_REQUIRES_REVIEW';
    this.markManualReview({ eventId: event.id, attemptId: matched.attempt.attempt_id, code, correlationId: eventRow.correlation_id });
    return this.ingestResult(event.id, true, received.duplicate);
  }

  ingestResult(eventId, acknowledged = true, duplicateEvent = false) {
    const row = this.eventRecord(eventId);
    return Object.freeze({
      received: acknowledged,
      duplicateEvent,
      eventId: row.event_id,
      eventType: row.event_type,
      processingState: row.processing_state,
      reasonCode: row.reason_code,
      attemptId: row.attempt_id,
      correlationId: row.correlation_id,
    });
  }

  async processCheckoutCompleted({ event, refs, attempt, eventRow, received }) {
    if (!refs.sessionId) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_SESSION_ID_MISSING', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    if (attempt.stripe_session_id && attempt.stripe_session_id !== refs.sessionId) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_SESSION_REFERENCE_MISMATCH', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    if (attempt.status === 'PAYMENT_VERIFIED') {
      const result = this.markEvent(event.id, 'DUPLICATE_EFFECT', null, attempt.attempt_id);
      return Object.freeze({
        received: true, duplicateEvent: received.duplicate, eventId: event.id, eventType: event.type,
        processingState: result.processing_state, reasonCode: null, attemptId: attempt.attempt_id,
        correlationId: result.correlation_id,
      });
    }
    let session;
    try {
      session = await this.stripeAdapter.retrieveCheckoutSession(refs.sessionId);
    } catch {
      this.markEvent(event.id, 'RETRY_WAIT', 'STRIPE_SESSION_RETRIEVAL_FAILED', attempt.attempt_id);
      fail('STRIPE_SESSION_RETRIEVAL_FAILED', 503);
    }
    if (session?.metadata?.attempt_id && session.metadata.attempt_id !== attempt.attempt_id) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_ATTEMPT_REFERENCE_MISMATCH', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    let hold;
    try {
      hold = this.bookingDemoService.getHold(attempt.flow_id, attempt.hold_id);
    } catch {
      hold = null;
    }
    if (!hold) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_HOLD_NOT_FOUND', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    const result = this.stripeAdapter.validateRetrievedSession({
      session, hold, quote: hold.quote, attemptId: attempt.attempt_id,
      checkoutExpiresAt: new Date(Number(attempt.checkout_expires_at)).toISOString(),
    });
    const paymentIntentId = objectId(session.payment_intent);
    if (result.classification === 'MANUAL_REVIEW') {
      this.persistProviderRefs(attempt.attempt_id, refs.sessionId, paymentIntentId);
      this.markManualReview({
        eventId: event.id, attemptId: attempt.attempt_id,
        code: safeCode(result.reasonCodes?.[0]), correlationId: eventRow.correlation_id,
      });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    if (result.classification === 'VERIFYING') {
      const updated = transaction(this.db, () => {
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'VERIFYING', stripe_session_id = ?,
           stripe_payment_intent_id = COALESCE(stripe_payment_intent_id, ?), reason_code = ?, updated_at = ?
           WHERE attempt_id = ? AND status IN ('CREATING', 'OPEN', 'VERIFYING')`,
        ).run(refs.sessionId, paymentIntentId, 'STRIPE_PAYMENT_NOT_FINAL', this.now(), attempt.attempt_id);
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'APPLIED',
           reason_code = 'STRIPE_PAYMENT_NOT_FINAL', processed_at = ? WHERE event_id = ?`,
        ).run(attempt.attempt_id, this.now(), event.id);
        return this.eventRecord(event.id);
      });
      return Object.freeze({
        received: true, duplicateEvent: received.duplicate, eventId: event.id, eventType: event.type,
        processingState: updated.processing_state, reasonCode: updated.reason_code,
        attemptId: attempt.attempt_id, correlationId: updated.correlation_id,
      });
    }
    if (result.classification !== 'PAYMENT_VERIFIED') {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_SESSION_STATE_UNKNOWN', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    const confirmed = transaction(this.db, () => this.confirmReservation({
      eventId: event.id,
      eventRow,
      attemptId: attempt.attempt_id,
      session,
      paymentIntentId,
      sessionId: refs.sessionId,
    }));
    if (!confirmed.ok) {
      this.markManualReview({
        eventId: event.id, attemptId: attempt.attempt_id, code: confirmed.reasonCode,
        correlationId: eventRow.correlation_id,
      });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    if (!confirmed.duplicate && typeof this.afterConfirmed === 'function') {
      await this.afterConfirmed({ attemptId: attempt.attempt_id, reservationId: confirmed.reservationId, eventId: event.id });
    }
    return this.ingestResult(event.id, true, received.duplicate);
  }

  persistProviderRefs(attemptId, sessionId, paymentIntentId) {
    this.db.prepare(
      `UPDATE m1_stripe_test_attempts
       SET stripe_session_id = COALESCE(stripe_session_id, ?),
           stripe_payment_intent_id = COALESCE(stripe_payment_intent_id, ?), updated_at = ?
       WHERE attempt_id = ?`,
    ).run(sessionId, paymentIntentId, this.now(), attemptId);
  }

  confirmReservation({ eventId, eventRow, attemptId, session, paymentIntentId, sessionId }) {
    const attempt = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId);
    if (!attempt) return { ok: false, reasonCode: 'STRIPE_ATTEMPT_NOT_FOUND' };
    if (attempt.status === 'PAYMENT_VERIFIED') {
      this.db.prepare(
        `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'DUPLICATE_EFFECT',
         processed_at = ? WHERE event_id = ?`,
      ).run(attemptId, this.now(), eventId);
      return { ok: true, duplicate: true };
    }
    if (attempt.status === 'MANUAL_REVIEW' || attempt.status === 'EXPIRED') {
      return { ok: false, reasonCode: attempt.reason_code ?? 'STRIPE_ATTEMPT_CLOSED' };
    }
    const hold = this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ? AND flow_id = ?').get(attempt.hold_id, attempt.flow_id);
    const quote = this.db.prepare('SELECT * FROM booking_demo_quotes WHERE quote_id = ? AND flow_id = ?').get(attempt.quote_id, attempt.flow_id);
    if (!hold || !quote || hold.status !== 'ACTIVE') {
      return { ok: false, reasonCode: 'STRIPE_HOLD_CLOSED' };
    }
    const claimedNights = this.db.prepare('SELECT night_date FROM booking_demo_night_claims WHERE hold_id = ?').all(attempt.hold_id)
      .map((row) => row.night_date).sort();
    const expectedNights = nightDates(quote.check_in, quote.check_out).sort();
    if (claimedNights.length !== expectedNights.length || claimedNights.some((date, index) => date !== expectedNights[index])) {
      return { ok: false, reasonCode: 'STRIPE_HOLD_ALLOCATION_MISMATCH' };
    }
    const reservations = this.db.prepare('SELECT id, itinerary_json FROM reservations').all();
    for (const row of reservations) {
      const itinerary = JSON.parse(row.itinerary_json);
      if (dateRangeOverlaps(quote.check_in, quote.check_out, itinerary.checkIn, itinerary.checkOut)) {
        return { ok: false, reasonCode: 'STRIPE_INVENTORY_CONFLICT' };
      }
    }
    if (session?.livemode !== false || session?.payment_status !== 'paid'
      || !paymentIntentId || !sessionId) return { ok: false, reasonCode: 'STRIPE_SESSION_NOT_PAID' };
    const flow = this.db.prepare('SELECT booker_email FROM booking_demo_flows WHERE flow_id = ?').get(attempt.flow_id);
    const bookerEmail = flow?.booker_email ?? null;
    let reservationCustomerId = this.syntheticCustomerId;
    let createdCustomer = false;
    if (bookerEmail) {
      const customer = this.db.prepare('SELECT id, role, status FROM customers WHERE normalized_email = ?').get(bookerEmail);
      if (!customer) {
        reservationCustomerId = `customer-m1-stripe-${attempt.attempt_id}`;
        this.db.prepare(
          `INSERT INTO customers(id, normalized_email, role, status, created_at)
           VALUES (?, ?, 'customer', 'ACTIVE', ?)`,
        ).run(reservationCustomerId, bookerEmail, this.now());
        createdCustomer = true;
      } else if (customer.role === 'customer' && customer.status === 'ACTIVE') {
        reservationCustomerId = customer.id;
      } else {
        return { ok: false, reasonCode: 'STRIPE_CUSTOMER_UNAVAILABLE' };
      }
    }
    const reservationId = `reservation-m1-stripe-${attemptId}`;
    try {
      this.db.prepare(
        `INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(reservationId, reservationCustomerId, JSON.stringify({
        checkIn: quote.check_in,
        checkOut: quote.check_out,
        guestCount: Number(quote.guest_count),
      }), JSON.stringify({ currency: quote.currency, totalMinor: Number(quote.total_minor) }), this.now());
    } catch (error) {
      if (error.code === 'ERR_SQLITE_ERROR' && /UNIQUE constraint failed/.test(error.message)) {
        if (createdCustomer) this.db.prepare('DELETE FROM customers WHERE id = ?').run(reservationCustomerId);
        return { ok: false, reasonCode: 'STRIPE_RESERVATION_ALREADY_EXISTS' };
      }
      throw error;
    }
    if (createdCustomer) {
      this.db.prepare(
        `INSERT INTO audit_events(id, created_at, event_type, actor_customer_id, subject_id, metadata_json)
         VALUES (?, ?, 'customer.synthetic_booking_created', NULL, ?, ?)`,
      ).run(randomUUID(), this.now(), reservationCustomerId, JSON.stringify({ flowId: attempt.flow_id }));
    }
    this.db.prepare(
      `UPDATE m1_stripe_test_attempts
       SET status = 'PAYMENT_VERIFIED', stripe_session_id = ?, stripe_payment_intent_id = ?,
           reservation_id = ?, reason_code = NULL, updated_at = ?
       WHERE attempt_id = ?`,
    ).run(sessionId, paymentIntentId, reservationId, this.now(), attemptId);
    this.db.prepare(
      `UPDATE booking_demo_holds SET status = 'SIMULATED_SUCCEEDED', payment_status = 'SIMULATED_SUCCEEDED'
       WHERE hold_id = ? AND status = 'ACTIVE'`,
    ).run(attempt.hold_id);
    this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(attempt.hold_id);
    this.db.prepare(
      `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'APPLIED',
       reason_code = NULL, processed_at = ? WHERE event_id = ?`,
    ).run(attemptId, this.now(), eventId);
    return { ok: true, reservationId, eventCorrelationId: eventRow.correlation_id };
  }

  processCheckoutExpired({ event, refs, attempt, eventRow, received }) {
    if (attempt.stripe_session_id && refs.sessionId && attempt.stripe_session_id !== refs.sessionId) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: 'STRIPE_SESSION_REFERENCE_MISMATCH', correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    const result = transaction(this.db, () => {
      const current = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attempt.attempt_id);
      if (!current) return { state: 'MANUAL_REVIEW', reasonCode: 'STRIPE_ATTEMPT_NOT_FOUND' };
      if (current.status === 'PAYMENT_VERIFIED') {
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'DUPLICATE_EFFECT', processed_at = ?
           WHERE event_id = ?`,
        ).run(current.attempt_id, this.now(), event.id);
        return { state: 'DUPLICATE_EFFECT', reasonCode: null };
      }
      if (current.status === 'MANUAL_REVIEW') {
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'EXPIRED', reason_code = 'STRIPE_CHECKOUT_EXPIRED', updated_at = ?
           WHERE attempt_id = ? AND status = 'MANUAL_REVIEW'`,
        ).run(this.now(), current.attempt_id);
        this.db.prepare(
          `UPDATE booking_demo_holds SET status = 'EXPIRED', payment_status = 'EXPIRED'
           WHERE hold_id = ? AND status = 'ACTIVE'`,
        ).run(current.hold_id);
        this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(current.hold_id);
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'APPLIED',
           reason_code = NULL, processed_at = ? WHERE event_id = ?`,
        ).run(current.attempt_id, this.now(), event.id);
        return { state: 'APPLIED', reasonCode: null };
      }
      this.db.prepare(
        `UPDATE m1_stripe_test_attempts SET status = 'EXPIRED', reason_code = 'STRIPE_CHECKOUT_EXPIRED', updated_at = ?
         WHERE attempt_id = ? AND status IN ('CREATING', 'OPEN', 'VERIFYING')`,
      ).run(this.now(), current.attempt_id);
      this.db.prepare(
        `UPDATE booking_demo_holds SET status = 'EXPIRED', payment_status = 'EXPIRED'
         WHERE hold_id = ? AND status = 'ACTIVE'`,
      ).run(current.hold_id);
      this.db.prepare('DELETE FROM booking_demo_night_claims WHERE hold_id = ?').run(current.hold_id);
      this.db.prepare(
        `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'APPLIED',
         reason_code = NULL, processed_at = ? WHERE event_id = ?`,
      ).run(current.attempt_id, this.now(), event.id);
      return { state: 'APPLIED', reasonCode: null };
    });
    return this.ingestResult(event.id, true, received.duplicate);
  }

  processPaymentFailure({ event, refs, attempt, eventRow, received }) {
    const result = transaction(this.db, () => {
      const current = this.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attempt.attempt_id);
      const hold = current && this.db.prepare('SELECT * FROM booking_demo_holds WHERE hold_id = ?').get(current.hold_id);
      if (!current || !hold) return { manual: 'STRIPE_ATTEMPT_NOT_FOUND' };
      if (current.status === 'PAYMENT_VERIFIED') return { duplicate: true };
      if (current.status === 'MANUAL_REVIEW') {
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'MANUAL_REVIEW',
           reason_code = 'STRIPE_FAILURE_DURING_REVIEW', processed_at = ? WHERE event_id = ?`,
        ).run(current.attempt_id, this.now(), event.id);
        this.addException({ attemptId: current.attempt_id, eventId: event.id, code: 'STRIPE_FAILURE_DURING_REVIEW', correlationId: eventRow.correlation_id });
        return { manual: 'STRIPE_FAILURE_DURING_REVIEW' };
      }
      if (current.status === 'EXPIRED' || hold.status !== 'ACTIVE') {
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'MANUAL_REVIEW',
           reason_code = 'STRIPE_FAILURE_AFTER_HOLD_CLOSE', processed_at = ? WHERE event_id = ?`,
        ).run(current.attempt_id, this.now(), event.id);
        this.addException({ attemptId: current.attempt_id, eventId: event.id, code: 'STRIPE_FAILURE_AFTER_HOLD_CLOSE', correlationId: eventRow.correlation_id });
        return { manual: 'STRIPE_FAILURE_AFTER_HOLD_CLOSE' };
      }
      if (Number(current.checkout_expires_at) <= this.now()) {
        this.db.prepare(
          `UPDATE m1_stripe_test_attempts SET status = 'MANUAL_REVIEW', reason_code = 'STRIPE_FAILURE_AFTER_SESSION_EXPIRY', updated_at = ?
           WHERE attempt_id = ? AND status IN ('CREATING', 'OPEN', 'VERIFYING')`,
        ).run(this.now(), current.attempt_id);
        this.db.prepare(
          `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'MANUAL_REVIEW',
           reason_code = 'STRIPE_FAILURE_AFTER_SESSION_EXPIRY', processed_at = ? WHERE event_id = ?`,
        ).run(current.attempt_id, this.now(), event.id);
        this.addException({ attemptId: current.attempt_id, eventId: event.id, code: 'STRIPE_FAILURE_AFTER_SESSION_EXPIRY', correlationId: eventRow.correlation_id });
        return { manual: 'STRIPE_FAILURE_AFTER_SESSION_EXPIRY' };
      }
      if (current.stripe_payment_intent_id && refs.paymentIntentId
        && current.stripe_payment_intent_id !== refs.paymentIntentId) return { manual: 'STRIPE_PAYMENT_INTENT_MISMATCH' };
      this.db.prepare(
        `UPDATE m1_stripe_test_attempts SET status = 'OPEN', stripe_payment_intent_id = COALESCE(stripe_payment_intent_id, ?),
         reason_code = 'STRIPE_PAYMENT_ATTEMPT_FAILED', updated_at = ? WHERE attempt_id = ?`,
      ).run(refs.paymentIntentId, this.now(), current.attempt_id);
      this.db.prepare(
        `UPDATE m1_stripe_test_event_inbox SET attempt_id = ?, processing_state = 'APPLIED',
         reason_code = 'STRIPE_PAYMENT_ATTEMPT_FAILED', processed_at = ? WHERE event_id = ?`,
      ).run(current.attempt_id, this.now(), event.id);
      return { retryable: true };
    });
    if (result.manual) {
      this.markManualReview({ eventId: event.id, attemptId: attempt.attempt_id, code: result.manual, correlationId: eventRow.correlation_id });
      return this.ingestResult(event.id, true, received.duplicate);
    }
    if (result.duplicate) {
      const marked = this.markEvent(event.id, 'DUPLICATE_EFFECT', null, attempt.attempt_id);
      return Object.freeze({
        received: true, duplicateEvent: received.duplicate, eventId: event.id, eventType: event.type,
        processingState: marked.processing_state, reasonCode: null, attemptId: attempt.attempt_id,
        correlationId: marked.correlation_id,
      });
    }
    return this.ingestResult(event.id, true, received.duplicate);
  }
}
