import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { fixture } from '../../spikes/m0/identity-local/test/helpers.mjs';
import { BookingDemoService } from '../../spikes/m0/identity-local/src/booking-demo-service.mjs';
import {
  createStripeTestAdapter,
  STRIPE_API_VERSION,
} from '../../spikes/m0/identity-local/src/stripe-test-adapter.mjs';
import { StripeTestBookingError, StripeTestBookingService } from '../../spikes/m0/identity-local/src/stripe-test-booking-service.mjs';

const secretKey = 'sk_test_12345678901234567890';
const webhookSecret = 'whsec_12345678901234567890123456789012';

function setup({ sessionTransform = (session) => session } = {}) {
  const f = fixture();
  const syntheticCustomerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?')
    .get('camille.chez-nours@example.com').id;
  const booking = new BookingDemoService({ db: f.db, now: () => f.clock.value });
  const sessions = new Map();
  let createCalls = 0;
  let failNextCreate = false;
  let reconciliationSessions = [];
  let failReconciliation = false;
  const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  stripe.checkout.sessions.create = async (params, options) => {
    createCalls += 1;
    if (failNextCreate) {
      failNextCreate = false;
      throw new Error('synthetic transport error');
    }
    const id = `cs_test_session${String(createCalls).padStart(4, '0')}`;
    const base = {
      id,
      livemode: false,
      mode: 'payment',
      client_reference_id: params.client_reference_id,
      currency: 'eur',
      amount_total: params.line_items.reduce((sum, item) => sum + item.price_data.unit_amount * item.quantity, 0),
      payment_method_types: ['card'],
      metadata: params.metadata,
      status: 'complete',
      payment_status: 'paid',
      payment_intent: { id: `pi_test_payment${String(createCalls).padStart(4, '0')}` },
      expires_at: params.expires_at,
    };
    sessions.set(id, sessionTransform(base));
    return {
      id, url: `https://checkout.stripe.com/c/pay/${id}`, livemode: false,
      expires_at: params.expires_at, idempotencyKey: options.idempotencyKey,
    };
  };
  stripe.checkout.sessions.retrieve = async (id) => sessions.get(id);
  stripe.checkout.sessions.list = async () => {
    if (failReconciliation) throw new Error('synthetic Stripe list failure');
    return { data: reconciliationSessions, has_more: false };
  };
  const adapter = createStripeTestAdapter({
    stripe,
    secretKey,
    webhookSecret,
    returnBaseUrl: 'http://127.0.0.1:4396',
    now: () => f.clock.value,
  });
  const service = new StripeTestBookingService({
    db: f.db,
    bookingDemoService: booking,
    stripeAdapter: adapter,
    syntheticCustomerId,
    now: () => f.clock.value,
  });

  function createHold({ checkIn = '2028-02-18', checkOut = '2028-02-20', bookerEmail = null, key = `hold-${Math.random().toString(16).slice(2, 10)}` } = {}) {
    const flow = booking.createFlow({ bookerEmail });
    const quote = booking.createQuote(flow.flowId, { checkIn, checkOut, guestCount: 2 });
    const hold = booking.createHold(flow.flowId, quote.quoteId, key);
    return { flowId: flow.flowId, holdId: hold.holdId, quoteId: quote.quoteId };
  }
  function signedEvent({ id = `evt_test${Math.random().toString(16).slice(2, 10)}`, type, object }) {
    const payload = JSON.stringify({
      id,
      type,
      livemode: false,
      created: Math.floor(f.clock.value / 1000),
      data: { object },
    });
    return {
      payload,
      signature: Stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret }),
    };
  }
  const baseCount = f.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n;
  return {
    f, db: f.db, booking, service, stripe, sessions, createHold, signedEvent, baseCount,
    get createCalls() { return createCalls; },
    set failNextCreate(value) { failNextCreate = value; },
    set reconciliationSessions(value) { reconciliationSessions = value; },
    set failReconciliation(value) { failReconciliation = value; },
    close() { f.close(); },
  };
}

