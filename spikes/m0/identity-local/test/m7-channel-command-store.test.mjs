import test from 'node:test';
import assert from 'node:assert/strict';
import { claimPendingChannelCommands, completeChannelCommandOutbox, createChannelCommand, getChannelCommand, transitionChannelCommand } from '../src/m7-channel-command-store.mjs';
import { fixture } from './helpers.mjs';

function setup() {
  return fixture();
}

test('persists an outbound command and idempotently records provider observation', () => {
  const f = setup();
  const planned = createChannelCommand({ db: f.db, commandId: 'cmd-1', holdId: 'hold-1', propertyId: '365750', roomId: '753106', arrival: '2027-06-10', departure: '2027-06-13', providerReference: 'chez-nours:cmd-1', now: '2026-11-04T12:00:00Z' });
  assert.equal(planned.state, 'PLANNED');
  assert.equal(transitionChannelCommand(f.db, 'cmd-1', 'SENDING').attempts, 1);
  assert.equal(transitionChannelCommand(f.db, 'cmd-1', 'ACKNOWLEDGED', { providerBookingId: '95700262' }).providerBookingId, '95700262');
  const observed = transitionChannelCommand(f.db, 'cmd-1', 'OBSERVED', { observedAt: '2026-11-04T12:00:05Z' });
  assert.equal(observed.state, 'OBSERVED');
  assert.deepEqual(getChannelCommand(f.db, 'cmd-1'), observed);
  assert.deepEqual(transitionChannelCommand(f.db, 'cmd-1', 'OBSERVED'), observed);
  f.close();
});

test('rejects unsafe transitions and preserves a manual-review terminal state', () => {
  const f = setup();
  createChannelCommand({ db: f.db, commandId: 'cmd-2', holdId: 'hold-2', propertyId: '365750', roomId: '753106', arrival: '2027-06-10', departure: '2027-06-13', providerReference: 'chez-nours:cmd-2' });
  assert.throws(() => transitionChannelCommand(f.db, 'cmd-2', 'OBSERVED'), /INVALID_TRANSITION_PLANNED_TO_OBSERVED/);
  const review = transitionChannelCommand(f.db, 'cmd-2', 'MANUAL_REVIEW', { error: 'provider_response_lost' });
  assert.equal(review.state, 'MANUAL_REVIEW');
  assert.throws(() => transitionChannelCommand(f.db, 'cmd-2', 'SENDING'), /INVALID_TRANSITION_MANUAL_REVIEW_TO_SENDING/);
  f.close();
});

test('cancellation command is linked to the provider booking and cannot be silently released', () => {
  const f = setup();
  createChannelCommand({ db: f.db, commandId: 'cmd-3', holdId: 'hold-3', operation: 'CANCEL_BLOCK', propertyId: '365750', roomId: '753106', arrival: '2027-06-10', departure: '2027-06-13', providerReference: 'chez-nours:cmd-3' });
  assert.equal(transitionChannelCommand(f.db, 'cmd-3', 'SENDING', { providerBookingId: '95700262' }).providerBookingId, '95700262');
  assert.equal(transitionChannelCommand(f.db, 'cmd-3', 'ACKNOWLEDGED').state, 'ACKNOWLEDGED');
  assert.equal(transitionChannelCommand(f.db, 'cmd-3', 'OBSERVED').state, 'OBSERVED');
  assert.equal(transitionChannelCommand(f.db, 'cmd-3', 'CANCEL_PENDING').state, 'CANCEL_PENDING');
  assert.equal(transitionChannelCommand(f.db, 'cmd-3', 'CANCELLED').state, 'CANCELLED');
  f.close();
});

test('outbox claim is single-consumer and completion is explicit', () => {
  const f = setup();
  createChannelCommand({ db: f.db, commandId: 'cmd-outbox', holdId: 'hold-outbox', propertyId: '365750', roomId: '753106', arrival: '2027-06-11', departure: '2027-06-14', providerReference: 'chez-nours:cmd-outbox', now: '2026-11-04T12:00:00Z' });
  const first = claimPendingChannelCommands(f.db, { now: '2026-11-04T12:00:00Z' });
  assert.equal(first.length, 1);
  assert.equal(claimPendingChannelCommands(f.db, { now: '2026-11-04T12:00:00Z' }).length, 0);
  const done = completeChannelCommandOutbox(f.db, first[0].outboxId, { now: '2026-11-04T12:00:01Z' });
  assert.equal(done.state, 'DONE');
  f.close();
});

