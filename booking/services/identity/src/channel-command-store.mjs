import { randomUUID } from 'node:crypto';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
const STATES = new Set(['PLANNED', 'SENDING', 'ACKNOWLEDGED', 'OBSERVED', 'CANCEL_PENDING', 'CANCELLED', 'MANUAL_REVIEW']);
const TRANSITIONS = new Map([
  ['PLANNED', new Set(['SENDING', 'MANUAL_REVIEW'])],
  ['SENDING', new Set(['ACKNOWLEDGED', 'MANUAL_REVIEW'])],
  ['ACKNOWLEDGED', new Set(['OBSERVED', 'MANUAL_REVIEW'])],
  ['OBSERVED', new Set(['CANCEL_PENDING', 'MANUAL_REVIEW'])],
  ['CANCEL_PENDING', new Set(['CANCELLED', 'MANUAL_REVIEW'])],
  ['CANCELLED', new Set()],
  ['MANUAL_REVIEW', new Set()],
]);

function fail(code) { const error = new Error(code); error.code = code; throw error; }
function required(value, label) { if (typeof value !== 'string' || !value.trim() || value.length > 200) fail(`INVALID_${label}`); return value.trim(); }
function date(value, label) { if (typeof value !== 'string' || !DATE.test(value)) fail(`INVALID_${label}`); const d = new Date(`${value}T00:00:00.000Z`); if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0, 10) !== value) fail(`INVALID_${label}`); return value; }
function timestamp(value) { const normalized = value === undefined ? new Date().toISOString() : new Date(value).toISOString(); if (!ISO.test(normalized)) fail('INVALID_TIMESTAMP'); return normalized; }

function view(row) {
  if (!row) return null;
  return Object.freeze({
    commandId: row.command_id, holdId: row.hold_id, operation: row.operation,
    propertyId: row.property_id, roomId: row.room_id, arrival: row.arrival, departure: row.departure,
    providerReference: row.provider_reference, providerBookingId: row.provider_booking_id,
    state: row.state, attempts: row.attempts, lastError: row.last_error,
    createdAt: row.created_at, updatedAt: row.updated_at, observedAt: row.observed_at,
  });
}

export function createChannelCommand({ db, commandId, holdId, operation = 'CREATE_BLOCK', propertyId, roomId, arrival, departure, providerReference, providerBookingId, now } = {}) {
  if (!db?.prepare) throw new TypeError('db is required');
  const command = required(commandId, 'COMMAND_ID');
  const hold = required(holdId, 'HOLD_ID');
  if (!['CREATE_BLOCK', 'CANCEL_BLOCK'].includes(operation)) fail('INVALID_OPERATION');
  const property = required(propertyId, 'PROPERTY_ID');
  const room = required(roomId, 'ROOM_ID');
  const from = date(arrival, 'ARRIVAL');
  const to = date(departure, 'DEPARTURE');
  if (from >= to) fail('INVALID_DATE_RANGE');
  const reference = required(providerReference, 'PROVIDER_REFERENCE');
  const at = timestamp(now);
  if (providerBookingId !== undefined && !/^\d{1,16}$/.test(String(providerBookingId))) fail('INVALID_PROVIDER_BOOKING_ID');
  db.prepare(`INSERT INTO m7_channel_commands(command_id, hold_id, operation, property_id, room_id, arrival, departure, provider_reference, provider_booking_id, state, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED', ?, ?)
    ON CONFLICT(command_id) DO NOTHING`).run(command, hold, operation, property, room, from, to, reference, providerBookingId === undefined ? null : String(providerBookingId), at, at);
  db.prepare(`INSERT INTO m7_channel_command_outbox(outbox_id, command_id, state, attempts, available_at)
    VALUES (?, ?, 'PENDING', 0, ?) ON CONFLICT(command_id) DO NOTHING`).run(randomUUID(), command, at);
  return view(db.prepare('SELECT * FROM m7_channel_commands WHERE command_id = ?').get(command));
}