test('persists one stable Checkout attempt before provider calls and reuses it after an ambiguous API failure', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    s.failNextCreate = true;
    await assert.rejects(s.service.startCheckout(hold.flowId, hold.holdId), /synthetic transport error/);
    const stored = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    assert.equal(stored.status, 'CREATING');
    assert.match(stored.idempotency_key, /^cn_m1_[A-Za-z0-9_-]{16,180}$/);
    const originalExpiry = stored.checkout_expires_at;
    s.f.clock.value += 5 * 60_000;
    const retry = await s.service.startCheckout(hold.flowId, hold.holdId);
    assert.equal(retry.status, 'OPEN');
    assert.match(retry.checkoutUrl, /^https:\/\/checkout\.stripe\.com\//);
    assert.equal(retry.checkoutExpiresAt, new Date(originalExpiry).toISOString());
    const replay = await s.service.startCheckout(hold.flowId, hold.holdId);
    assert.equal(replay.attemptId, retry.attemptId);
    assert.equal(replay.checkoutUrl, retry.checkoutUrl);
    assert.equal(s.createCalls, 2);
  } finally { s.close(); }
});

test('rebases a CREATING expiry once after Stripe definitively rejects a stale expires_at', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    s.failNextCreate = true;
    await assert.rejects(s.service.startCheckout(hold.flowId, hold.holdId), /synthetic transport error/);
    const original = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    const idempotencyKeys = [];
    const expiries = [];
    let providerCalls = 0;
    s.f.clock.value += 26 * 60_000;
    s.stripe.checkout.sessions.create = async (params, options) => {
      providerCalls += 1;
      idempotencyKeys.push(options.idempotencyKey);
      expiries.push(params.expires_at);
      if (providerCalls === 1) {
        const error = new Error('Stripe requires expires_at to be at least 30 minutes after creation');
        error.type = 'StripeInvalidRequestError';
        error.statusCode = 400;
        error.param = 'expires_at';
        throw error;
      }
      return {
        id: 'cs_test_recovered',
        url: 'https://checkout.stripe.com/c/pay/cs_test_recovered',
        livemode: false,
        expires_at: params.expires_at,
      };
    };

    const result = await s.service.startCheckout(hold.flowId, hold.holdId);
    const recovered = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    const extension = s.db.prepare('SELECT * FROM m1_stripe_test_hold_extensions WHERE hold_id = ?').get(hold.holdId);
    assert.equal(result.status, 'OPEN');
    assert.equal(result.attemptId, original.attempt_id);
    assert.equal(idempotencyKeys[0], original.idempotency_key);
    assert.equal(idempotencyKeys[1], original.idempotency_key);
    assert.ok(expiries[0] * 1000 < s.f.clock.value + 30 * 60_000);
    assert.ok(expiries[1] * 1000 >= s.f.clock.value + 30 * 60_000);
    assert.equal(recovered.expiry_rebase_count, 1);
    assert.equal(recovered.checkout_expires_at, expiries[1] * 1000);
    assert.equal(extension.checkout_expires_at, recovered.checkout_expires_at);
    assert.equal(extension.claims_until, recovered.checkout_expires_at + 60_000);
    assert.equal(providerCalls, 2);
  } finally { s.close(); }
});

test('reconciles an expired CREATING attempt with a complete empty Stripe search and releases its claim', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    s.failNextCreate = true;
    await assert.rejects(s.service.startCheckout(hold.flowId, hold.holdId), /synthetic transport error/);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    s.f.clock.value = attempt.checkout_expires_at + 60_001;
    const result = await s.service.reconcileExpiredCreatingAttempt(attempt.attempt_id);
    assert.equal(result.status, 'EXPIRED');
    assert.equal(result.reasonCode, 'STRIPE_NO_SESSION_CREATED');
    assert.equal(s.db.prepare('SELECT status FROM booking_demo_holds WHERE hold_id = ?').get(hold.holdId).status, 'EXPIRED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 0);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_owner_exceptions WHERE attempt_id = ?').get(attempt.attempt_id).n, 0);
  } finally { s.close(); }
});

test('reconciliation sends any matching Stripe session to manual review and preserves inventory claims', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    s.failNextCreate = true;
    await assert.rejects(s.service.startCheckout(hold.flowId, hold.holdId), /synthetic transport error/);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    s.f.clock.value = attempt.checkout_expires_at + 60_001;
    s.reconciliationSessions = [{ id: 'cs_test_found', livemode: false, status: 'expired', payment_status: 'unpaid', created: Math.floor(attempt.created_at / 1000), metadata: { attempt_id: attempt.attempt_id } }];
    const result = await s.service.reconcileExpiredCreatingAttempt(attempt.attempt_id);
    assert.equal(result.status, 'MANUAL_REVIEW');
    assert.equal(result.reasonCode, 'STRIPE_SESSION_FOUND_DURING_RECONCILIATION');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 2);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_owner_exceptions WHERE attempt_id = ? AND status = \'OPEN\'').get(attempt.attempt_id).n, 1);
  } finally { s.close(); }
});

