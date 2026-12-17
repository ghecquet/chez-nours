import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { StripeLifecycleHarness } from "../src/domain.mjs";
import { FakeStripeProvider } from "../src/provider.mjs";
import { signStripePayload, verifyStripeSignature } from "../src/signature.mjs";

const SECRET = "whsec_local_spike_not_a_provider_secret";
const FIXED_NOW = "2026-10-29T10:05:00.000Z";

async function fixture(name) {
  return JSON.parse(await readFile(new URL(`../fixtures/${name}`, import.meta.url), "utf8"));
}

async function setup() {
  const clock = { value: new Date(FIXED_NOW) };
  const provider = new FakeStripeProvider();
  const harness = new StripeLifecycleHarness({ provider, webhookSecret: SECRET, now: () => new Date(clock.value) });
  harness.seedFrozenHold(await fixture("frozen-quote.json"), await fixture("active-hold.json"));
  return { harness, provider, clock };
}

async function createCheckout(harness) {
  return harness.createCheckoutSession({ holdId: "hold_spike_001", idempotencyKey: "checkout-key-001" });
}

async function deliver(harness, event, timestamp = 1_793_268_300) {
  const raw = JSON.stringify(event);
  return harness.receiveWebhook(raw, signStripePayload(raw, SECRET, timestamp), { nowSeconds: timestamp });
}

test("server creates one Checkout boundary from the frozen quote and idempotency key", async () => {
  const { harness, provider } = await setup();
  const first = await createCheckout(harness);
  const second = await createCheckout(harness);
  assert.deepEqual(second, first);
  assert.equal(provider.sessions.size, 1);
  const session = provider.sessions.get(first.id);
  assert.equal(session.amount_total, 128000);
  assert.equal(session.currency, "eur");
  assert.deepEqual(session.metadata, { hold_id: "hold_spike_001", quote_id: "quote_spike_001" });
  assert.equal(harness.quotes.get("quote_spike_001").termsVersion, "terms-spike-v1");
});

test("raw Stripe-style signatures reject altered payloads and stale timestamps", () => {
  const raw = '{"id":"evt_signature"}';
  const timestamp = 1_793_268_300;
  const header = signStripePayload(raw, SECRET, timestamp);
  assert.deepEqual(verifyStripeSignature(raw, header, SECRET, { nowSeconds: timestamp }), { timestamp });
  assert.throws(() => verifyStripeSignature(`${raw} `, header, SECRET, { nowSeconds: timestamp }), /verification failed/);
  assert.throws(() => verifyStripeSignature(raw, header, SECRET, { nowSeconds: timestamp + 301 }), /outside the tolerance/);
});

test("browser return remains VERIFYING until a trusted event confirms both payment and inventory", async () => {
  const { harness } = await setup();
  await createCheckout(harness);
  assert.equal(harness.getVerificationState("hold_spike_001").state, "VERIFYING");
  const outcome = await deliver(harness, await fixture("checkout-completed.json"));
  assert.equal(outcome.outcome, "RESERVATION_CONFIRMED");
  assert.deepEqual(harness.getVerificationState("hold_spike_001"), {
    state: "CONFIRMED",
    holdId: "hold_spike_001",
    reservationId: "reservation_hold_spike_001",
  });
  assert.equal(harness.reservations.size, 1);
});

test("duplicate and replayed completion events have one business effect", async () => {
  const { harness } = await setup();
  await createCheckout(harness);
  const event = await fixture("checkout-completed.json");
  await deliver(harness, event);
  const duplicate = await deliver(harness, event);
  assert.equal(duplicate.duplicate, true);
  const replay = structuredClone(event);
  replay.id = "evt_checkout_completed_replayed_with_new_id";
  const replayResult = await deliver(harness, replay);
  assert.equal(replayResult.outcome, "ALREADY_APPLIED");
  assert.equal(harness.reservations.size, 1);
  assert.equal(harness.audit.filter((item) => item.action === "RESERVATION_CONFIRMED").length, 1);
});

