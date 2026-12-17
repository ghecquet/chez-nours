import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readBeds24SyncState } from '../src/durable-reservation-sync.mjs';
import { runBeds24ReservationSyncOnce } from '../src/reservation-sync-worker.mjs';

const client = (records = []) => ({
  propertyId: '1', roomId: '2',
  async readBookings(args) {
    this.lastArgs = args;
    return { state: 'fresh', data: { records } };
  },
});

const record = (id = 101) => ({
  id, propertyId: 1, roomId: 2, arrival: '2027-01-10', departure: '2027-01-12',
  status: 'confirmed', channel: 'direct', modifiedTime: '2026-11-03T10:00:00Z',
});

test('runs a bounded first sync and persists the cursor and local effect', async () => {
  const db = new DatabaseSync(':memory:');
  const source = client([record()]);
  const result = await runBeds24ReservationSyncOnce({ db, client: source, now: '2026-11-03T12:00:00Z' });
  assert.equal(result.state, 'ready');
  assert.equal(result.decisions, 1);
  assert.equal(result.window.modifiedFrom, '2026-10-04T12:00:00Z');
  assert.equal(result.window.modifiedTo, '2026-11-03T12:00:00Z');
  assert.deepEqual(source.lastArgs.status, ['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry']);
  assert.equal(readBeds24SyncState(db).reservations.length, 1);
  db.close();
});

test('uses a bounded overlap window after a persisted cursor', async () => {
  const db = new DatabaseSync(':memory:');
  const source = client([]);
  await runBeds24ReservationSyncOnce({ db, client: source, now: '2026-11-03T12:00:00Z' });
  await runBeds24ReservationSyncOnce({ db, client: source, now: '2026-11-03T12:10:00Z' });
  assert.equal(source.lastArgs.modifiedFrom, '2026-11-03T11:55:00Z');
  assert.equal(source.lastArgs.modifiedTo, '2026-11-03T12:10:00Z');
  db.close();
});

test('fails closed without advancing the cursor on unknown provider data', async () => {
  const db = new DatabaseSync(':memory:');
  const source = { propertyId: '1', roomId: '2', async readBookings() { return { state: 'unknown', reason: 'timeout' }; } };
  const result = await runBeds24ReservationSyncOnce({ db, client: source, now: '2026-11-03T12:00:00Z' });
  assert.deepEqual(result, { state: 'unknown', reason: 'timeout', decisions: 0, conflicts: 0 });
  assert.equal(readBeds24SyncState(db).cursor, null);
  db.close();
});

test('worker preserves local occupancy authority for an overlapping imported stay', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE reservations (id TEXT PRIMARY KEY, itinerary_json TEXT NOT NULL)');
  db.prepare('INSERT INTO reservations(id, itinerary_json) VALUES (?, ?)').run('local-1', JSON.stringify({ checkIn: '2027-01-10', checkOut: '2027-01-12' }));
  const result = await runBeds24ReservationSyncOnce({ db, client: client([record()]), now: '2026-11-03T12:00:00Z' });
  assert.equal(result.state, 'conflict');
  assert.equal(result.decisions, 0);
  assert.equal(result.conflicts, 1);
  assert.equal(readBeds24SyncState(db).reservations.length, 0);
  db.close();
});