test('owner review closes only an unlinked Stripe event and leaves payment and inventory facts unchanged', async () => {
  const s = setup();
  try {
    const beforeReservations = s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n;
    const beforePayments = s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_attempts WHERE status = \'PAYMENT_VERIFIED\'').get().n;
    const { payload, signature } = s.signedEvent({
      id: 'evt_test_unlinked_review',
      type: 'checkout.session.expired',
      object: { id: 'cs_test_unlinked_review', object: 'checkout.session', status: 'expired', payment_status: 'unpaid', metadata: {} },
    });
    await s.service.ingestWebhook(payload, signature);
    const exception = s.service.ownerOperationsSnapshot().stripeTestExceptions[0];
    const ownerId = s.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('owner.chez-nours@example.com').id;
    assert.throws(() => s.service.reviewUnlinkedEventException(exception.exceptionId, ownerId, 'short'), (error) => error.code === 'STRIPE_EXCEPTION_REVIEW_NOTE_INVALID');
    const resolved = s.service.reviewUnlinkedEventException(exception.exceptionId, ownerId, 'Reviewed test event; no local checkout matched.');
    assert.equal(resolved.status, 'RESOLVED');
    assert.equal(resolved.paymentStateChanged, false);
    assert.equal(resolved.inventoryStateChanged, false);
    assert.equal(s.db.prepare('SELECT processing_state FROM m1_stripe_test_event_inbox WHERE event_id = ?').get('evt_test_unlinked_review').processing_state, 'MANUAL_REVIEW');
    assert.equal(s.db.prepare('SELECT status FROM m1_stripe_test_owner_exceptions WHERE exception_id = ?').get(exception.exceptionId).status, 'RESOLVED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_exception_reviews WHERE exception_id = ? AND owner_customer_id = ?').get(exception.exceptionId, ownerId).n, 1);
    assert.equal(s.service.ownerOperationsSnapshot().stripeTestExceptions.length, 0);
    assert.equal(s.service.ownerOperationsSnapshot().reviewedStripeTestExceptions[0].reviewNote, 'Reviewed test event; no local checkout matched.');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, beforeReservations);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_attempts WHERE status = \'PAYMENT_VERIFIED\'').get().n, beforePayments);
    assert.throws(() => s.service.reviewUnlinkedEventException(exception.exceptionId, ownerId, 'Reviewed test event; no local checkout matched.'), (error) => error.code === 'STRIPE_EXCEPTION_NOT_OPEN');

    const paidEvent = s.signedEvent({
      id: 'evt_test_unlinked_paid_review',
      type: 'checkout.session.completed',
      object: { id: 'cs_test_unlinked_paid_review', object: 'checkout.session', status: 'complete', payment_status: 'paid', metadata: {} },
    });
    await s.service.ingestWebhook(paidEvent.payload, paidEvent.signature);
    const paidException = s.service.ownerOperationsSnapshot().stripeTestExceptions.find((item) => item.eventId === 'evt_test_unlinked_paid_review');
    assert.equal(paidException.exceptionCode, 'STRIPE_EVENT_UNLINKED_REQUIRES_RECONCILIATION');
    assert.throws(
      () => s.service.reviewUnlinkedEventException(paidException.exceptionId, ownerId, 'Reviewed this paid event without reconciliation.'),
      (error) => error.code === 'STRIPE_EXCEPTION_REQUIRES_SPECIALIST_RECONCILIATION',
    );
    assert.equal(s.db.prepare('SELECT status FROM m1_stripe_test_owner_exceptions WHERE exception_id = ?').get(paidException.exceptionId).status, 'OPEN');
    assert.equal(s.service.ownerOperationsSnapshot().stripeTestExceptions.length, 1);

    const inconsistentExpiry = s.signedEvent({
      id: 'evt_test_unlinked_paid_expiry',
      type: 'checkout.session.expired',
      object: { id: 'cs_test_unlinked_paid_expiry', object: 'checkout.session', status: 'expired', payment_status: 'paid', metadata: {} },
    });
    await s.service.ingestWebhook(inconsistentExpiry.payload, inconsistentExpiry.signature);
    const inconsistentException = s.service.ownerOperationsSnapshot().stripeTestExceptions.find((item) => item.eventId === 'evt_test_unlinked_paid_expiry');
    assert.equal(inconsistentException.exceptionCode, 'STRIPE_EVENT_UNLINKED_REQUIRES_RECONCILIATION');
    assert.throws(
      () => s.service.reviewUnlinkedEventException(inconsistentException.exceptionId, ownerId, 'Reviewed inconsistent paid expiry state.'),
      (error) => error.code === 'STRIPE_EXCEPTION_REQUIRES_SPECIALIST_RECONCILIATION',
    );
    assert.equal(s.service.ownerOperationsSnapshot().stripeTestExceptions.length, 2);
  } finally { s.close(); }
});

