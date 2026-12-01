import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { ChannelCommandService } from '../src/m7-channel-command-service.mjs';
import { runCancelBlockCommand, runCreateBlockCommand } from '../src/m7-provider-command-worker.mjs';
import { createChannelCommand } from '../src/m7-channel-command-store.mjs';

test('runs one persisted create command and leaves a confirmed mirror', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const planned = commands.planCreateBlock({ holdId: 'hold-worker-1', commandId: 'cmd-worker-1', arrival: '2027-06-11', departure: '2027-06-14' });
  let creates = 0;
  const result = await runCreateBlockCommand({ commandService: commands, command: planned, provider: {
    createBooking: async () => { creates += 1; return { ok: true }; },
    findBookingByReference: async (reference) => ({ state: 'found', bookingId: 992001, commandId: reference, roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', status: 'confirmed' }),
  } });
  assert.equal(result.state, 'confirmed');
  assert.equal(result.command.state, 'OBSERVED');
  assert.equal(creates, 1);
  const replay = await runCreateBlockCommand({ commandService: commands, command: result.command, provider: { createBooking: async () => { throw new Error('must_not_retry'); }, findBookingByReference: async () => null } });
  assert.equal(replay.state, 'already_complete');
  f.close();
});

test('reconciles a lost create response and never retries a command already in manual review', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const planned = commands.planCreateBlock({ holdId: 'hold-worker-2', commandId: 'cmd-worker-2', arrival: '2027-06-11', departure: '2027-06-14' });
  let creates = 0;
  const result = await runCreateBlockCommand({ commandService: commands, command: planned, provider: {
    createBooking: async () => { creates += 1; throw new Error('lost'); },
    findBookingByReference: async (reference) => ({ state: 'found', bookingId: 992002, commandId: reference, roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', status: 'confirmed' }),
  } });
  assert.equal(result.state, 'confirmed');
  assert.equal(result.recoveredAfterCreateFailure, true);
  assert.equal(creates, 1);
  f.close();
});

test('cancels once and recovers a lost cancellation response from the provider read-back', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const command = createChannelCommand({ db: f.db, commandId: 'cmd-worker-cancel', holdId: 'hold-worker-cancel', operation: 'CANCEL_BLOCK', propertyId: '365750', roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', providerReference: 'chez-nours:cmd-worker-cancel', providerBookingId: '992003' });
  let cancellations = 0;
  const result = await runCancelBlockCommand({ commandService: commands, command, provider: {
    cancelBooking: async () => { cancellations += 1; throw new Error('response_lost'); },
    findBookingById: async (id) => ({ state: 'found', bookingId: id, status: 'cancelled' }),
  } });
  assert.equal(result.state, 'cancelled');
  assert.equal(result.recoveredAfterCancelFailure, true);
  assert.equal(cancellations, 1);
  f.close();
});

test('does not mark a provider block observed until availability reconciliation passes', async () => {
  const f = fixture();
  const commands = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  const planned = commands.planCreateBlock({ holdId: 'hold-worker-gate', commandId: 'cmd-worker-gate', arrival: '2027-06-11', departure: '2027-06-14' });
  const result = await runCreateBlockCommand({ commandService: commands, command: planned, provider: {
    createBooking: async () => ({ ok: true }),
    findBookingByReference: async (reference) => ({ state: 'found', bookingId: 992004, commandId: reference, roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', status: 'confirmed' }),
  }, reconcileOccupied: async () => ({ state: 'manual_review', reason: 'availability_mismatch' }) });
  assert.equal(result.state, 'manual_review');
  assert.equal(commands.pendingReconciliation().length, 0);
  f.close();
});
