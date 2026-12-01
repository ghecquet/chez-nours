import test from 'node:test';
import assert from 'node:assert/strict';
import { projectBeds24ReservationSync } from '../src/reservation-sync-projection.mjs';

const mapping = { propertyId: '12345', roomId: '67890' };

function booking(overrides = {}) {
  return {
    id: 9001,
    propertyId: 12345,
    roomId: 67890,
    arrival: '2027-03-10',
    departure: '2027-03-12',
    status: 'confirmed',
    channel: 'airbnb',
    bookingTime: '2026-11-01T12:00:00Z',
    modifiedTime: '2026-11-01T12:00:00Z',
    cancelTime: null,
    firstName: 'Private',
    lastName: 'Guest',
    email: 'guest@example.test',
    phone: '+33123456789',
    comments: 'private guest comment',
    message: 'private message',
    price: 900,
    deposit: 200,
    stripeToken: 'secret-payment-token',
    invoiceItems: [{ amount: 900 }],
    ...overrides,
  };
}

test('normalizes create, modify, and cancel snapshots to minimal PII-free events', () => {
  const created = projectBeds24ReservationSync({ records: [booking()], mapping });
  assert.equal(created.state, 'fresh');
  assert.equal(created.data.events[0].operation, 'create');
  assert.deepEqual(created.data.events[0], {
    operation: 'create',
    externalReservationId: '9001',
    stay: { arrival: '2027-03-10', departure: '2027-03-12' },
    state: 'confirmed',
    source: 'airbnb',
    version: '2026-11-01T12:00:00.000Z',
    timestamps: { createdAt: '2026-11-01T12:00:00.000Z', modifiedAt: '2026-11-01T12:00:00.000Z' },
    conflict: null,
  });

  const prior = created.data.events[0];
  const modified = booking({ departure: '2027-03-13', modifiedTime: '2026-11-02T12:00:00Z' });
  const update = projectBeds24ReservationSync({ records: [modified], mapping, existing: [prior] });
  assert.equal(update.data.events[0].operation, 'modify');
  assert.equal(update.data.events[0].stay.departure, '2027-03-13');

  const cancelled = booking({ status: 'cancelled', cancelTime: '2026-11-03T09:30:00Z', modifiedTime: '2026-11-03T09:30:00Z' });
  const cancel = projectBeds24ReservationSync({ records: [cancelled], mapping, existing: [update.data.events[0]] });
  assert.equal(cancel.data.events[0].operation, 'cancel');
  assert.equal(cancel.data.events[0].state, 'cancelled');
  assert.equal(cancel.data.events[0].timestamps.cancelledAt, '2026-11-03T09:30:00.000Z');

  const serialized = JSON.stringify({ created, update, cancel });
  for (const denied of ['Private', 'Guest', 'guest@example.test', '+33123456789', 'private guest comment', 'private message', '"price":900', '"deposit":200', 'secret-payment-token', 'invoiceItems']) {
    assert.equal(serialized.includes(denied), false, `projection must omit ${denied}`);
  }
});

test('is deterministic, collapses exact duplicates, and sorts out-of-order batches by version', () => {
  const earlier = booking({ modifiedTime: '2026-11-01T12:00:00Z' });
  const later = booking({ arrival: '2027-03-11', modifiedTime: '2026-11-02T12:00:00Z' });
  const first = projectBeds24ReservationSync({ records: [later, earlier, later], mapping });
  const reordered = projectBeds24ReservationSync({ records: [earlier, later], mapping });
  assert.deepEqual(first, reordered);
  assert.equal(first.data.events.length, 1);
  assert.equal(first.data.events[0].version, '2026-11-02T12:00:00.000Z');

  const duplicate = projectBeds24ReservationSync({ records: [earlier], mapping, existing: [
    projectBeds24ReservationSync({ records: [earlier], mapping }).data.events[0],
  ] });
  assert.deepEqual(duplicate.data.events, []);
});

test('returns explicit conflicts for same-version differences and out-of-order snapshots', () => {
  const original = booking();
  const changedAtSameVersion = booking({ departure: '2027-03-14' });
  const sameVersionConflict = projectBeds24ReservationSync({ records: [original, changedAtSameVersion], mapping });
  assert.equal(sameVersionConflict.state, 'conflict');
  assert.equal(sameVersionConflict.conflicts[0].code, 'same_version_different_payload');

  const newest = projectBeds24ReservationSync({ records: [booking({ modifiedTime: '2026-11-04T12:00:00Z' })], mapping }).data.events[0];
  const outOfOrder = projectBeds24ReservationSync({ records: [original], mapping, existing: [newest] });
  assert.equal(outOfOrder.state, 'conflict');
  assert.equal(outOfOrder.reason, 'reservation_out_of_order');
});

test('fails closed for malformed records and configured property/room mapping mismatches', () => {
  const malformed = projectBeds24ReservationSync({ records: [booking({ modifiedTime: 'not-a-time' })], mapping });
  assert.equal(malformed.state, 'unknown');
  assert.equal(malformed.reason, 'malformed_reservation');

  const mismatch = projectBeds24ReservationSync({ records: [booking({ propertyId: 99999 })], mapping });
  assert.equal(mismatch.state, 'conflict');
  assert.equal(mismatch.conflicts[0].code, 'mapping_mismatch');
  assert.equal(mismatch.data, null);
});

test('rejects impossible timestamp calendar dates instead of normalizing them', () => {
  const malformed = projectBeds24ReservationSync({ records: [booking({ modifiedTime: '2027-02-30T12:00:00Z' })], mapping });
  assert.equal(malformed.state, 'unknown');
  assert.equal(malformed.reason, 'malformed_reservation');
});

test('maps Beds24 lifecycle states without retaining provider payload fields', () => {
  for (const [status, expected] of [['request', 'pending'], ['new', 'pending'], ['black', 'blocked'], ['inquiry', 'inquiry']]) {
    const result = projectBeds24ReservationSync({ records: [booking({ status })], mapping });
    assert.equal(result.state, 'fresh');
    assert.equal(result.data.events[0].state, expected);
  }
});

test('rejects corrupted persisted sync versions', () => {
  const result = projectBeds24ReservationSync({ records: [booking({ modifiedTime: '2027-01-02T12:00:00Z' })], mapping,
    existing: [{ externalReservationId: '9001', version: '2027-02-30T12:00:00.000Z' }] });
  assert.equal(result.state, 'unknown');
  assert.equal(result.reason, 'malformed_existing_sync_state');
});
