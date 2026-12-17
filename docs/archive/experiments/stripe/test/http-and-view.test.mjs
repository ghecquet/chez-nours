import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { StripeLifecycleHarness } from "../src/domain.mjs";
import { FakeStripeProvider } from "../src/provider.mjs";
import { handleSpikeRequest } from "../src/server.mjs";
import { signStripePayload } from "../src/signature.mjs";
import { renderVerificationPage, verificationViewModel } from "../src/view.mjs";

const SECRET = "whsec_local_spike_not_a_provider_secret";

async function fixture(name) {
  return JSON.parse(await readFile(new URL(`../fixtures/${name}`, import.meta.url), "utf8"));
}

async function withHarness(operation) {
  const provider = new FakeStripeProvider();
  const harness = new StripeLifecycleHarness({
    provider,
    webhookSecret: SECRET,
    now: () => new Date("2026-10-29T10:05:00.000Z"),
  });
  harness.seedFrozenHold(await fixture("frozen-quote.json"), await fixture("active-hold.json"));
  await operation({ harness });
}

test("HTTP server creates Checkout while browser success query cannot confirm a booking", async () => {
  await withHarness(async ({ harness }) => {
    const checkoutResponse = await handleSpikeRequest({
      method: "POST",
      url: "/api/checkout-sessions",
      headers: { "idempotency-key": "http-checkout-key" },
      rawBody: Buffer.from(JSON.stringify({ holdId: "hold_spike_001" })),
    }, harness);
    assert.equal(checkoutResponse.status, 201);
    const checkout = JSON.parse(checkoutResponse.body);
    assert.match(checkout.url, /^https:\/\/checkout\.stripe\.test\.invalid\//);

    const browserReturn = await handleSpikeRequest({
      method: "GET",
      url: "/payment/return?holdId=hold_spike_001&locale=en&redirect_status=succeeded",
    }, harness);
    const html = browserReturn.body;
    assert.match(html, /data-state="VERIFYING"/);
    assert.match(html, /aria-live="polite"/);
    assert.equal(harness.reservations.size, 0);
  });
});

test("HTTP webhook verifies the untouched body and invalid signatures create no event", async () => {
  await withHarness(async ({ harness }) => {
    await handleSpikeRequest({
      method: "POST",
      url: "/api/checkout-sessions",
      headers: { "idempotency-key": "http-checkout-key" },
      rawBody: Buffer.from(JSON.stringify({ holdId: "hold_spike_001" })),
    }, harness);
    const event = await fixture("checkout-completed.json");
    const raw = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);
    const bad = await handleSpikeRequest({
      method: "POST",
      url: "/webhooks/stripe",
      headers: { "stripe-signature": signStripePayload(raw, "wrong-secret", timestamp) },
      rawBody: Buffer.from(raw),
    }, harness);
    assert.equal(bad.status, 400);
    assert.equal(harness.inbox.size, 0);

    const good = await handleSpikeRequest({
      method: "POST",
      url: "/webhooks/stripe",
      headers: { "stripe-signature": signStripePayload(raw, SECRET, timestamp) },
      rawBody: Buffer.from(raw),
    }, harness);
    assert.equal(good.status, 200);
    assert.equal(harness.getVerificationState("hold_spike_001").state, "CONFIRMED");
  });
});

test("all verification states expose textual, trilingual, non-color-only status semantics", () => {
  const states = ["VERIFYING", "CONFIRMED", "PAYMENT_FAILED", "HOLD_EXPIRED", "MANUAL_REVIEW", "REFUNDED", "NOT_FOUND"];
  for (const locale of ["fr", "en", "es"]) {
    for (const state of states) {
      const model = verificationViewModel({ state, reference: "safe-reference" }, locale);
      assert.equal(model.locale, locale);
      assert.ok(model.heading.length > 3);
      assert.ok(model.message.length > 10);
      assert.ok(["status", "alert"].includes(model.role));
      assert.ok(["polite", "assertive"].includes(model.ariaLive));
      const html = renderVerificationPage({ state, reference: "safe-reference" }, locale);
      assert.match(html, new RegExp(`<html lang="${locale}">`));
      assert.match(html, new RegExp(`data-state="${state}"`));
      assert.match(html, /aria-atomic="true"/);
      assert.match(html, /<h1>/);
      assert.doesNotMatch(html, /status=success|redirect_status/);
    }
  }
});

test("verification renderer escapes opaque references", () => {
  const html = renderVerificationPage({ state: "MANUAL_REVIEW", reference: '<script>alert("x")</script>' }, "en");
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});
