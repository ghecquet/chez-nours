import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';
import { openDatabase } from '../../spikes/m0/identity-local/src/database.mjs';
import { BookingDemoService } from '../../spikes/m0/identity-local/src/booking-demo-service.mjs';
import { assertLocalRuntime } from '../../spikes/m0/identity-local/src/runtime.mjs';
import { createStripeTestAdapter, STRIPE_API_VERSION } from '../../spikes/m0/identity-local/src/stripe-test-adapter.mjs';
import { StripeTestBookingService, STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL } from '../../spikes/m0/identity-local/src/stripe-test-booking-service.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const skeletonRoot = resolve(scriptDirectory, '..');
const repositoryRoot = resolve(skeletonRoot, '..');
const attemptId = process.argv[2];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId ?? '')) {
  throw new Error('usage: node --env-file-if-exists=.env.local scripts/stripe-test-reconcile.mjs <attempt-id>');
}
const runtime = assertLocalRuntime({ ...process.env, AUTH_PORT: process.env.AUTH_PORT ?? '4396' });
const expectedOrigin = `http://${runtime.host}:${runtime.port}`;
const secretKey = String(process.env.STRIPE_SECRET_KEY ?? '').trim();
const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET ?? '').trim();
if (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(secretKey)
  || !/^whsec_[A-Za-z0-9]+$/.test(webhookSecret)
  || process.env.STRIPE_ACCOUNT_MODE !== 'test'
  || process.env.STRIPE_TEST_ACCOUNT_CONFIRMED !== 'true'
  || process.env.STRIPE_RETURN_BASE_URL !== expectedOrigin) {
  throw new Error('explicit Stripe test configuration for this loopback preview is required');
}

const db = openDatabase(
  resolve(skeletonRoot, 'server/.tmp/identity.sqlite'),
  resolve(repositoryRoot, 'spikes/m0/identity-local/migrations'),
);
try {
  const row = db.prepare('SELECT attempt_id, status, checkout_expires_at FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId);
  if (!row) throw new Error('attempt not found');
  if (row.status !== 'CREATING' || Number(row.checkout_expires_at) > Date.now()) {
    throw new Error('attempt must be CREATING with an elapsed Checkout expiry');
  }
  const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  const stripeAdapter = createStripeTestAdapter({ stripe, secretKey, webhookSecret, returnBaseUrl: expectedOrigin });
  const syntheticCustomerId = db.prepare('SELECT id FROM customers WHERE normalized_email = ? AND role = ? AND status = ?')
    .get(STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL, 'customer', 'ACTIVE')?.id;
  const service = new StripeTestBookingService({
    db,
    bookingDemoService: new BookingDemoService({ db }),
    stripeAdapter,
    syntheticCustomerId,
  });
  console.log(JSON.stringify(await service.reconcileExpiredCreatingAttempt(attemptId)));
} finally {
  db.close();
}