test("out-of-order refund waits for payment then reconciles after completion", async () => {
  const { harness } = await setup();
  await createCheckout(harness);
  const refund = await fixture("refund-updated.json");
  const deferred = await deliver(harness, refund);
  assert.equal(deferred.status, "DEFERRED");
  await deliver(harness, await fixture("checkout-completed.json"));
  assert.equal(harness.inbox.get(refund.id).status, "PROCESSED_AFTER_DEPENDENCY");
  assert.equal(harness.payments.get("pi_test_spike_001").status, "REFUNDED");
  assert.equal(harness.getVerificationState("hold_spike_001").state, "REFUNDED");
});

test("expired hold releases inventory and produces an accessible terminal contract state", async () => {
  const { harness, clock } = await setup();
  await createCheckout(harness);
  clock.value = new Date("2026-10-29T10:31:00.000Z");
  harness.expireDueHolds();
  assert.equal(harness.getVerificationState("hold_spike_001").state, "HOLD_EXPIRED");
  assert.equal(harness.allocations.size, 0);
  await assert.rejects(() => harness.createCheckoutSession({ holdId: "hold_spike_001", idempotencyKey: "new-key" }), /not active/);
});

test("late paid event confirms only when released inventory is still safe", async () => {
  const { harness, clock } = await setup();
  await createCheckout(harness);
  clock.value = new Date("2026-10-29T10:31:00.000Z");
  harness.expireDueHolds();
  const result = await deliver(harness, await fixture("checkout-completed.json"));
  assert.equal(result.outcome, "RESERVATION_CONFIRMED");
  assert.equal(harness.getVerificationState("hold_spike_001").state, "CONFIRMED");
});

test("late paid event with reallocated inventory opens manual review without double booking", async () => {
  const { harness, clock } = await setup();
  await createCheckout(harness);
  clock.value = new Date("2026-10-29T10:31:00.000Z");
  harness.expireDueHolds();
  harness.reallocateNightForTest("2027-02-11", "reservation_competing");
  const result = await deliver(harness, await fixture("checkout-completed.json"));
  assert.equal(result.outcome, "PAID_INVENTORY_CONFLICT");
  assert.equal(harness.getVerificationState("hold_spike_001").state, "MANUAL_REVIEW");
  assert.equal(harness.reservations.size, 0);
  assert.equal(harness.allocations.get("2027-02-11"), "reservation_competing");
});

test("amount, currency, or metadata mismatch fails into manual review", async () => {
  const { harness } = await setup();
  await createCheckout(harness);
  const event = await fixture("checkout-completed.json");
  event.id = "evt_mismatch";
  event.data.object.amount_total = 127999;
  const result = await deliver(harness, event);
  assert.equal(result.outcome, "PAYMENT_CONTRACT_MISMATCH");
  assert.equal(harness.getVerificationState("hold_spike_001").state, "MANUAL_REVIEW");
  assert.equal(harness.reservations.size, 0);
});

test("authorized refund command and provider event are idempotent and auditable", async () => {
  const { harness } = await setup();
  await createCheckout(harness);
  await deliver(harness, await fixture("checkout-completed.json"));
  const command = {
    reservationId: "reservation_hold_spike_001",
    reason: "owner_approved_cancellation",
    authorized: true,
    idempotencyKey: "refund-key-001",
  };
  const first = await harness.requestRefund(command);
  const second = await harness.requestRefund(command);
  assert.deepEqual(second, first);
  assert.equal(harness.provider.refunds.size, 1);
  await deliver(harness, await fixture("refund-updated.json"));
  assert.equal(harness.payments.get("pi_test_spike_001").status, "REFUNDED");
  assert.equal(harness.reservations.get("reservation_hold_spike_001").status, "CANCELLED");
});

test("reconciliation recovers a paid provider session when its webhook is missing", async () => {
  const { harness, provider } = await setup();
  const checkout = await createCheckout(harness);
  const session = provider.markSessionPaid(checkout.id);
  const first = harness.reconcilePaidSession(session);
  const second = harness.reconcilePaidSession(session);
  assert.equal(first.outcome, "RESERVATION_CONFIRMED");
  assert.equal(second.duplicate, true);
  assert.equal(harness.getVerificationState("hold_spike_001").state, "CONFIRMED");
});
