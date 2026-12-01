import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { ChannelCommandService } from '../src/m7-channel-command-service.mjs';
import { createChannelCommand } from '../src/m7-channel-command-store.mjs';
import { abortProviderStripeSaga, startProviderStripeSaga } from '../src/m7-provider-stripe-saga.mjs';

test('starts test Checkout only after the provider block is observed and reconciled', async () => {
  const result = await startProviderStripeSaga({ flowId: 'flow-1', holdId: 'hold-1', channelCommand: { holdId: 'hold-1', state: 'OBSERVED', providerBookingId: '992101' }, reconciliation: { state: 'reconciled', phase: 'occupied' }, stripeBookingService: { startCheckout: async () => ({ sessionId: 'cs_test_1' }) } });
  assert.deepEqual(result, { state: 'checkout_created', result: { sessionId: 'cs_test_1' } });
});

test('aborts a provider block after failed/expired Checkout and waits for released reconciliation', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const cancelCommand = createChannelCommand({ db: f.db, commandId: 'cmd-stripe-cancel', holdId: 'hold-stripe', operation: 'CANCEL_BLOCK', propertyId: '365750', roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', providerReference: 'chez-nours:cmd-stripe-cancel', providerBookingId: '992102' });
  const result = await abortProviderStripeSaga({ commandService: commands, cancelCommand, provider: {
    cancelBooking: async () => { throw new Error('response_lost'); },
    findBookingById: async (id) => ({ state: 'found', bookingId: id, status: 'cancelled' }),
  }, reconcileReleased: async () => ({ state: 'reconciled', phase: 'released' }) });
  assert.equal(result.state, 'provider_released');
  assert.equal(result.recoveredAfterCancelFailure, true);
  f.close();
});

test('keeps a failed release in manual review and does not reopen inventory', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const cancelCommand = createChannelCommand({ db: f.db, commandId: 'cmd-stripe-review', holdId: 'hold-stripe-review', operation: 'CANCEL_BLOCK', propertyId: '365750', roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', providerReference: 'chez-nours:cmd-stripe-review', providerBookingId: '992103' });
  const result = await abortProviderStripeSaga({ commandService: commands, cancelCommand, provider: { cancelBooking: async () => {}, findBookingById: async () => ({ state: 'found', bookingId: '992103', status: 'confirmed' }) }, reconcileReleased: async () => ({ state: 'manual_review', reason: 'availability_not_restored' }) });
  assert.deepEqual(result, { state: 'manual_review', reason: 'provider_cancel_not_observed' });
  f.close();
});