test('controlled Stripe listing outage preserves claims and recovers safely when the provider returns', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    s.failNextCreate = true;
    await assert.rejects(s.service.startCheckout(hold.flowId, hold.holdId), /synthetic transport error/);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE hold_id = ?').get(hold.holdId);
    await assert.rejects(s.service.reconcileExpiredCreatingAttempt(attempt.attempt_id), (error) => error.code === 'STRIPE_ATTEMPT_NOT_ELIGIBLE_FOR_RECONCILIATION');
    s.f.clock.value = attempt.checkout_expires_at + 60_001;
    s.failReconciliation = true;
    await assert.rejects(s.service.reconcileExpiredCreatingAttempt(attempt.attempt_id), /synthetic Stripe list failure/);
    assert.equal(s.db.prepare('SELECT status FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attempt.attempt_id).status, 'CREATING');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 2);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_owner_exceptions WHERE attempt_id = ?').get(attempt.attempt_id).n, 0);

    s.failReconciliation = false;
    s.reconciliationSessions = [];
    const recovered = await s.service.reconcileExpiredCreatingAttempt(attempt.attempt_id);
    assert.equal(recovered.status, 'EXPIRED');
    assert.equal(recovered.reasonCode, 'STRIPE_NO_SESSION_CREATED');
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'EXPIRED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 0);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_owner_exceptions WHERE attempt_id = ?').get(attempt.attempt_id).n, 0);
  } finally { s.close(); }
});

test('keeps inventory claimed through the exact Stripe Checkout expiry and releases only after its expiry event', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const checkout = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(checkout.attemptId);
    const extension = s.db.prepare('SELECT * FROM m1_stripe_test_hold_extensions WHERE hold_id = ?').get(hold.holdId);
    assert.ok(attempt.checkout_expires_at > s.f.clock.value + 30 * 60_000);
    assert.ok(extension.claims_until > attempt.checkout_expires_at);
    assert.ok(extension.claims_until > s.db.prepare('SELECT expires_at FROM booking_demo_holds WHERE hold_id = ?').get(hold.holdId).expires_at);

    s.f.clock.value = attempt.checkout_expires_at + 60_000;
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'ACTIVE');
    assert.throws(() => s.createHold({ key: 'late-stripe-overlap' }), (error) => error.code === 'DEMO_STAY_UNAVAILABLE');

    const session = s.sessions.get(attempt.stripe_session_id);
    const expired = s.signedEvent({
      id: 'evt_testcheckoutexpired01', type: 'checkout.session.expired',
      object: { object: 'checkout.session', id: session.id, client_reference_id: session.client_reference_id,
        metadata: session.metadata, payment_intent: session.payment_intent.id },
    });
    const applied = await s.service.ingestWebhook(expired.payload, expired.signature);
    assert.equal(applied.processingState, 'APPLIED');
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'EXPIRED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 0);

    const nextFlow = s.booking.createFlow();
    const nextQuote = s.booking.createQuote(nextFlow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 2 });
    const replacement = s.booking.createHold(nextFlow.flowId, nextQuote.quoteId, 'replacement-after-stripe-expiry');
    assert.notEqual(replacement.holdId, hold.holdId);
  } finally { s.close(); }
});

