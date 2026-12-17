import test from 'node:test';
import assert from 'node:assert/strict';
import { startProviderGatedStripeCheckout } from '../src/provider-stripe-gate.mjs';

const command = { holdId: 'hold-1', state: 'OBSERVED', providerBookingId: '992001' };
const reconciliation = { state: 'reconciled', phase: 'occupied' };

test('creates Stripe Checkout only after provider observation and occupied reconciliation', async () => {
  const calls = [];
  const result = await startProviderGatedStripeCheckout({ flowId: 'flow-1', holdId: 'hold-1', channelCommand: command, reconciliation,
    stripeBookingService: { startCheckout: async (...args) => { calls.push(args); return { checkoutUrl: 'https://stripe.test/checkout' }; } } });
  assert.equal(result.state, 'checkout_created');
  assert.deepEqual(calls, [['flow-1', 'hold-1']]);
});

test('keeps Stripe closed when provider state is acknowledged but not observed/reconciled', async () => {
  let called = false;
  const result = await startProviderGatedStripeCheckout({ flowId: 'flow-1', holdId: 'hold-1', channelCommand: { ...command, state: 'ACKNOWLEDGED' }, reconciliation,
    stripeBookingService: { startCheckout: async () => { called = true; } } });
  assert.deepEqual(result, { state: 'closed', reason: 'provider_block_not_observed' });
  assert.equal(called, false);
  const mismatch = await startProviderGatedStripeCheckout({ flowId: 'flow-1', holdId: 'hold-1', channelCommand: command, reconciliation: { state: 'manual_review', phase: 'occupied' }, stripeBookingService: { startCheckout: async () => { called = true; } } });
  assert.deepEqual(mismatch, { state: 'closed', reason: 'provider_occupancy_not_reconciled' });
});

test('converts Stripe provider failure to manual review without claiming success', async () => {
  const result = await startProviderGatedStripeCheckout({ flowId: 'flow-1', holdId: 'hold-1', channelCommand: command, reconciliation,
    stripeBookingService: { startCheckout: async () => { const error = new Error('quota'); error.code = 'STRIPE_QUOTA'; throw error; } } });
  assert.deepEqual(result, { state: 'manual_review', reason: 'stripe_checkout_creation_failed', errorCode: 'STRIPE_QUOTA' });
});
