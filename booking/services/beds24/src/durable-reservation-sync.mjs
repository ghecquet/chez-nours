import { randomUUID } from 'node:crypto';
import { reconcileExternalReservations } from './local-reservation-reconciliation.mjs';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

function nowIso(value) {
  const date = value === undefined ? new Date() : new Date(value);
  if (!Number.isFinite(date.valueOf())) throw new TypeError('invalid_sync_time');
  return date.toISOString();
}

function json(value) { return JSON.stringify(value); }

/** Create the durable local sync tables without granting the provider any write authority. */
export function ensureBeds24SyncSchema(db) {
  if (!db || typeof db.exec !== 'function') throw new TypeError('db is required');
  db.exec(`
    CREATE TABLE IF NOT EXISTS beds24_sync_cursors (
      source TEXT PRIMARY KEY,
      cursor TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS beds24_sync_inbox (
      event_id TEXT PRIMARY KEY,
      external_reservation_id TEXT NOT NULL,
      version TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('RECEIVED','APPLIED','CONFLICT','REJECTED')),
      received_at TEXT NOT NULL,
      applied_at TEXT,
      error_code TEXT
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS beds24_sync_inbox_external_version
      ON beds24_sync_inbox(external_reservation_id, version);
    CREATE TABLE IF NOT EXISTS beds24_sync_reservations (
      local_id TEXT PRIMARY KEY,
      external_reservation_id TEXT NOT NULL UNIQUE,
      arrival TEXT NOT NULL,
      departure TEXT NOT NULL,
      state TEXT NOT NULL,
      source TEXT NOT NULL,
      version TEXT NOT NULL,
      occupies INTEGER NOT NULL CHECK (occupies IN (0,1)),
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS beds24_sync_outbox (
      outbox_id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('PENDING','SENT','FAILED')),
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      sent_at TEXT
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS beds24_sync_outbox_event_kind
      ON beds24_sync_outbox(event_id, kind);
  `);
}

function dbReservations(db) {
  return db.prepare(`SELECT local_id AS id, 'external' AS authority,
      external_reservation_id AS externalReservationId, arrival, departure, state,
      version, occupies = 1 AS occupies
    FROM beds24_sync_reservations`).all().map((row) => ({
    ...row,
    occupies: Boolean(row.occupies),
  }));
}

function begin(db) { db.exec('BEGIN IMMEDIATE'); }
function commit(db) { db.exec('COMMIT'); }
function rollback(db) { try { db.exec('ROLLBACK'); } catch { /* preserve original failure */ } }

/**
 * Atomically persist a fresh normalized sync batch, apply a conflict-free local plan,
 * enqueue local effects, and advance the cursor. No provider request is made.
 */