test('a signed Checkout expiry releases a hold after a late failure moved the attempt to manual review', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const checkout = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(checkout.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    s.f.clock.value = attempt.checkout_expires_at + 1_000;

    const lateFailure = s.signedEvent({
      id: 'evt_testfailureaftercheckoutexpiry01', type: 'payment_intent.payment_failed',
      object: { id: session.payment_intent.id, object: 'payment_intent', metadata: session.metadata },
    });
    const review = await s.service.ingestWebhook(lateFailure.payload, lateFailure.signature);
    assert.equal(review.processingState, 'MANUAL_REVIEW');
    assert.equal(s.service.getAttemptStatus(checkout.attemptId).status, 'MANUAL_REVIEW');
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'ACTIVE');
    assert.ok(s.db.prepare('SELECT 1 FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId));

    const expired = s.signedEvent({
      id: 'evt_testmanualreviewcheckoutexpired01', type: 'checkout.session.expired',
      object: { object: 'checkout.session', id: session.id, client_reference_id: session.client_reference_id,
        metadata: session.metadata, payment_intent: session.payment_intent.id },
    });
    const result = await s.service.ingestWebhook(expired.payload, expired.signature);
    assert.equal(result.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(checkout.attemptId).status, 'EXPIRED');
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'EXPIRED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 0);
  } finally { s.close(); }
});

test('a verified payment before the Stripe session expiry can confirm after the original 30-minute hold timestamp', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const checkout = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(checkout.attemptId);
    const originalHoldExpiresAt = s.db.prepare('SELECT expires_at FROM booking_demo_holds WHERE hold_id = ?').get(hold.holdId).expires_at;
    s.f.clock.value = originalHoldExpiresAt + 1_000;
    assert.ok(s.f.clock.value < attempt.checkout_expires_at);
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'ACTIVE');

    const session = s.sessions.get(attempt.stripe_session_id);
    const failed = s.signedEvent({
      id: 'evt_testfailureafterholdclock01', type: 'payment_intent.payment_failed',
      object: { id: session.payment_intent.id, object: 'payment_intent', metadata: session.metadata },
    });
    const failedResult = await s.service.ingestWebhook(failed.payload, failed.signature);
    assert.equal(failedResult.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(checkout.attemptId).status, 'OPEN');
    assert.ok(s.db.prepare('SELECT 1 FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId));

    const completed = s.signedEvent({
      id: 'evt_testpaidafterholdclock01', type: 'checkout.session.completed',
      object: { object: 'checkout.session', id: session.id, client_reference_id: session.client_reference_id,
        metadata: session.metadata, payment_intent: session.payment_intent.id },
    });
    const result = await s.service.ingestWebhook(completed.payload, completed.signature);
    assert.equal(result.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(checkout.attemptId).status, 'PAYMENT_VERIFIED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount + 1);
  } finally { s.close(); }
});

test('only a verified canonical paid Checkout event creates one synthetic reservation', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const checkout = s.sessions.get(s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?')
      .get(created.attemptId).stripe_session_id);
    const event = {
      id: checkout.id,
      object: 'checkout.session',
      client_reference_id: checkout.client_reference_id,
      payment_intent: checkout.payment_intent.id,
      metadata: checkout.metadata,
    };
    const signed = s.signedEvent({ id: 'evt_testpaid0001', type: 'checkout.session.completed', object: event });
    const applied = await s.service.ingestWebhook(signed.payload, signed.signature);
    assert.equal(applied.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(created.attemptId).status, 'PAYMENT_VERIFIED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount + 1);
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'SIMULATED_SUCCEEDED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 0);

    const duplicate = await s.service.ingestWebhook(signed.payload, signed.signature);
    assert.equal(duplicate.duplicateEvent, true);
    const secondEvent = s.signedEvent({ id: 'evt_testpaid0002', type: 'checkout.session.completed', object: event });
    const duplicateEffect = await s.service.ingestWebhook(secondEvent.payload, secondEvent.signature);
    assert.equal(duplicateEffect.processingState, 'DUPLICATE_EFFECT');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount + 1);
  } finally { s.close(); }
});

test('verified paid booking links its synthetic email to a new local account only after payment, then OTP exposes its reservation', async () => {
  const s = setup();
  try {
    const email = 'new.guest@example.com';
    const hold = s.createHold({ bookerEmail: email });
    assert.equal(s.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get(email), undefined);
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    const event = s.signedEvent({
      id: 'evt_test_new_guest_paid_01', type: 'checkout.session.completed',
      object: { object: 'checkout.session', id: session.id, client_reference_id: session.client_reference_id,
        metadata: session.metadata, payment_intent: session.payment_intent.id },
    });
    const result = await s.service.ingestWebhook(event.payload, event.signature);
    assert.equal(result.processingState, 'APPLIED');
    const customer = s.db.prepare('SELECT id, role, status FROM customers WHERE normalized_email = ?').get(email);
    assert.equal(customer.role, 'customer');
    assert.equal(customer.status, 'ACTIVE');
    s.f.service.startOtp(email, '127.0.0.1');
    const otp = s.f.sink.latestFor(email).code;
    const login = s.f.service.verifyOtp(email, otp, { ipAddress: '127.0.0.1', deviceLabel: 'Test browser' });
    assert.ok(login.id);
    const sessionRow = s.f.service.authenticate(login.token);
    assert.equal(s.f.service.reservationHistory(sessionRow)[0].id, `reservation-m1-stripe-${created.attemptId}`);
  } finally { s.close(); }
});

