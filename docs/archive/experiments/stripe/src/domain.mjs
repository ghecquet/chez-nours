import { createHash } from "node:crypto";
import { verifyStripeSignature } from "./signature.mjs";

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function fingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export class StripeLifecycleHarness {
  constructor({ provider, webhookSecret, now = () => new Date() }) {
    this.provider = provider;
    this.webhookSecret = webhookSecret;
    this.now = now;
    this.quotes = new Map();
    this.holds = new Map();
    this.allocations = new Map();
    this.sessions = new Map();
    this.payments = new Map();
    this.reservations = new Map();
    this.inbox = new Map();
    this.manualReviews = new Map();
    this.idempotency = new Map();
    this.audit = [];
  }

  seedFrozenHold(quote, hold) {
    if (quote.id !== hold.quoteId) throw new Error("Hold and quote do not match.");
    this.quotes.set(quote.id, Object.freeze(clone(quote)));
    this.holds.set(hold.id, { ...clone(hold), checkoutSessionId: null });
    for (const night of quote.stay.nights) {
      if (this.allocations.has(night)) throw new Error(`Night already allocated: ${night}`);
      this.allocations.set(night, hold.id);
    }
  }

  _idempotent(scope, key, input, operation) {
    if (!key) throw new Error("Idempotency-Key is required.");
    const cacheKey = `${scope}:${key}`;
    const requestHash = fingerprint(input);
    const previous = this.idempotency.get(cacheKey);
    if (previous) {
      if (previous.requestHash !== requestHash) throw new Error("Idempotency key reused with different input.");
      return Promise.resolve(clone(previous.result));
    }
    return Promise.resolve(operation()).then((result) => {
      this.idempotency.set(cacheKey, { requestHash, result: clone(result) });
      return clone(result);
    });
  }

  async createCheckoutSession({ holdId, idempotencyKey }) {
    return this._idempotent("checkout", idempotencyKey, { holdId }, async () => {
      const hold = this.holds.get(holdId);
      if (!hold) throw new Error("Hold not found.");
      this.expireDueHolds();
      if (hold.status !== "ACTIVE") throw new Error("Hold is not active.");
      const quote = this.quotes.get(hold.quoteId);
      const session = await this.provider.createCheckoutSession({
        amountTotal: quote.totalAmount,
        currency: quote.currency,
        metadata: { hold_id: hold.id, quote_id: quote.id },
      }, { idempotencyKey });
      hold.checkoutSessionId = session.id;
      this.sessions.set(session.id, { id: session.id, holdId, providerPaymentIntent: session.payment_intent });
      this.audit.push({ action: "CHECKOUT_SESSION_CREATED", holdId, sessionId: session.id });
      return { id: session.id, url: session.url, holdId, expiresAt: hold.expiresAt };
    });
  }

  expireDueHolds() {
    const now = this.now().getTime();
    for (const hold of this.holds.values()) {
      if (hold.status === "ACTIVE" && new Date(hold.expiresAt).getTime() <= now) {
        hold.status = "EXPIRED";
        const quote = this.quotes.get(hold.quoteId);
        for (const night of quote.stay.nights) {
          if (this.allocations.get(night) === hold.id) this.allocations.delete(night);
        }
        this.audit.push({ action: "HOLD_EXPIRED", holdId: hold.id });
      }
    }
  }

  reallocateNightForTest(night, ownerId) {
    this.allocations.set(night, ownerId);
  }

  async receiveWebhook(rawBody, signatureHeader, { nowSeconds } = {}) {
    verifyStripeSignature(rawBody, signatureHeader, this.webhookSecret, { nowSeconds });
    const event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : rawBody);
    const existing = this.inbox.get(event.id);
    if (existing) return { duplicate: true, eventId: event.id, status: existing.status };
    const record = {
      id: event.id,
      type: event.type,
      status: "RECEIVED",
      receivedAt: this.now().toISOString(),
      event: clone(event),
    };
    this.inbox.set(event.id, record);
    try {
      const outcome = this._applyEvent(event);
      record.status = outcome.deferred ? "DEFERRED" : "PROCESSED";
      record.outcome = outcome.code;
      if (!outcome.deferred) this._reconcileDeferred(event.id);
      return { duplicate: false, eventId: event.id, status: record.status, outcome: record.outcome };
    } catch (error) {
      record.status = "FAILED";
      record.errorCode = "EVENT_PROCESSING_FAILED";
      throw error;
    }
  }

  _applyEvent(event) {
    if (event.type === "checkout.session.completed") return this._completeCheckout(event.data.object, event.id);
    if (event.type === "checkout.session.expired") return this._expireCheckout(event.data.object);
    if (event.type === "payment_intent.payment_failed") return this._failPayment(event.data.object);
    if (event.type === "refund.updated" || event.type === "charge.refunded") return this._applyRefund(event.data.object);
    return { code: "IGNORED_EVENT" };
  }

  _completeCheckout(object, eventId) {
    const mapping = this.sessions.get(object.id);
    const hold = mapping && this.holds.get(mapping.holdId);
    const quote = hold && this.quotes.get(hold.quoteId);
    if (!hold || !quote) return this._manualReview("UNKNOWN_CHECKOUT", { eventId, sessionId: object.id });
    const trusted = object.metadata?.hold_id === hold.id
      && object.metadata?.quote_id === quote.id
      && object.amount_total === quote.totalAmount
      && String(object.currency).toUpperCase() === quote.currency
      && object.payment_status === "paid";
    if (!trusted) {
      hold.paymentStatus = "MANUAL_REVIEW";
      return this._manualReview("PAYMENT_CONTRACT_MISMATCH", { eventId, holdId: hold.id, sessionId: object.id });
    }
    const existing = this.payments.get(object.payment_intent);
    if (existing?.status === "SUCCEEDED" || existing?.status === "REFUNDED") return { code: "ALREADY_APPLIED" };

    this.expireDueHolds();
    const allocationAvailable = quote.stay.nights.every((night) => {
      const owner = this.allocations.get(night);
      return owner === hold.id || owner === undefined;
    });
    if (!allocationAvailable) {
      this.payments.set(object.payment_intent, {
        paymentIntentId: object.payment_intent,
        holdId: hold.id,
        amount: object.amount_total,
        currency: quote.currency,
        status: "MANUAL_REVIEW",
      });
      hold.paymentStatus = "MANUAL_REVIEW";
      return this._manualReview("PAID_INVENTORY_CONFLICT", { eventId, holdId: hold.id, paymentIntentId: object.payment_intent });
    }

    for (const night of quote.stay.nights) this.allocations.set(night, `reservation_${hold.id}`);
    const reservation = {
      id: `reservation_${hold.id}`,
      holdId: hold.id,
      quoteSnapshot: clone(quote),
      status: "CONFIRMED",
      confirmedAt: this.now().toISOString(),
    };
    this.reservations.set(reservation.id, reservation);
    this.payments.set(object.payment_intent, {
      paymentIntentId: object.payment_intent,
      holdId: hold.id,
      reservationId: reservation.id,
      amount: object.amount_total,
      currency: quote.currency,
      status: "SUCCEEDED",
    });
    hold.status = "CONSUMED";
    hold.paymentStatus = "SUCCEEDED";
    hold.reservationId = reservation.id;
    this.audit.push({ action: "RESERVATION_CONFIRMED", holdId: hold.id, reservationId: reservation.id, eventId });
    return { code: "RESERVATION_CONFIRMED" };
  }

  _expireCheckout(object) {
    const mapping = this.sessions.get(object.id);
    const hold = mapping && this.holds.get(mapping.holdId);
    if (!hold) return { code: "UNKNOWN_CHECKOUT_EXPIRED" };
    if (hold.status === "ACTIVE") {
      hold.expiresAt = this.now().toISOString();
      this.expireDueHolds();
    }
    return { code: "HOLD_EXPIRED" };
  }

  _failPayment(object) {
    const mapping = [...this.sessions.values()].find((session) => session.providerPaymentIntent === object.id);
    const hold = mapping && this.holds.get(mapping.holdId);
    if (!hold) return { code: "UNKNOWN_PAYMENT_FAILED" };
    hold.paymentStatus = "FAILED";
    return { code: "PAYMENT_FAILED" };
  }

  _applyRefund(object) {
    const payment = this.payments.get(object.payment_intent);
    if (!payment) return { code: "REFUND_WAITING_FOR_PAYMENT", deferred: true };
    if (object.status && object.status !== "succeeded") {
      payment.status = "REFUND_PENDING";
      return { code: "REFUND_PENDING" };
    }
    payment.status = "REFUNDED";
    payment.refundId = object.id;
    const reservation = this.reservations.get(payment.reservationId);
    if (reservation) reservation.status = "CANCELLED";
    this.audit.push({ action: "REFUND_CONFIRMED", reservationId: payment.reservationId, refundId: object.id });
    return { code: "REFUND_CONFIRMED" };
  }

  _reconcileDeferred(excludeEventId) {
    for (const record of this.inbox.values()) {
      if (record.id === excludeEventId || record.status !== "DEFERRED") continue;
      const outcome = this._applyEvent(record.event);
      record.status = outcome.deferred ? "DEFERRED" : "PROCESSED_AFTER_DEPENDENCY";
      record.outcome = outcome.code;
    }
  }

  _manualReview(reason, detail) {
    const id = `manual_${this.manualReviews.size + 1}`;
    this.manualReviews.set(id, { id, reason, detail: clone(detail), status: "OPEN", createdAt: this.now().toISOString() });
    this.audit.push({ action: "MANUAL_REVIEW_OPENED", manualReviewId: id, reason });
    return { code: reason, manualReviewId: id };
  }

  async requestRefund({ reservationId, reason, authorized, idempotencyKey }) {
    return this._idempotent("refund", idempotencyKey, { reservationId, reason }, async () => {
      if (!authorized) throw new Error("Fresh owner authorization is required.");
      const reservation = this.reservations.get(reservationId);
      if (!reservation) throw new Error("Reservation not found.");
      const payment = [...this.payments.values()].find((candidate) => candidate.reservationId === reservationId);
      if (!payment || payment.status !== "SUCCEEDED") throw new Error("Refundable payment not found.");
      const refund = await this.provider.createRefund({
        paymentIntent: payment.paymentIntentId,
        amount: payment.amount,
        currency: payment.currency,
        reservationId,
        reason,
      }, { idempotencyKey });
      payment.status = "REFUND_PENDING";
      this.audit.push({ action: "REFUND_REQUESTED", reservationId, refundId: refund.id, reason });
      return { refundId: refund.id, status: refund.status };
    });
  }

  reconcilePaidSession(session) {
    const event = {
      id: `reconcile_${session.id}`,
      type: "checkout.session.completed",
      data: { object: clone(session) },
    };
    if (this.inbox.has(event.id)) return { duplicate: true, eventId: event.id };
    const outcome = this._applyEvent(event);
    this.inbox.set(event.id, { id: event.id, type: event.type, status: "RECONCILED", outcome: outcome.code, event });
    return { duplicate: false, eventId: event.id, outcome: outcome.code };
  }

  getVerificationState(holdId) {
    const hold = this.holds.get(holdId);
    if (!hold) return { state: "NOT_FOUND", holdId };
    if (hold.paymentStatus === "MANUAL_REVIEW") return { state: "MANUAL_REVIEW", holdId, reference: hold.id };
    if (hold.paymentStatus === "FAILED") return { state: "PAYMENT_FAILED", holdId, reference: hold.id };
    if (hold.status === "CONSUMED") {
      const payment = [...this.payments.values()].find((candidate) => candidate.holdId === hold.id);
      if (payment?.status === "REFUNDED") return { state: "REFUNDED", holdId, reservationId: hold.reservationId };
      return { state: "CONFIRMED", holdId, reservationId: hold.reservationId };
    }
    if (hold.status === "EXPIRED") return { state: "HOLD_EXPIRED", holdId, reference: hold.id };
    return { state: "VERIFYING", holdId, reference: hold.id };
  }
}
