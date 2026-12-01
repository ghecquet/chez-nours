import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { M7ChannelBookingService } from '../src/m7-channel-booking-service.mjs';
import { BookingDemoService } from '../src/booking-demo-service.mjs';

test('links a local active hold to one durable provider intent without making a provider call', () => {
  const f = fixture();
  const holdService = new BookingDemoService({ db: f.db });
  const flow = holdService.createFlow();
  const quote = holdService.createQuote(flow.flowId, { checkIn: '2027-06-11', checkOut: '2027-06-14', guestCount: 2 });
  const hold = holdService.createHold(flow.flowId, quote.quoteId, 'hold-idempotency-1');
  const service = new M7ChannelBookingService({ db: f.db, bookingDemoService: holdService, propertyId: '365750', roomId: '753106' });
  const planned = service.prepareProviderBlock(flow.flowId, hold.holdId);
  assert.equal(planned.state, 'planned');
  assert.equal(planned.duplicate, false);
  assert.equal(planned.command.holdId, hold.holdId);
  assert.equal(planned.command.arrival, '2027-06-11');
  const replay = service.prepareProviderBlock(flow.flowId, hold.holdId);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.command.commandId, planned.command.commandId);
  assert.equal(service.pendingProviderWork().length, 0);
  f.close();
});

test('does not plan provider work for an expired or closed hold', () => {
  const f = fixture();
  const booking = new BookingDemoService({ db: f.db });
  const flow = booking.createFlow();
  const quote = booking.createQuote(flow.flowId, { checkIn: '2027-06-11', checkOut: '2027-06-14', guestCount: 2 });
  const hold = booking.createHold(flow.flowId, quote.quoteId, 'hold-idempotency-2');
  booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'payment-event-closed', outcome: 'FAILED' });
  const service = new M7ChannelBookingService({ db: f.db, bookingDemoService: booking, propertyId: '365750', roomId: '753106' });
  const result = service.prepareProviderBlock(flow.flowId, hold.holdId);
  assert.deepEqual(result, { state: 'manual_review', reason: 'hold_not_active', holdId: hold.holdId });
  f.close();
});
