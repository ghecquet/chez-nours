import { randomUUID } from 'node:crypto';
import { sha256 } from './security.mjs';

export class PostgresBookingFlowError extends Error {
  constructor(code, status = 409) { super(code); this.name = 'PostgresBookingFlowError'; this.code = code; this.status = status; }
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAYS = 86_400_000;
const nights = (a, b) => {
  if (!ISO.test(a) || !ISO.test(b) || a >= b) throw new PostgresBookingFlowError('INVALID_DATE_RANGE', 400);
  const count = (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAYS;
  if (!Number.isInteger(count) || count < 1 || count > 31) throw new PostgresBookingFlowError('INVALID_DATE_RANGE', 400);
  return count;
};

export class PostgresBookingFlowService {
  constructor({ repository, maxGuests = 6, now = () => Date.now() } = {}) {
    if (!repository) throw new TypeError('repository is required');
    this.repository = repository;
    this.maxGuests = maxGuests;
    this.now = now;
  }

  async createFlow(input = {}) {
    const flow = await this.repository.createFlow({ ...input, expiresAt: new Date(this.now() + 86_400_000) });
    return { environment: 'POSTGRES_OPERATIONAL', flowId: flow.flow_id, createdAt: flow.created_at, expiresAt: flow.expires_at };
  }

  async createQuote(flowId, { checkIn, checkOut, guestCount, pricing = null } = {}) {
    const count = nights(checkIn, checkOut);
    if (!Number.isSafeInteger(guestCount) || guestCount < 1) throw new PostgresBookingFlowError('INVALID_GUEST_COUNT', 400);
    if (guestCount > this.maxGuests) throw new PostgresBookingFlowError('GUEST_COUNT_EXCEEDS_CAPACITY', 422);
    const lineItems = pricing?.lineItems?.length ? pricing.lineItems : [{ code: 'PROVIDER_RATE', label: 'Accommodation', amountMinor: 100, currency: 'EUR' }];
    const totalMinor = Number(pricing?.totalMinor ?? lineItems.reduce((sum, item) => sum + Number(item.amountMinor), 0));
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) throw new PostgresBookingFlowError('INVALID_PROVIDER_PRICING', 409);
    const quote = await this.repository.createQuote({ flowId, checkIn, checkOut, guestCount, lineItems, totalMinor, pricingVersion: pricing ? 'beds24-staging-v1' : 'postgres-operational-v1', termsSha256: sha256('approved-terms'), houseRulesSha256: sha256('approved-house-rules'), expiresAt: new Date(this.now() + 600_000) });
    return { environment: 'POSTGRES_OPERATIONAL', quoteId: quote.quote_id, flowId, stay: { checkIn, checkOut }, guestCount, currency: 'EUR', lineItems, totalMinor, nights: count, validForPayment: true, bookingCreated: false, paymentCreated: false };
  }

  async createHold(flowId, quoteId, idempotencyKey) {
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) throw new PostgresBookingFlowError('IDEMPOTENCY_KEY_REQUIRED', 400);
    // Leave enough room for Stripe's minimum 30-minute Checkout lifetime and
    // its start margin; the provider hold itself remains the outer deadline.
    let hold;
    try {
      hold = await this.repository.createHold({ flowId, quoteId, idempotencyKey, expiresAt: new Date(this.now() + 45 * 60_000) });
    } catch (error) {
      if (error.message === 'DEMO_STAY_UNAVAILABLE' || error.message === 'IDEMPOTENCY_CONFLICT') {
        throw new PostgresBookingFlowError(error.message);
      }
      if (error.message === 'QUOTE_NOT_FOUND') throw new PostgresBookingFlowError(error.message, 404);
      throw error;
    }
    return this.getHold(flowId, hold.hold_id);
  }

  async getHold(flowId, holdId) {
    const row = await this.repository.getHold?.(flowId, holdId);
    if (!row) throw new PostgresBookingFlowError('DEMO_HOLD_NOT_FOUND', 404);
    const lineItems = typeof row.line_items === 'string' ? JSON.parse(row.line_items) : (row.line_items ?? []);
    return {
      environment: 'POSTGRES_OPERATIONAL', holdId: row.hold_id, flowId, status: row.status, expiresAt: row.expires_at,
      quote: { quoteId: row.quote_id, flowId, stay: { checkIn: row.check_in, checkOut: row.check_out }, guestCount: Number(row.guest_count), currency: row.currency, lineItems, totalMinor: Number(row.total_minor), pricingVersion: row.pricing_version, terms: { sha256: row.terms_sha256 }, houseRules: { sha256: row.house_rules_sha256 } },
      bookingCreated: false, paymentCreated: false,
    };
  }

  async appendSimulatedPaymentEvent(flowId, holdId, { eventId, outcome } = {}) {
    if (!eventId || !['SUCCEEDED', 'FAILED'].includes(outcome)) throw new PostgresBookingFlowError('INVALID_PAYMENT_EVENT', 400);
    const result = await this.repository.recordPaymentEvent({ flowId, holdId, eventId, outcome });
    return { ...result, environment: 'POSTGRES_OPERATIONAL', flowId, holdId };
  }
}