test('booking flows reject real or malformed email addresses from the synthetic Stripe boundary', () => {
  const s = setup();
  try {
    assert.throws(() => s.booking.createFlow({ bookerEmail: 'guest@real-domain.fr' }), (error) => error.code === 'SYNTHETIC_EMAIL_REQUIRED');
    assert.throws(() => s.booking.createFlow({ bookerEmail: 'not an email@example.com' }), (error) => error.code === 'SYNTHETIC_EMAIL_REQUIRED');
    assert.throws(() => s.booking.createFlow({ bookerEmail: 'owner.chez-nours@example.com' }), (error) => error.code === 'SYNTHETIC_EMAIL_UNAVAILABLE');
  } finally { s.close(); }
});

test('expired unpaid Checkout does not create the synthetic guest account', async () => {
  const s = setup();
  try {
    const email = 'expired.guest@example.com';
    const hold = s.createHold({ bookerEmail: email });
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    const expired = s.signedEvent({
      id: 'evt_test_guest_expired_01', type: 'checkout.session.expired',
      object: { object: 'checkout.session', id: session.id, status: 'expired', payment_status: 'unpaid',
        client_reference_id: session.client_reference_id, metadata: session.metadata },
    });
    const result = await s.service.ingestWebhook(expired.payload, expired.signature);
    assert.equal(result.processingState, 'APPLIED');
    assert.equal(s.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get(email), undefined);
  } finally { s.close(); }
});

test('reservation ID collision rolls back a newly created synthetic customer before manual review', async () => {
  const s = setup();
  try {
    const email = 'collision.guest@example.com';
    const hold = s.createHold({ bookerEmail: email });
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    const reservationId = `reservation-m1-stripe-${created.attemptId}`;
    s.db.prepare(
      `INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(reservationId, s.service.syntheticCustomerId, JSON.stringify({ checkIn: '2030-01-01', checkOut: '2030-01-02', guestCount: 1 }), JSON.stringify({ currency: 'EUR', totalMinor: 100 }), s.f.clock.value);
    const paid = s.signedEvent({
      id: 'evt_test_guest_reservation_collision', type: 'checkout.session.completed',
      object: { object: 'checkout.session', id: session.id, client_reference_id: session.client_reference_id,
        metadata: session.metadata, payment_intent: session.payment_intent.id },
    });
    const result = await s.service.ingestWebhook(paid.payload, paid.signature);
    assert.equal(result.processingState, 'MANUAL_REVIEW');
    assert.equal(s.service.getAttemptStatus(created.attemptId).status, 'MANUAL_REVIEW');
    assert.equal(s.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get(email), undefined);
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE event_type = 'customer.synthetic_booking_created'").get().n, 0);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations WHERE id = ?').get(reservationId).n, 1);
  } finally { s.close(); }
});

test('a paid Checkout that conflicts with a confirmed reservation is held for manual recovery without confirming a double booking', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT * FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);

    // Simulate inventory becoming unavailable while the customer is in Checkout.
    s.db.prepare(
      `INSERT INTO reservations (id, primary_customer_id, itinerary_json, billing_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      'reservation_test_inventory_race', s.service.syntheticCustomerId,
      JSON.stringify({ checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 2 }),
      JSON.stringify({ currency: 'EUR', totalMinor: 74000 }), s.f.clock.value,
    );
    const reservationsBeforeEvent = s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n;
    const paid = s.signedEvent({
      id: 'evt_test_paid_inventory_race',
      type: 'checkout.session.completed',
      object: {
        id: session.id,
        object: 'checkout.session',
        client_reference_id: session.client_reference_id,
        payment_intent: session.payment_intent.id,
        metadata: session.metadata,
      },
    });

    const result = await s.service.ingestWebhook(paid.payload, paid.signature);

    assert.equal(result.processingState, 'MANUAL_REVIEW');
    assert.equal(result.reasonCode, 'STRIPE_INVENTORY_CONFLICT');
    assert.equal(s.service.getAttemptStatus(created.attemptId).status, 'MANUAL_REVIEW');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, reservationsBeforeEvent);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 2);
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'ACTIVE');
    assert.ok(s.db.prepare(
      `SELECT 1 FROM m1_stripe_test_owner_exceptions
       WHERE event_id = ? AND exception_code = 'STRIPE_INVENTORY_CONFLICT' AND status = 'OPEN'`,
    ).get('evt_test_paid_inventory_race'));
  } finally { s.close(); }
});

