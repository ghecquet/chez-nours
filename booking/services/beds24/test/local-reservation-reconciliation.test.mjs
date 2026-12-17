import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileExternalReservations } from '../src/local-reservation-reconciliation.mjs';

const stay = { arrival: '2027-03-10', departure: '2027-03-12' };
const event = (overrides = {}) => ({
  operation: 'create', externalReservationId: '9001', stay, state: 'confirmed', source: 'airbnb',
  version: '2026-11-01T12:00:00.000Z', conflict: null, ...overrides,
});
const sync = (...events) => ({ state: 'fresh', data: { events } });
const externalRow = (overrides = {}) => ({ id: 'local-9001', authority: 'external', externalReservationId: '9001',
  arrival: stay.arrival, departure: stay.departure, state: 'confirmed', version: '2026-11-01T12:00:00.000Z',
  occupies: true, ...overrides });

test('plans a clean external import without mutating local occupancy', () => {
  const localReservations = [];
  const plan = reconcileExternalReservations({ sync: sync(event()), localReservations });
  assert.equal(plan.state, 'ready');
  assert.deepEqual(plan.decisions, [{ type: 'import', externalReservationId: '9001',
    version: '2026-11-01T12:00:00.000Z', state: 'confirmed', source: 'airbnb', stay, occupies: true }]);
  assert.deepEqual(localReservations, []);
});

test('overlap conflicts preserve local authority and block the complete batch', () => {
  const localReservations = [{ id: 'direct-1', authority: 'local', arrival: '2027-03-11', departure: '2027-03-13',
    state: 'confirmed', occupies: true }];
  const plan = reconcileExternalReservations({ sync: sync(event(), event({ externalReservationId: '9002',
    stay: { arrival: '2027-03-14', departure: '2027-03-15' } })), localReservations });
  assert.equal(plan.state, 'conflict');
  assert.deepEqual(plan.decisions, []);
  assert.deepEqual(plan.conflicts, [{ code: 'overlap_local_occupancy', externalReservationId: '9001',
    conflictingReservationIds: ['direct-1'] }]);
  assert.equal(localReservations[0].authority, 'local');
  assert.equal(localReservations.length, 1);
});

test('a cancellation decision releases its imported stay for a later reconciliation pass', () => {
  const prior = externalRow();
  const cancellation = event({ operation: 'cancel', state: 'cancelled',
    version: '2026-11-02T12:00:00.000Z' });
  const cancelPlan = reconcileExternalReservations({ sync: sync(cancellation), localReservations: [prior] });
  assert.equal(cancelPlan.state, 'ready');
  assert.deepEqual(cancelPlan.decisions[0], { type: 'cancel', externalReservationId: '9001',
    localReservationId: 'local-9001', expectedVersion: prior.version, version: cancellation.version,
    releasesStay: true, stay });
  assert.equal(prior.occupies, true, 'planning must not mutate the local row');

  // Model the caller applying the approved cancellation, then verify those nights can be imported.
  const released = { ...prior, state: 'cancelled', version: cancellation.version, occupies: false };
  const nextImport = event({ externalReservationId: '9002' });
  const importPlan = reconcileExternalReservations({ sync: sync(nextImport), localReservations: [released] });
  assert.equal(importPlan.state, 'ready');
  assert.equal(importPlan.decisions[0].type, 'import');
});

test('replaying an already applied external version is idempotent', () => {
  const applied = externalRow();
  const plan = reconcileExternalReservations({ sync: sync(event()), localReservations: [applied] });
  assert.equal(plan.state, 'ready');
  assert.deepEqual(plan.decisions, [{ type: 'already_applied', externalReservationId: '9001' }]);
});

test('modify checks the new range against other occupancy and allows checkout-day adjacency', () => {
  const prior = externalRow();
  const moved = event({ operation: 'modify', version: '2026-11-02T12:00:00.000Z',
    stay: { arrival: '2027-03-12', departure: '2027-03-14' } });
  const adjacent = { id: 'direct-2', authority: 'local', arrival: '2027-03-14', departure: '2027-03-16',
    state: 'confirmed', occupies: true };
  const plan = reconcileExternalReservations({ sync: sync(moved), localReservations: [prior, adjacent] });
  assert.equal(plan.state, 'ready');
  assert.equal(plan.decisions[0].type, 'modify');
});

test('unknown/stale sync and inquiry events fail closed', () => {
  assert.equal(reconcileExternalReservations({ sync: { state: 'stale', data: { events: [] } },
    localReservations: [] }).reason, 'fresh_sync_required');
  const inquiry = event({ state: 'inquiry' });
  const plan = reconcileExternalReservations({ sync: sync(inquiry), localReservations: [] });
  assert.equal(plan.state, 'conflict');
  assert.equal(plan.conflicts[0].code, 'inquiry_requires_review');
});

test('rejects impossible versions and mismatched cancellation state', () => {
  const badTime = reconcileExternalReservations({ sync: sync(event({ version: '2027-02-30T12:00:00.000Z' })), localReservations: [] });
  assert.equal(badTime.state, 'unknown');
  assert.equal(badTime.reason, 'malformed_sync_event');
  const badCancel = reconcileExternalReservations({ sync: sync(event({ operation: 'cancel', state: 'confirmed' })), localReservations: [] });
  assert.equal(badCancel.state, 'unknown');
  assert.equal(badCancel.reason, 'malformed_sync_event');
});
