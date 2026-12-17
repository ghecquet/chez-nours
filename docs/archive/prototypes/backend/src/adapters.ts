import type { CalendarImporter, Mailer, OwnerAuthenticator, PaymentGateway, UUID } from "./types.ts";

export class SystemClock { now(): Date { return new Date(); } }
export class RandomIds { next(): UUID { return crypto.randomUUID(); } }

export class FakePayments implements PaymentGateway {
  async createCheckout(input: { holdId: UUID; successUrl: string; cancelUrl: string; expiresAt: string }) {
    return { id: `cs_test_${input.holdId}`, url: `${input.successUrl}?fake_checkout=1&holdId=${input.holdId}` };
  }
  async verifyWebhook(rawBody: string, signature: string) {
    if (signature !== "test-signature") throw new Error("INVALID_SIGNATURE");
    const event = JSON.parse(rawBody);
    return { id: event.id, type: event.type, holdId: event.data?.object?.metadata?.holdId };
  }
}

export class FakeMailer implements Mailer {
  sent: Array<{ email: string; reservationId: UUID; token: string }> = [];
  async sendReservationLink(input: { email: string; reservationId: UUID; token: string }) { this.sent.push(input); }
}
export class NoopCalendarImporter implements CalendarImporter { async run(_propertyId: UUID) {} }
export class BearerOwnerAuth implements OwnerAuthenticator {
  async authenticate(request: Request) { return request.headers.get("authorization") === "Bearer owner-test-token"; }
}

export class StripePayments implements PaymentGateway {
  secret: string;
  webhookSecret: string;
  constructor(secret: string, webhookSecret: string) { this.secret = secret; this.webhookSecret = webhookSecret; }
  async createCheckout(input: { holdId: UUID; amount: { amount: number; currency: string }; successUrl: string; cancelUrl: string; expiresAt: string }) {
    if (!this.secret) throw new Error("PAYMENT_NOT_CONFIGURED");
    const form = new URLSearchParams({
      mode: "payment", success_url: input.successUrl, cancel_url: input.cancelUrl,
      "line_items[0][price_data][currency]": input.amount.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(input.amount.amount),
      "line_items[0][price_data][product_data][name]": "Séjour Chez Nours",
      "line_items[0][quantity]": "1", "metadata[holdId]": input.holdId,
      expires_at: String(Math.floor(new Date(input.expiresAt).getTime() / 1000))
    });
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/x-www-form-urlencoded" }, body: form });
    if (!response.ok) throw new Error("PAYMENT_PROVIDER_ERROR");
    const data = await response.json() as { id: string; url: string };
    return data;
  }
  async verifyWebhook(_rawBody: string, _signature: string): Promise<{ id: string; type: string; holdId?: UUID }> {
    // A production deployment must inject a Stripe SDK-compatible verifier that
    // validates the signed raw body. Refuse operation until then.
    throw new Error("WEBHOOK_VERIFIER_NOT_CONFIGURED");
  }
}