test('an in-progress Checkout keeps its original immutable quote and amount on retry', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const first = await s.service.startCheckout(hold.flowId, hold.holdId);
    const initialQuote = s.db.prepare('SELECT total_minor FROM booking_demo_quotes WHERE quote_id = ?').get(hold.quoteId);
    const sessionId = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?')
      .get(first.attemptId).stripe_session_id;
    const initialSession = s.sessions.get(sessionId);

    assert.throws(
      () => s.db.prepare('UPDATE booking_demo_quotes SET total_minor = total_minor + 100 WHERE quote_id = ?').run(hold.quoteId),
      /booking demo quotes are immutable/,
    );
    const retry = await s.service.startCheckout(hold.flowId, hold.holdId);

    assert.equal(retry.attemptId, first.attemptId);
    assert.equal(retry.checkoutUrl, first.checkoutUrl);
    assert.equal(s.createCalls, 1);
    assert.equal(s.db.prepare('SELECT total_minor FROM booking_demo_quotes WHERE quote_id = ?').get(hold.quoteId).total_minor, initialQuote.total_minor);
    assert.equal(initialSession.amount_total, initialQuote.total_minor);
  } finally { s.close(); }
});

test('completed event with an open unpaid canonical Checkout Session stays verifying and retains inventory', async () => {
  const s = setup({ sessionTransform: (session) => ({ ...session, status: 'open', payment_status: 'unpaid' }) });
  try {
    const hold = s.createHold();
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?')
      .get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    const signed = s.signedEvent({
      id: 'evt_testcompletedunpaid001', type: 'checkout.session.completed',
      object: {
        id: session.id, object: 'checkout.session', client_reference_id: session.client_reference_id,
        payment_intent: session.payment_intent.id, metadata: session.metadata,
      },
    });

    const result = await s.service.ingestWebhook(signed.payload, signed.signature);

    assert.equal(result.processingState, 'APPLIED');
    assert.equal(result.reasonCode, 'STRIPE_PAYMENT_NOT_FINAL');
    assert.equal(s.service.getAttemptStatus(created.attemptId).status, 'VERIFYING');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount);
    assert.equal(s.booking.getHold(hold.flowId, hold.holdId).status, 'ACTIVE');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(hold.holdId).n, 2);
  } finally { s.close(); }
});

test('bad signatures and unlinked or mismatched paid events never confirm', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const attempt = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId);
    const session = s.sessions.get(attempt.stripe_session_id);
    const event = {
      id: session.id, object: 'checkout.session', client_reference_id: session.client_reference_id,
      payment_intent: session.payment_intent.id, metadata: session.metadata,
    };
    const signed = s.signedEvent({ id: 'evt_testbadref001', type: 'checkout.session.completed', object: event });
    await assert.rejects(s.service.ingestWebhook(signed.payload, 't=1,v1=bad'), (error) => error.code === 'STRIPE_WEBHOOK_SIGNATURE_INVALID');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM m1_stripe_test_event_inbox').get().n, 0);

    const unlinked = s.signedEvent({
      id: 'evt_testunlinked01', type: 'checkout.session.completed',
      object: { ...event, id: 'cs_test_unknown0001', metadata: { ...session.metadata, attempt_id: '00000000-0000-4000-8000-000000000000' } },
    });
    const unlinkedResult = await s.service.ingestWebhook(unlinked.payload, unlinked.signature);
    assert.equal(unlinkedResult.processingState, 'MANUAL_REVIEW');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount);
  } finally { s.close(); }
});

