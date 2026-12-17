export class FakeStripeProvider {
  constructor() {
    this.sessions = new Map();
    this.refunds = new Map();
    this.sessionCounter = 0;
    this.refundCounter = 0;
  }

  async createCheckoutSession(input, { idempotencyKey }) {
    const existing = [...this.sessions.values()].find((session) => session.idempotencyKey === idempotencyKey);
    if (existing) return structuredClone(existing);
    const id = `cs_test_spike_${String(++this.sessionCounter).padStart(3, "0")}`;
    const session = {
      id,
      object: "checkout.session",
      url: `https://checkout.stripe.test.invalid/${id}`,
      mode: "payment",
      payment_status: "unpaid",
      amount_total: input.amountTotal,
      currency: input.currency.toLowerCase(),
      payment_intent: `pi_test_spike_${String(this.sessionCounter).padStart(3, "0")}`,
      metadata: structuredClone(input.metadata),
      idempotencyKey,
    };
    this.sessions.set(id, session);
    return structuredClone(session);
  }

  async retrieveCheckoutSession(id) {
    const session = this.sessions.get(id);
    if (!session) throw new Error("Provider session not found.");
    return structuredClone(session);
  }

  markSessionPaid(id, overrides = {}) {
    const session = this.sessions.get(id);
    if (!session) throw new Error("Provider session not found.");
    Object.assign(session, { payment_status: "paid" }, structuredClone(overrides));
    return structuredClone(session);
  }

  async createRefund(input, { idempotencyKey }) {
    const existing = [...this.refunds.values()].find((refund) => refund.idempotencyKey === idempotencyKey);
    if (existing) return structuredClone(existing);
    const refund = {
      id: `re_test_spike_${String(++this.refundCounter).padStart(3, "0")}`,
      object: "refund",
      status: "pending",
      amount: input.amount,
      currency: input.currency.toLowerCase(),
      payment_intent: input.paymentIntent,
      metadata: { reservation_id: input.reservationId },
      reason: input.reason,
      idempotencyKey,
    };
    this.refunds.set(refund.id, refund);
    return structuredClone(refund);
  }
}
