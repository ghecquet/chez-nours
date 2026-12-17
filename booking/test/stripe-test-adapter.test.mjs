import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import stripePackage from '../node_modules/stripe/package.json' with { type: 'json' };
import {
  createStripeTestAdapter,
  createStripeAdapter,
  resolveStripeWebhook,
  STRIPE_API_VERSION,
  STRIPE_SDK_VERSION,
  STRIPE_TEST_EVENTS,
  StripeTestAdapterError,
} from '../services/identity/src/stripe-test-adapter.mjs';

const secretKey = 'sk_test_12345678901234567890';
const webhookSecret = 'whsec_12345678901234567890123456789012';
const nowMs = 2_000_000_000_000;
const quote = {
  environment: 'SYNTHETIC_REVIEW_FIXTURE',
  quoteId: randomUUID(),
  flowId: randomUUID(),
  stay: { checkIn: '2028-02-18', checkOut: '2028-02-20' },
  guestCount: 2,
  currency: 'EUR',
  lineItems: [
    { label: 'Illustrative accommodation amount', amountMinor: 68_000, currency: 'EUR' },
    { label: 'Illustrative mandatory-fees amount', amountMinor: 6_000, currency: 'EUR' },
  ],
  totalMinor: 74_000,
  pricingVersion: 'm1-test-price-v1',
  terms: { version: 'm1-test-terms-v1', sha256: '1'.repeat(64) },
  houseRules: { version: 'm1-test-rules-v1', sha256: '2'.repeat(64) },
};
const hold = {
  environment: 'SYNTHETIC_REVIEW_FIXTURE',
  holdId: randomUUID(),
  flowId: quote.flowId,
  quote: { quoteId: quote.quoteId },
  status: 'ACTIVE',
  paymentStatus: 'PENDING',
  expiresAt: new Date(nowMs + 32 * 60_000).toISOString(),
};

function stripeClient(overrides = {}) {
  const sdk = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  sdk.checkout.sessions.create = overrides.create ?? (async (params) => ({
    id: 'cs_test_checkout001',
    url: 'https://checkout.stripe.com/c/pay/cs_test_checkout001',
    livemode: false,
    expires_at: params.expires_at,
  }));
  sdk.checkout.sessions.retrieve = overrides.retrieve ?? (async (id) => ({ id }));
  sdk.checkout.sessions.list = overrides.list ?? (async () => ({ data: [], has_more: false }));
  return sdk;
}

function adapter(overrides = {}, readNow = () => nowMs) {
  return createStripeTestAdapter({
    stripe: stripeClient(overrides),
    secretKey,
    webhookSecret,
    returnBaseUrl: 'http://127.0.0.1:4396',
    now: readNow,
  });
}

function signedEvent(event) {
  const payload = JSON.stringify(event);
  return {
    payload,
    signature: Stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret }),
  };
}

test('adapter pins the installed official Stripe SDK and API version', () => {
  assert.equal(stripePackage.version, STRIPE_SDK_VERSION);
  assert.equal(Stripe.API_VERSION, STRIPE_API_VERSION);
});

test('reconciliation lists every page in the attempt window and returns only exact metadata matches', async () => {
  const pages = [
    { data: [
      { id: 'cs_test_other', metadata: { attempt_id: randomUUID() }, livemode: false },
      { id: 'cs_test_first', metadata: { attempt_id: '11111111-1111-4111-8111-111111111111' }, livemode: false, status: 'expired', payment_status: 'unpaid', created: 1_900_000_000 },
    ], has_more: true },
    { data: [
      { id: 'cs_test_second', metadata: { attempt_id: '11111111-1111-4111-8111-111111111111' }, livemode: false, status: 'open', payment_status: 'unpaid', created: 1_900_000_001 },
    ], has_more: false },
  ];
  const calls = [];
  const stripeAdapter = adapter({ list: async (params) => {
    calls.push(params);
    return pages.shift();
  } });
  const matches = await stripeAdapter.listCheckoutSessionsByAttempt({
    attemptId: '11111111-1111-4111-8111-111111111111', createdAt: 1_900_000_000_500, expiresAt: 1_900_060_000_500,
  });
  assert.deepEqual(calls, [
    { created: { gte: 1_899_999_999, lte: 1_900_060_001 }, limit: 100 },
    { created: { gte: 1_899_999_999, lte: 1_900_060_001 }, limit: 100, starting_after: 'cs_test_first' },
  ]);
  assert.deepEqual(matches, [
    { id: 'cs_test_first', livemode: false, status: 'expired', paymentStatus: 'unpaid', created: 1_900_000_000 },
    { id: 'cs_test_second', livemode: false, status: 'open', paymentStatus: 'unpaid', created: 1_900_000_001 },
  ]);
  assert.equal(Object.hasOwn(matches[0], 'metadata'), false);
});