test('failed card attempts remain retryable; session expiry releases only that hold', async () => {
  const s = setup();
  try {
    const failedHold = s.createHold({ key: 'failed-hold-key-01' });
    const failedAttempt = await s.service.startCheckout(failedHold.flowId, failedHold.holdId);
    const failedRow = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(failedAttempt.attemptId);
    const failedSession = s.sessions.get(failedRow.stripe_session_id);
    const paymentFailure = s.signedEvent({
      id: 'evt_testfailure001', type: 'payment_intent.payment_failed',
      object: { id: failedSession.payment_intent.id, object: 'payment_intent', metadata: failedSession.metadata },
    });
    const failureResult = await s.service.ingestWebhook(paymentFailure.payload, paymentFailure.signature);
    assert.equal(failureResult.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(failedAttempt.attemptId).status, 'OPEN');
    assert.ok(s.db.prepare('SELECT 1 FROM booking_demo_night_claims WHERE hold_id = ?').get(failedHold.holdId));

    const expiringHold = s.createHold({ checkIn: '2028-02-21', checkOut: '2028-02-23', key: 'expiry-hold-key-01' });
    const expiringAttempt = await s.service.startCheckout(expiringHold.flowId, expiringHold.holdId);
    const expiringRow = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(expiringAttempt.attemptId);
    const expiringSession = s.sessions.get(expiringRow.stripe_session_id);
    const expiredEvent = s.signedEvent({
      id: 'evt_testexpired001', type: 'checkout.session.expired',
      object: {
        id: expiringSession.id, object: 'checkout.session',
        client_reference_id: expiringSession.client_reference_id, metadata: expiringSession.metadata,
      },
    });
    const expiredResult = await s.service.ingestWebhook(expiredEvent.payload, expiredEvent.signature);
    assert.equal(expiredResult.processingState, 'APPLIED');
    assert.equal(s.service.getAttemptStatus(expiringAttempt.attemptId).status, 'EXPIRED');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(expiringHold.holdId).n, 0);
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE hold_id = ?').get(failedHold.holdId).n, 2);
  } finally { s.close(); }
});

test('refunds, disputes, and delayed payment methods become owner exceptions without reversing reservations', async () => {
  const s = setup();
  try {
    const hold = s.createHold();
    const created = await s.service.startCheckout(hold.flowId, hold.holdId);
    const sessionId = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(created.attemptId).stripe_session_id;
    const session = s.sessions.get(sessionId);
    const paid = s.signedEvent({
      id: 'evt_testpaidforrefund', type: 'checkout.session.completed',
      object: {
        id: session.id, object: 'checkout.session', client_reference_id: session.client_reference_id,
        payment_intent: session.payment_intent.id, metadata: session.metadata,
      },
    });
    await s.service.ingestWebhook(paid.payload, paid.signature);
    const refund = s.signedEvent({
      id: 'evt_testrefund0001', type: 'refund.created',
      object: { id: 're_test0001', object: 'refund', payment_intent: session.payment_intent.id },
    });
    const refunded = await s.service.ingestWebhook(refund.payload, refund.signature);
    assert.equal(refunded.processingState, 'MANUAL_REVIEW');
    assert.equal(s.service.getAttemptStatus(created.attemptId).status, 'MANUAL_REVIEW');
    assert.ok(s.db.prepare('SELECT 1 FROM m1_stripe_test_owner_exceptions WHERE event_id = ? AND status = \'OPEN\'').get('evt_testrefund0001'));
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount + 1);

    const delayedHold = s.createHold({ checkIn: '2028-02-21', checkOut: '2028-02-22', key: 'delayed-hold-key-01' });
    const delayedAttempt = await s.service.startCheckout(delayedHold.flowId, delayedHold.holdId);
    const delayedSessionId = s.db.prepare('SELECT stripe_session_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(delayedAttempt.attemptId).stripe_session_id;
    const delayedSession = s.sessions.get(delayedSessionId);
    const delayed = s.signedEvent({
      id: 'evt_testasync0001', type: 'checkout.session.async_payment_succeeded',
      object: {
        id: delayedSession.id, object: 'checkout.session', client_reference_id: delayedSession.client_reference_id,
        metadata: delayedSession.metadata,
      },
    });
    const delayedResult = await s.service.ingestWebhook(delayed.payload, delayed.signature);
    assert.equal(delayedResult.processingState, 'MANUAL_REVIEW');
    assert.equal(s.service.getAttemptStatus(delayedAttempt.attemptId).status, 'MANUAL_REVIEW');
    assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, s.baseCount + 1);
  } finally { s.close(); }
});
