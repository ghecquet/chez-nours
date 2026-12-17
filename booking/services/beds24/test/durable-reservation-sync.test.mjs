import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { ensureBeds24SyncSchema, persistBeds24ReservationSync, readBeds24SyncState } from '../src/durable-reservation-sync.mjs';

const sync = (events) => ({ state: 'fresh', data: { events } });
const event = (id = '101', version = '2026-11-03T10:00:00Z', operation = 'create', state = 'confirmed') => ({
  externalReservationId: id, stay: { arrival: '2027-01-10', departure: '2027-01-12' }, state, source: 'direct', version, operation,
});

test('durably applies a clean import, advances cursor, and enqueues one local effect', () => {
  const db = new DatabaseSync(':memory:');
  ensureBeds24SyncSchema(db);
  const plan = persistBeds24ReservationSync({ db, cursor: '2026-11-03T10:01:00Z', sync: sync([event()]), observedAt: '2026-11-03T10:02:00Z' });
  assert.equal(plan.state, 'ready');
  const state = readBeds24SyncState(db);
  assert.equal(state.cursor.cursor, '2026-11-03T10:01:00Z');
  assert.equal(state.reservations.length, 1);
  assert.equal(state.inbox[0].state, 'APPLIED');
  assert.equal(state.outbox.length, 1);
  db.close();
});

test('replaying the same version is idempotent and does not duplicate effects', () => {
  const db = new DatabaseSync(':memory:');
  const args = { db, cursor: '2026-11-03T10:01:00Z', sync: sync([event()]), observedAt: '2026-11-03T10:02:00Z' };
  assert.equal(persistBeds24ReservationSync(args).state, 'ready');
  const replay = persistBeds24ReservationSync({ ...args, cursor: '2026-11-03T10:03:00Z' });
  assert.equal(replay.state, 'ready');
  const state = readBeds24SyncState(db);
  assert.equal(state.reservations.length, 1);
  assert.equal(state.outbox.length, 1);
  db.close();
});

test('conflicts are persisted for review and do not mutate imported occupancy', () => {
  const db = new DatabaseSync(':memory:');
  persistBeds24ReservationSync({ db, cursor: '2026-11-03T10:01:00Z', sync: sync([event()]), observedAt: '2026-11-03T10:02:00Z' });
  const conflict = persistBeds24ReservationSync({ db, cursor: '2026-11-03T10:04:00Z', sync: sync([event('202', '2026-11-03T10:03:00Z')]), observedAt: '2026-11-03T10:05:00Z' });
  assert.equal(conflict.state, 'conflict');
  const state = readBeds24SyncState(db);
  assert.equal(state.reservations.length, 1);
  assert.equal(state.inbox.at(-1).state, 'CONFLICT');
  assert.equal(state.outbox.length, 1);
  db.close();
});

test('application is atomic when a local write fails', () => {
  const db = new DatabaseSync(':memory:');
  ensureBeds24SyncSchema(db);
  db.exec("CREATE TRIGGER fail_sync_import BEFORE INSERT ON beds24_sync_reservations BEGIN SELECT RAISE(ABORT, 'forced_local_failure'); END;");
  assert.throws(() => persistBeds24ReservationSync({ db, cursor: '2026-11-03T10:01:00Z', sync: sync([event()]), observedAt: '2026-11-03T10:02:00Z' }), /forced_local_failure/);
  const state = readBeds24SyncState(db);
  assert.equal(state.cursor, null);
  assert.equal(state.inbox.length, 0);
  assert.equal(state.reservations.length, 0);
  assert.equal(state.outbox.length, 0);
  db.close();
});