test('reconciliation rejects malformed pagination and propagates Stripe list failures', async () => {
  const attemptId = randomUUID();
  await assert.rejects(
    adapter({ list: async () => ({ data: [], has_more: true }) }).listCheckoutSessionsByAttempt({ attemptId, createdAt: nowMs, expiresAt: nowMs + 1_000 }),
    (error) => error.code === 'STRIPE_RECONCILIATION_PAGE_INVALID',
  );
  await assert.rejects(
    adapter({ list: async () => { throw new Error('synthetic list failure'); } }).listCheckoutSessionsByAttempt({ attemptId, createdAt: nowMs, expiresAt: nowMs + 1_000 }),
    /synthetic list failure/,
  );
});

test('adapter rejects live keys, bad webhook secrets, and non-loopback return bases', () => {
  const client = stripeClient();
  assert.throws(() => createStripeTestAdapter({
    stripe: client, secretKey: 'sk_live_123456789012345', webhookSecret, returnBaseUrl: 'http://127.0.0.1:4396',
  }), (error) => error instanceof StripeTestAdapterError && error.code === 'STRIPE_TEST_SECRET_REQUIRED');
  assert.throws(() => createStripeTestAdapter({
    stripe: client, secretKey, webhookSecret: 'whsec_', returnBaseUrl: 'http://127.0.0.1:4396',
  }), (error) => error.code === 'STRIPE_TEST_WEBHOOK_SECRET_REQUIRED');
  assert.throws(() => createStripeTestAdapter({
    stripe: client, secretKey, webhookSecret, returnBaseUrl: 'https://example.com/return',
  }), (error) => error.code === 'STRIPE_RETURN_URL_NOT_LOOPBACK');
  const liveSdk = new Stripe('sk_live_123456789012345', { apiVersion: STRIPE_API_VERSION });
  assert.throws(() => createStripeTestAdapter({
    stripe: liveSdk, secretKey, webhookSecret, returnBaseUrl: 'http://127.0.0.1:4396',
  }), (error) => error.code === 'STRIPE_CLIENT_KEY_MISMATCH');
  const wrongVersionSdk = new Stripe(secretKey, { apiVersion: '2025-09-30.clover' });
  assert.throws(() => createStripeTestAdapter({
    stripe: wrongVersionSdk, secretKey, webhookSecret, returnBaseUrl: 'http://127.0.0.1:4396',
  }), (error) => error.code === 'STRIPE_API_VERSION_MISMATCH');
});

test('creates a card-only Checkout Session from the frozen EUR quote and hold', async () => {
  let captured;
  const service = adapter({ create: async (params, options) => {
    captured = { params, options };
    return {
      id: 'cs_test_checkout001',
      url: 'https://checkout.stripe.com/c/pay/cs_test_checkout001',
      livemode: false,
      expires_at: params.expires_at,
    };
  } });
  const attemptId = randomUUID();
  const idempotencyKey = `cn_m1_${randomUUID().replaceAll('-', '')}`;
  const checkoutExpiresAt = new Date(nowMs + 30 * 60_000 + 15_000).toISOString();
  const result = await service.createCheckoutSession({ hold, quote, attemptId, idempotencyKey, checkoutExpiresAt });
  assert.equal(result.environment, 'M1_STRIPE_TEST');
  assert.equal(result.sessionId, 'cs_test_checkout001');
  assert.equal(captured.options.idempotencyKey, idempotencyKey);
  assert.equal(captured.params.mode, 'payment');
  assert.deepEqual(captured.params.allowed_payment_method_types, ['card']);
  assert.equal(captured.params.payment_method_types, undefined);
  assert.equal(captured.params.line_items.reduce((sum, item) => sum + item.price_data.unit_amount, 0), quote.totalMinor);
  assert.ok(captured.params.line_items.every((item) => item.price_data.currency === 'eur' && item.quantity === 1));
  assert.equal(captured.params.client_reference_id, hold.holdId);
  assert.equal(captured.params.success_url, `http://127.0.0.1:4396/payment/return?attempt=${attemptId}&session_id={CHECKOUT_SESSION_ID}`);
  assert.match(captured.params.cancel_url, /^http:\/\/127\.0\.0\.1:4396\/payment\/cancel\?attempt=/);
  assert.equal(captured.params.expires_at, Math.floor(Date.parse(checkoutExpiresAt) / 1000));
  assert.ok(captured.params.expires_at * 1000 < Date.parse(hold.expiresAt));
  assert.equal(captured.params.allow_promotion_codes, false);
  assert.equal(captured.params.metadata.environment, 'm1-test');
  assert.equal(captured.params.metadata.hold_id, hold.holdId);
  assert.equal(captured.params.metadata.quote_id, quote.quoteId);
  assert.equal(captured.params.metadata.attempt_id, attemptId);
  assert.equal(captured.params.payment_intent_data.metadata.quote_sha256, captured.params.metadata.quote_sha256);
  assert.equal(JSON.stringify(captured.params).includes('camille.chez-nours@example.com'), false);
});

