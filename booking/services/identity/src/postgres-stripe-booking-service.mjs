import { randomUUID } from 'node:crypto';

export class PostgresStripeBookingError extends Error {
  constructor(code, status = 409) { super(code); this.name = 'PostgresStripeBookingError'; this.code = code; this.status = status; }
}

function asQuote(row) {
  if (!row) throw new PostgresStripeBookingError('QUOTE_NOT_FOUND', 404);
  const lineItems = typeof row.line_items === 'string' ? JSON.parse(row.line_items) : (row.line_items ?? []);
  const dateOnly = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  return {
    environment: 'SYNTHETIC_REVIEW_FIXTURE', quoteId: row.quote_id, flowId: row.flow_id,
    stay: { checkIn: dateOnly(row.check_in), checkOut: dateOnly(row.check_out) }, guestCount: Number(row.guest_count),
    currency: row.currency, lineItems, totalMinor: Number(row.total_minor),
    pricingVersion: row.pricing_version, terms: { sha256: row.terms_sha256 }, houseRules: { sha256: row.house_rules_sha256 },
  };
}

function asHold(row, quote) {
  return { environment: 'SYNTHETIC_REVIEW_FIXTURE', holdId: row.hold_id, flowId: row.flow_id, status: row.status, paymentStatus: row.status === 'ACTIVE' ? 'PENDING' : row.status, expiresAt: new Date(row.expires_at).toISOString(), quote };
}

export class PostgresStripeBookingService {
  constructor({ repository, stripeAdapter, now = () => Date.now(), afterConfirmed = null } = {}) {
    if (!repository || !stripeAdapter) throw new TypeError('repository and stripeAdapter are required');
    this.repository = repository;
    this.stripeAdapter = stripeAdapter;
    this.now = now;
    this.afterConfirmed = afterConfirmed;
  }

  async startCheckout(flowId, holdId) {
    const row = await this.repository.getHold(flowId, holdId);
    if (!row) throw new PostgresStripeBookingError('DEMO_HOLD_NOT_FOUND', 404);
    const quote = asQuote(row);
    const hold = asHold(row, quote);
    const flow = typeof this.repository.getFlow === 'function' ? await this.repository.getFlow(flowId) : null;
    if (hold.status !== 'ACTIVE' || Date.parse(hold.expiresAt) <= this.now()) throw new PostgresStripeBookingError('STRIPE_HOLD_NOT_ACTIVE');
    const attempt = await this.repository.createStripeAttempt({ flowId, holdId, quoteId: row.quote_id });
    const expiresAt = new Date(Math.min(Date.parse(hold.expiresAt), this.now() + 30 * 60_000 + 15_000)).toISOString();
    const idempotencyKey = `cn_m1_${randomUUID().replaceAll('-', '')}`;
    const session = await this.stripeAdapter.createCheckoutSession({ hold, quote, attemptId: attempt.attempt_id, idempotencyKey, checkoutExpiresAt: expiresAt, customerEmail: flow?.guest_email ?? undefined });
    await this.repository.updateAttempt(attempt.attempt_id, { status: 'OPEN', checkoutSessionId: session.sessionId });
    return session;
  }

  async ingestWebhook(rawBody, signature) {
    const verified = this.stripeAdapter.verifyWebhook(rawBody, signature);
    const event = verified.event;
    const attemptId = event.data?.object?.metadata?.attempt_id ?? null;
    const recorded = await this.repository.recordWebhook({ eventId: event.id, eventType: event.type, attemptId, payload: event, processingState: verified.supported ? 'RECEIVED' : 'MANUAL_REVIEW' });
    if (!recorded || recorded.processing_state === 'DUPLICATE') return { duplicateEvent: true, eventId: event.id, attemptId };
    if (!verified.supported || !attemptId) return { received: true, eventId: event.id, processingState: 'MANUAL_REVIEW', reasonCode: verified.reason ?? 'ATTEMPT_NOT_CORRELATED' };
    const attempt = await this.repository.getAttempt(attemptId);
    if (!attempt) return { received: true, eventId: event.id, processingState: 'MANUAL_REVIEW', reasonCode: 'ATTEMPT_NOT_FOUND' };
    const row = await this.repository.getHold(attempt.flow_id, attempt.hold_id);
    const quote = asQuote(row);
    const hold = asHold(row, quote);
    const session = await this.stripeAdapter.retrieveCheckoutSession(event.data.object.id);
    const classification = this.stripeAdapter.validateRetrievedSession({ session, hold, quote, attemptId, checkoutExpiresAt: session.expires_at ? new Date(Number(session.expires_at) * 1000).toISOString() : null });
    const status = classification.classification === 'PAYMENT_VERIFIED' ? 'PAYMENT_VERIFIED' : classification.classification === 'VERIFYING' ? 'VERIFYING' : 'MANUAL_REVIEW';
    await this.repository.updateAttempt(attemptId, { status, checkoutSessionId: session.id, paymentIntentId: session.payment_intent?.id ?? session.payment_intent, providerEventId: event.id });
    if (status === 'PAYMENT_VERIFIED' && typeof this.afterConfirmed === 'function') {
      try {
        await this.afterConfirmed({ attemptId, eventId: event.id, attempt, hold: row, quote });
      } catch (error) {
        await this.repository.updateAttempt(attemptId, { status: 'MANUAL_REVIEW' });
        await this.repository.updateWebhook(event.id, 'MANUAL_REVIEW');
        return { received: true, duplicateEvent: false, eventId: event.id, eventType: event.type, processingState: 'MANUAL_REVIEW', reasonCode: String(error?.message ?? 'PROVIDER_RECONCILIATION_FAILED'), attemptId };
      }
    }
    return { received: true, duplicateEvent: false, eventId: event.id, eventType: event.type, processingState: 'APPLIED', reasonCode: classification.reasonCodes?.join(',') ?? null, attemptId };
  }

  async getAttemptStatus(attemptId) {
    const attempt = await this.repository.getAttempt(attemptId);
    if (!attempt) throw new PostgresStripeBookingError('STRIPE_ATTEMPT_NOT_FOUND', 404);
    return { attemptId: attempt.attempt_id, status: attempt.status, stripeSessionId: attempt.checkout_session_id, paymentIntentId: attempt.payment_intent_id, providerEventId: attempt.provider_event_id };
  }
}
