import test from 'node:test';
import assert from 'node:assert/strict';
import { establishProviderBlock, releaseProviderBlock } from '../src/provider-booking-saga.mjs';

const command = { commandId: 'hold-1', arrival: '2027-06-10', departure: '2027-06-13', roomId: '900002' };

test('confirms only after exact provider read-back', async () => {
  const calls = [];
  const result = await establishProviderBlock({ command, provider: {
    createBooking: async (value) => { calls.push(['create', value.commandId]); return { state: 'ack' }; },
    findBookingByReference: async (value) => { calls.push(['read', value]); return { state: 'found', bookingId: 991122, commandId: value, roomId: '900002', arrival: '2027-06-10', departure: '2027-06-13', status: 'confirmed' }; },
  }, now: () => '2026-11-04T12:00:00.000Z' });
  assert.deepEqual(result, { state: 'confirmed', commandId: 'hold-1', bookingId: '991122', observedAt: '2026-11-04T12:00:00.000Z' });
  assert.deepEqual(calls, [['create', 'hold-1'], ['read', 'hold-1']]);
});

test('fails closed on read-back mismatch and provider errors', async () => {
  const mismatch = await establishProviderBlock({ command, provider: {
    createBooking: async () => ({ state: 'ack' }),
    findBookingByReference: async () => ({ state: 'found', bookingId: 1, commandId: 'other', roomId: '900002', arrival: command.arrival, departure: command.departure, status: 'confirmed' }),
  } });
  assert.equal(mismatch.state, 'manual_review');
  assert.equal(mismatch.reason, 'provider_readback_mismatch');
  const ambiguous = await establishProviderBlock({ command, provider: {
    createBooking: async () => { throw new Error('429'); },
    findBookingByReference: async () => ({ state: 'not_called' }),
  } });
  assert.equal(ambiguous.state, 'ambiguous');
  assert.equal(ambiguous.reason, 'provider_create_failed_unresolved');
});

test('recovers a committed provider booking after a lost create response without retrying create', async () => {
  let creates = 0;
  const recovered = await establishProviderBlock({ command, provider: {
    createBooking: async () => { creates += 1; throw new Error('response_lost'); },
    findBookingByReference: async () => ({ state: 'found', bookingId: 991123, commandId: command.commandId, roomId: command.roomId, arrival: command.arrival, departure: command.departure, status: 'confirmed' }),
  } });
  assert.equal(creates, 1);
  assert.deepEqual(recovered, { state: 'confirmed', commandId: 'hold-1', bookingId: '991123', recoveredAfterCreateFailure: true, observedAt: recovered.observedAt });
});

test('release is explicit and never treats cancellation failure as success', async () => {
  const released = await releaseProviderBlock({ bookingId: '991122', commandId: 'cancel-1', provider: { cancelBooking: async () => {} } });
  assert.equal(released.state, 'released');
  const ambiguous = await releaseProviderBlock({ bookingId: '991122', commandId: 'cancel-2', provider: { cancelBooking: async () => { throw new Error('timeout'); } } });
  assert.equal(ambiguous.state, 'ambiguous');
  const invalid = await releaseProviderBlock({ bookingId: 'not-an-id', commandId: 'cancel-3', provider: {} });
  assert.equal(invalid.state, 'manual_review');
});