test('replays an unchanged Checkout request with the same idempotency key as expiry approaches', async () => {
  let clock = nowMs;
  const captured = [];
  const idempotencyKey = `cn_m1_${randomUUID().replaceAll('-', '')}`;
  const attemptId = randomUUID();
  const checkoutExpiresAt = new Date(nowMs + 30 * 60_000 + 15_000).toISOString();
  const service = adapter({ create: async (params, options) => {
    captured.push({ params: structuredClone(params), idempotencyKey: options.idempotencyKey });
    return {
      id: 'cs_test_checkout001',
      url: 'https://checkout.stripe.com/c/pay/cs_test_checkout001',
      livemode: false,
      expires_at: params.expires_at,
    };
  } }, () => clock);
  const request = { hold, quote, attemptId, idempotencyKey, checkoutExpiresAt };
  await service.createCheckoutSession(request);
  clock += 25 * 60_000;
  await assert.rejects(service.createCheckoutSession(request), (error) =>
    error.code === 'STRIPE_CHECKOUT_EXPIRY_NOT_COVERED_BY_HOLD');
  await service.createCheckoutSession({ ...request, idempotentReplay: true });
  assert.equal(captured.length, 2);
  assert.deepEqual(captured[1], captured[0]);
});

test('does not create Checkout for an expired hold or inconsistent quote total', async () => {
  let createCalls = 0;
  const service = adapter({ create: async () => { createCalls += 1; throw new Error('unexpected'); } });
  const attemptId = randomUUID();
  const idempotencyKey = `cn_m1_${randomUUID().replaceAll('-', '')}`;
  await assert.rejects(service.createCheckoutSession({
    hold: { ...hold, expiresAt: new Date(nowMs - 1).toISOString() }, quote, attemptId, idempotencyKey,
  }), (error) => error.code === 'STRIPE_HOLD_EXPIRED');
  await assert.rejects(service.createCheckoutSession({
    hold,
    quote: { ...quote, totalMinor: quote.totalMinor + 1 },
    attemptId,
    idempotencyKey,
  }), (error) => error.code === 'STRIPE_QUOTE_TOTAL_MISMATCH');
  assert.equal(createCalls, 0);
});

test('verifies raw signatures with the official SDK and rejects altered or live events', () => {
  const service = adapter();
  const event = { id: 'evt_testcompleted01', type: 'checkout.session.completed', livemode: false, data: { object: {} } };
  const signed = signedEvent(event);
  const verified = service.verifyWebhook(signed.payload, signed.signature);
  assert.equal(verified.supported, true);
  assert.ok(STRIPE_TEST_EVENTS.includes(verified.event.type));
  assert.throws(() => service.verifyWebhook(`${signed.payload} `, signed.signature), (error) => error.code === 'STRIPE_WEBHOOK_SIGNATURE_INVALID');

  const live = signedEvent({ ...event, id: 'evt_testliveevent01', livemode: true });
  assert.throws(() => service.verifyWebhook(live.payload, live.signature), (error) => error.code === 'STRIPE_LIVE_EVENT_REJECTED');
});