export function persistBeds24ReservationSync({ db, source = 'beds24', cursor, sync, localReservations = [], observedAt } = {}) {
  ensureBeds24SyncSchema(db);
  if (typeof source !== 'string' || !/^[a-z][a-z0-9_.-]{0,63}$/.test(source)) throw new TypeError('invalid_sync_source');
  if (typeof cursor !== 'string' || !ISO.test(cursor) || !Number.isFinite(Date.parse(cursor))) throw new TypeError('invalid_sync_cursor');
  if (sync?.state !== 'fresh' || !Array.isArray(sync?.data?.events)) return { state: 'unknown', reason: 'fresh_sync_required', decisions: [], conflicts: [] };
  const observed = nowIso(observedAt);
  const local = [...dbReservations(db), ...localReservations];
  const plan = reconcileExternalReservations({ sync, localReservations: local });
  begin(db);
  try {
    const insertInbox = db.prepare(`INSERT INTO beds24_sync_inbox(event_id, external_reservation_id, version, payload_json, state, received_at, error_code)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(event_id) DO UPDATE SET payload_json=excluded.payload_json`);
    for (const event of sync.data.events) {
      const eventId = `${source}:${event.externalReservationId}:${event.version}`;
      insertInbox.run(eventId, event.externalReservationId, event.version, json(event), plan.state === 'ready' ? 'RECEIVED' : 'CONFLICT', observed, plan.state === 'ready' ? null : plan.reason);
    }
    if (plan.state !== 'ready') {
      db.prepare('INSERT INTO beds24_sync_cursors(source, cursor, updated_at) VALUES (?, ?, ?) ON CONFLICT(source) DO UPDATE SET cursor=excluded.cursor, updated_at=excluded.updated_at').run(source, cursor, observed);
      commit(db);
      return plan;
    }
    const upsert = db.prepare(`INSERT INTO beds24_sync_reservations(local_id, external_reservation_id, arrival, departure, state, source, version, occupies, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(external_reservation_id) DO UPDATE SET arrival=excluded.arrival, departure=excluded.departure, state=excluded.state, source=excluded.source, version=excluded.version, occupies=excluded.occupies, updated_at=excluded.updated_at`);
    const cancel = db.prepare('UPDATE beds24_sync_reservations SET state = ?, occupies = 0, version = ?, updated_at = ? WHERE external_reservation_id = ?');
    const markInbox = db.prepare('UPDATE beds24_sync_inbox SET state = ?, applied_at = ? WHERE external_reservation_id = ? AND version = ?');
    const outbox = db.prepare(`INSERT INTO beds24_sync_outbox(outbox_id, event_id, kind, payload_json, state, created_at)
      VALUES (?, ?, ?, ?, 'PENDING', ?) ON CONFLICT(event_id, kind) DO NOTHING`);
    for (const decision of plan.decisions) {
      if (decision.type === 'import' || decision.type === 'modify') {
        const localId = decision.localReservationId || `beds24-${decision.externalReservationId}`;
        upsert.run(localId, decision.externalReservationId, decision.stay.arrival, decision.stay.departure, decision.state, decision.source, decision.version, decision.occupies ? 1 : 0, observed);
        markInbox.run('APPLIED', observed, decision.externalReservationId, decision.version);
        outbox.run(randomUUID(), `beds24:${decision.externalReservationId}:${decision.version}`, 'LOCAL_RESERVATION_APPLIED', json({ localId, externalReservationId: decision.externalReservationId, type: decision.type }), observed);
      } else if (decision.type === 'cancel') {
        cancel.run('cancelled', decision.version, observed, decision.externalReservationId);
        markInbox.run('APPLIED', observed, decision.externalReservationId, decision.version);
        outbox.run(randomUUID(), `beds24:${decision.externalReservationId}:${decision.version}`, 'LOCAL_RESERVATION_APPLIED', json({ externalReservationId: decision.externalReservationId, type: decision.type }), observed);
      }
    }
    db.prepare('INSERT INTO beds24_sync_cursors(source, cursor, updated_at) VALUES (?, ?, ?) ON CONFLICT(source) DO UPDATE SET cursor=excluded.cursor, updated_at=excluded.updated_at').run(source, cursor, observed);
    commit(db);
    return plan;
  } catch (error) {
    rollback(db);
    throw error;
  }
}

export function readBeds24SyncState(db, source = 'beds24') {
  ensureBeds24SyncSchema(db);
  return {
    cursor: db.prepare('SELECT source, cursor, updated_at AS updatedAt FROM beds24_sync_cursors WHERE source = ?').get(source) ?? null,
    reservations: dbReservations(db),
    inbox: db.prepare('SELECT event_id AS eventId, external_reservation_id AS externalReservationId, version, state, received_at AS receivedAt, applied_at AS appliedAt, error_code AS errorCode FROM beds24_sync_inbox ORDER BY received_at, event_id').all(),
    outbox: db.prepare('SELECT outbox_id AS outboxId, event_id AS eventId, kind, state, attempts, created_at AS createdAt, sent_at AS sentAt FROM beds24_sync_outbox ORDER BY created_at, outboxId').all(),
  };
}
