import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { BookingDemoService } from '../src/booking-demo-service.mjs';
import { M7ChannelBookingService } from '../src/m7-channel-booking-service.mjs';
import { claimPendingChannelCommands, completeChannelCommandOutbox, getChannelCommand } from '../src/m7-channel-command-store.mjs';
import { runCreateBlockCommand } from '../src/m7-provider-command-worker.mjs';
import { startProviderStripeSaga } from '../src/m7-provider-stripe-saga.mjs';

test('durable provider block reaches observed state before Stripe test Checkout', async () => {
  const f = fixture();
  const booking = new BookingDemoService({ db: f.db });
  const flow = booking.createFlow();
  const quote = booking.createQuote(flow.flowId, { checkIn: '2027-06-11', checkOut: '2027-06-14', guestCount: 2 });
  const hold = booking.createHold(flow.flowId, quote.quoteId, 'm7-integration-hold');
  const channel = new M7ChannelBookingService({ db: f.db, bookingDemoService: booking, propertyId: '365750', roomId: '753106' });
  const planned = channel.prepareProviderBlock(flow.flowId, hold.holdId);
  const [outbox] = claimPendingChannelCommands(f.db, { now: '2027-06-01T12:00:00Z' });
  assert.equal(outbox.commandId, planned.command.commandId);

  let providerCreates = 0;
  let checkoutCalls = 0;
  const provider = {
    async createBooking(command) {
      providerCreates += 1;
      assert.equal(command.commandId, planned.command.providerReference);
      return { state: 'provider_acknowledged' };
    },
    async findBookingByReference(reference) {
      return {
        state: 'found', bookingId: 992501, commandId: reference, roomId: '753106',
        arrival: '2027-06-11', departure: '2027-06-14', status: 'confirmed',
      };
    },
  };
  const workerResult = await runCreateBlockCommand({
    commandService: channel.commands,
    command: planned.command,
    provider,
    reconcileOccupied: async ({ command, providerBookingId }) => {
      assert.equal(command.commandId, planned.command.commandId);
      assert.equal(providerBookingId, '992501');
      return { state: 'reconciled', phase: 'occupied' };
    },
  });
  assert.equal(workerResult.command.state, 'OBSERVED');
  completeChannelCommandOutbox(f.db, outbox.outboxId, { now: '2027-06-01T12:00:01Z' });
  assert.equal(getChannelCommand(f.db, planned.command.commandId).state, 'OBSERVED');

  const checkout = await startProviderStripeSaga({
    flowId: flow.flowId,
    holdId: hold.holdId,
    channelCommand: getChannelCommand(f.db, planned.command.commandId),
    reconciliation: { state: 'reconciled', phase: 'occupied' },
    stripeBookingService: {
      async startCheckout(flowId, holdId) {
        checkoutCalls += 1;
        assert.equal(flowId, flow.flowId);
        assert.equal(holdId, hold.holdId);
        return { sessionId: 'cs_test_m7_integration' };
      },
    },
  });
  assert.deepEqual(checkout, { state: 'checkout_created', result: { sessionId: 'cs_test_m7_integration' } });
  assert.equal(providerCreates, 1);
  assert.equal(checkoutCalls, 1);
  f.close();
});