test('signed delayed-payment events are classified unsupported and unknown events stay side-effect free', () => {
  const service = adapter();
  const delayed = signedEvent({ id: 'evt_testasyncpay01', type: 'checkout.session.async_payment_succeeded', livemode: false, data: { object: {} } });
  assert.deepEqual(
    (({ supported, reason }) => ({ supported, reason }))(service.verifyWebhook(delayed.payload, delayed.signature)),
    { supported: false, reason: 'UNSUPPORTED_PAYMENT_METHOD' },
  );
  const unknown = signedEvent({ id: 'evt_testunknown001', type: 'customer.created', livemode: false, data: { object: {} } });
  assert.equal(service.verifyWebhook(unknown.payload, unknown.signature).reason, 'UNSUPPORTED_EVENT_TYPE');
});

test('retrieved Checkout Session must match mode, card payment, frozen amount and all opaque references', async () => {
  let captured;
  const service = adapter({ create: async (params) => {
    captured = params;
    return { id: 'cs_test_checkout001', url: 'https://checkout.stripe.com/c/pay/cs_test_checkout001', livemode: false, expires_at: params.expires_at };
  } });
  const attemptId = randomUUID();
  const checkoutExpiresAt = new Date(nowMs + 30 * 60_000 + 15_000).toISOString();
  await service.createCheckoutSession({
    hold, quote, attemptId, checkoutExpiresAt, idempotencyKey: `cn_m1_${randomUUID().replaceAll('-', '')}`,
  });
  const session = {
    id: 'cs_test_checkout001',
    livemode: false,
    mode: 'payment',
    client_reference_id: hold.holdId,
    currency: 'eur',
    amount_total: quote.totalMinor,
    payment_method_types: ['card'],
    expires_at: captured.expires_at,
    metadata: captured.metadata,
    status: 'complete',
    payment_status: 'paid',
  };
  const result = service.validateRetrievedSession({ session, hold, quote, attemptId, checkoutExpiresAt });
  assert.deepEqual(result, { classification: 'PAYMENT_VERIFIED', reasonCodes: [] });
  assert.equal(service.validateRetrievedSession({
    session: { ...session, amount_total: session.amount_total - 1 }, hold, quote, attemptId,
  }).reasonCodes.includes('AMOUNT'), true);
  assert.deepEqual(service.validateRetrievedSession({
    session, hold: { ...hold, status: 'EXPIRED' }, quote, attemptId,
  }), { classification: 'MANUAL_REVIEW', reasonCodes: ['HOLD_CLOSED'] });
  assert.deepEqual(service.validateRetrievedSession({
    session: { ...session, status: 'open', payment_status: 'unpaid' }, hold, quote, attemptId,
  }), { classification: 'VERIFYING', reasonCodes: ['PAYMENT_NOT_PAID'] });
});