export function transitionChannelCommand(db, commandId, nextState, { providerBookingId, error, observedAt, now } = {}) {
  const command = required(commandId, 'COMMAND_ID');
  if (!STATES.has(nextState)) fail('INVALID_STATE');
  const current = db.prepare('SELECT * FROM m7_channel_commands WHERE command_id = ?').get(command);
  if (!current) fail('COMMAND_NOT_FOUND');
  if (current.state === nextState) return view(current);
  if (!TRANSITIONS.get(current.state)?.has(nextState)) fail(`INVALID_TRANSITION_${current.state}_TO_${nextState}`);
  if (providerBookingId !== undefined && !/^\d{1,16}$/.test(String(providerBookingId))) fail('INVALID_PROVIDER_BOOKING_ID');
  const at = timestamp(now);
  const nextAttempts = nextState === 'SENDING' ? current.attempts + 1 : current.attempts;
  db.prepare(`UPDATE m7_channel_commands SET state = ?, provider_booking_id = COALESCE(?, provider_booking_id), attempts = ?, last_error = ?, observed_at = COALESCE(?, observed_at), updated_at = ? WHERE command_id = ?`)
    .run(nextState, providerBookingId === undefined ? null : String(providerBookingId), nextAttempts, error === undefined ? current.last_error : String(error).slice(0, 240), observedAt === undefined ? null : timestamp(observedAt), at, command);
  return view(db.prepare('SELECT * FROM m7_channel_commands WHERE command_id = ?').get(command));
}

export function getChannelCommand(db, commandId) {
  return view(db.prepare('SELECT * FROM m7_channel_commands WHERE command_id = ?').get(required(commandId, 'COMMAND_ID')));
}

export function findChannelCommandForHold(db, holdId, operation = 'CREATE_BLOCK') {
  return view(db.prepare('SELECT * FROM m7_channel_commands WHERE hold_id = ? AND operation = ? ORDER BY created_at, command_id LIMIT 1')
    .get(required(holdId, 'HOLD_ID'), operation));
}

export function listChannelCommands(db, { limit = 100 } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) fail('INVALID_LIMIT');
  return db.prepare('SELECT * FROM m7_channel_commands ORDER BY updated_at DESC, command_id DESC LIMIT ?').all(limit).map(view);
}

export function claimPendingChannelCommands(db, { limit = 10, now } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) fail('INVALID_LIMIT');
  const at = timestamp(now);
  const rows = db.prepare(`SELECT o.outbox_id, o.command_id FROM m7_channel_command_outbox o
    WHERE o.state = 'PENDING' AND o.available_at <= ? ORDER BY o.available_at, o.outbox_id LIMIT ?`).all(at, limit);
  const claimed = [];
  for (const row of rows) {
    const result = db.prepare(`UPDATE m7_channel_command_outbox SET state = 'CLAIMED', attempts = attempts + 1, claimed_at = ?
      WHERE outbox_id = ? AND state = 'PENDING'`).run(at, row.outbox_id);
    if (result.changes === 1) claimed.push({ outboxId: row.outbox_id, commandId: row.command_id, command: getChannelCommand(db, row.command_id) });
  }
  return claimed;
}

export function completeChannelCommandOutbox(db, outboxId, { failed = false, error, now } = {}) {
  const idValue = required(outboxId, 'OUTBOX_ID');
  const at = timestamp(now);
  const state = failed ? 'FAILED' : 'DONE';
  const result = db.prepare(`UPDATE m7_channel_command_outbox SET state = ?, completed_at = ?, last_error = ?
    WHERE outbox_id = ? AND state = 'CLAIMED'`).run(state, at, error === undefined ? null : String(error).slice(0, 240), idValue);
  if (result.changes !== 1) fail('OUTBOX_NOT_CLAIMED');
  return db.prepare('SELECT outbox_id AS outboxId, command_id AS commandId, state, attempts, completed_at AS completedAt, last_error AS lastError FROM m7_channel_command_outbox WHERE outbox_id = ?').get(idValue);
}