test('live adapter verifies paid sessions and rejects test credentials, events and altered payments', async () => {
  // Deliberately short, nonfunctional value for the mocked SDK.
  const liveKey = 'rk_live_fixture';
  const client = new Stripe(liveKey, { apiVersion: STRIPE_API_VERSION });
  let created;
  client.checkout.sessions.create = async params => {
    created = params;
    return { id: 'cs_live_fixture', url: 'https://checkout.stripe.com/c/pay/cs_live_fixture',
      livemode: true, expires_at: params.expires_at };
  };
  const options = { stripe: client, secretKey: liveKey, webhookSecret,
    accountMode: 'live', returnBaseUrl: 'https://chez-nours.com',
    allowedPublicOrigins: ['https://chez-nours.com'], now: () => nowMs, checkoutLabelSuffix: '' };
  const liveAdapter = createStripeAdapter(options);
  const liveQuote = { ...quote, environment: 'SMOOBU_LIVE' };
  const liveHold = { ...hold, environment: 'SMOOBU_LIVE', quote: liveQuote };
  const input = { quote: liveQuote, hold: liveHold, attemptId: randomUUID(),
    idempotencyKey: 'cn_live_smoobu_' + randomUUID(),
    checkoutExpiresAt: new Date(nowMs + 31 * 60_000).toISOString() };
  client.checkout.sessions.retrieve = async id => ({ id });
  assert.equal((await liveAdapter.retrieveCheckoutSession('cs_live_fixture')).id, 'cs_live_fixture');
  await assert.rejects(liveAdapter.retrieveCheckoutSession('cs_test_fixture'), { code: 'STRIPE_SESSION_ID_INVALID' });
  const result = await liveAdapter.createCheckoutSession(input);
  assert.equal(result.environment, 'STRIPE_LIVE');
  assert.equal(created.metadata.environment, 'chez-nours-live');
  const session = { id: result.sessionId, livemode: true, mode: 'payment',
    status: 'complete', payment_status: 'paid', currency: 'eur', amount_total: liveQuote.totalMinor,
    expires_at: created.expires_at, client_reference_id: liveHold.holdId,
    payment_method_types: ['card'], metadata: created.metadata,
    payment_intent: { livemode: true, status: 'succeeded', currency: 'eur',
      amount_received: liveQuote.totalMinor, metadata: { attempt_id: input.attemptId } } };
  assert.equal(liveAdapter.validateRetrievedSession({ ...input, session }).classification, 'PAYMENT_VERIFIED');
  assert.equal(liveAdapter.validateRetrievedSession({ ...input,
    session: { ...session, payment_intent: { ...session.payment_intent, amount_received: 1 } },
  }).classification, 'MANUAL_REVIEW');
  for (const livemode of [true, false]) {
    const { payload, signature } = signedEvent({ id: 'evt_live_fixture', type: 'checkout.session.completed', livemode });
    if (livemode) assert.equal(liveAdapter.verifyWebhook(payload, signature).supported, true);
    else assert.throws(() => liveAdapter.verifyWebhook(payload, signature), { code: 'STRIPE_TEST_EVENT_REJECTED' });
  }
  assert.throws(() => createStripeAdapter({ ...options, secretKey }), { code: 'STRIPE_TEST_SECRET_REQUIRED' });
  assert.throws(() => createStripeTestAdapter(options), { code: 'STRIPE_TEST_SECRET_REQUIRED' });
  await assert.rejects(liveAdapter.createCheckoutSession({ ...input, quote }), { code: 'STRIPE_QUOTE_INVALID' });
  client.checkout.sessions.create = async () => ({ ...session, livemode: false });
  await assert.rejects(liveAdapter.createCheckoutSession(input), { code: 'STRIPE_TEST_SESSION_INVALID' });
});

test('thin Checkout notifications resolve the canonical session after signature and mode verification', async () => {
  const reads = [];
  let canonical = { id: 'cs_test_checkout001', livemode: false, metadata: { attempt_id: randomUUID() } };
  const stripeAdapter = adapter({ retrieve: async id => { reads.push(id); return canonical; } });
  const notification = { id: 'evt_thin_fixture', object: 'v2.core.event', livemode: false,
    related_object: { id: canonical.id, type: 'checkout.session', url: 'https://untrusted.invalid/never-fetch' } };
  for (const type of ['completed', 'expired']) {
    const { payload, signature } = signedEvent({ ...notification, type: 'v1.checkout.session.' + type });
    const result = await resolveStripeWebhook(stripeAdapter, payload, signature);
    assert.equal(result.event.type, 'checkout.session.' + type);
    assert.equal(result.event.data.object, canonical);
  }
  assert.deepEqual(reads, [canonical.id, canonical.id]);
  const send = async (changes, signatureOverride) => {
    const { payload, signature } = signedEvent({ ...notification, type: 'v1.checkout.session.completed', ...changes });
    return resolveStripeWebhook(stripeAdapter, payload, signatureOverride ?? signature);
  };
  await assert.rejects(send({}, 'invalid'), { code: 'STRIPE_WEBHOOK_SIGNATURE_INVALID' });
  await assert.rejects(send({ livemode: true }), { code: 'STRIPE_LIVE_EVENT_REJECTED' });
  await assert.rejects(send({ related_object: { type: 'customer', id: 'cus_fixture' } }), { code: 'STRIPE_WEBHOOK_RELATED_OBJECT_INVALID' });
  await assert.rejects(send({ related_object: { type: 'checkout.session', id: 'cs_live_fixture' } }), { code: 'STRIPE_SESSION_ID_INVALID' });
  assert.equal(reads.length, 2);
  assert.equal((await send({ type: 'v1.customer.created' })).supported, false);
  assert.equal(reads.length, 2);
  canonical = { ...canonical, livemode: true };
  await assert.rejects(send({}), { code: 'STRIPE_WEBHOOK_SESSION_MISMATCH' });
});
