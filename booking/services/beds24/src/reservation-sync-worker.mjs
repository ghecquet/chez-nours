import { projectBeds24ReservationSync } from './reservation-sync-projection.mjs';
import { persistBeds24ReservationSync, readBeds24SyncState } from './durable-reservation-sync.mjs';

const DAY_MS = 86_400_000;
const MAX_WINDOW_MS = 31 * DAY_MS;
const DEFAULT_LOOKBACK_MS = 30 * DAY_MS;
const DEFAULT_OVERLAP_MS = 5 * 60_000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const STATUS = Object.freeze(['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry']);

function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

function localOccupancySnapshot(db, now = Date.now()) {
  const rows = [];
  try {
    for (const row of db.prepare('SELECT id, itinerary_json FROM reservations').all()) {
      try {
        const itinerary = JSON.parse(row.itinerary_json);
        if (isIsoDate(itinerary.checkIn) && isIsoDate(itinerary.checkOut) && itinerary.checkIn < itinerary.checkOut) {
          rows.push({ id: String(row.id), authority: 'local', arrival: itinerary.checkIn, departure: itinerary.checkOut, state: 'confirmed', occupies: true });
        }
      } catch { /* fail closed through the planner for malformed rows */ }
    }
    for (const row of db.prepare(`SELECT h.hold_id, q.check_in, q.check_out
      FROM booking_demo_holds h JOIN booking_demo_quotes q ON q.quote_id = h.quote_id
      WHERE h.status = 'ACTIVE' AND h.expires_at > ?`).all(now)) {
      if (isIsoDate(row.check_in) && isIsoDate(row.check_out) && row.check_in < row.check_out) {
        rows.push({ id: String(row.hold_id), authority: 'local', arrival: row.check_in, departure: row.check_out, state: 'pending', occupies: true });
      }
    }
  } catch { /* isolated sync tests may not include the application tables */ }
  return rows;
}

function asDate(value) {
  const date = value instanceof Date ? new Date(value.valueOf()) : new Date(value);
  if (!Number.isFinite(date.valueOf())) throw new TypeError('invalid_worker_time');
  return date;
}

function iso(value) {
  return asDate(value).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function boundedWindow(now, cursor, lookbackMs, overlapMs) {
  const end = asDate(now);
  const latestStart = new Date(end.valueOf() - MAX_WINDOW_MS);
  const fallbackStart = new Date(end.valueOf() - Math.min(lookbackMs, MAX_WINDOW_MS));
  let start = cursor ? new Date(asDate(cursor).valueOf() - overlapMs) : fallbackStart;
  if (!Number.isFinite(start.valueOf()) || start > end) throw new TypeError('invalid_sync_cursor');
  if (start < latestStart) start = latestStart;
  return { modifiedFrom: iso(start), modifiedTo: iso(end) };
}

/** Run one bounded, read-only Beds24 reservation sync pass. */
export async function runBeds24ReservationSyncOnce({ client, db, now = new Date(), lookbackMs = DEFAULT_LOOKBACK_MS, overlapMs = DEFAULT_OVERLAP_MS } = {}) {
  if (!client || typeof client.readBookings !== 'function' || typeof client.propertyId !== 'string' || typeof client.roomId !== 'string') {
    throw new TypeError('client is required');
  }
  if (!db) throw new TypeError('db is required');
  if (!Number.isFinite(lookbackMs) || lookbackMs <= 0 || !Number.isFinite(overlapMs) || overlapMs < 0) throw new TypeError('invalid_worker_window');
  const current = iso(now);
  const prior = readBeds24SyncState(db).cursor?.cursor ?? null;
  if (prior && (!ISO.test(prior) || !Number.isFinite(Date.parse(prior)) || Date.parse(prior) > Date.parse(current))) {
    return { state: 'unknown', reason: 'invalid_persisted_cursor', decisions: 0, conflicts: 0 };
  }
  const window = boundedWindow(current, prior, lookbackMs, overlapMs);
  const observation = await client.readBookings({ ...window, status: STATUS });
  if (observation?.state !== 'fresh' || !Array.isArray(observation?.data?.records)) {
    return { state: 'unknown', reason: observation?.reason ?? 'provider_observation_unknown', decisions: 0, conflicts: 0 };
  }
  const sync = projectBeds24ReservationSync({
    records: observation.data.records,
    mapping: { propertyId: client.propertyId, roomId: client.roomId },
  });
  if (sync.state !== 'fresh') {
    return { state: sync.state, reason: sync.reason ?? 'reservation_sync_unknown', decisions: 0, conflicts: sync.conflicts?.length ?? 0 };
  }
  const plan = persistBeds24ReservationSync({ db, source: 'beds24', cursor: window.modifiedTo, sync, observedAt: current, localReservations: localOccupancySnapshot(db, asDate(now).valueOf()) });
  return { state: plan.state, reason: plan.reason ?? null, decisions: plan.decisions.length, conflicts: plan.conflicts.length, window };
}

/** Start an opt-in local worker. The caller owns lifecycle and error handling. */
export function startBeds24ReservationSyncWorker({ intervalMs = 15 * 60_000, onError = () => {}, ...options } = {}) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1_000) throw new TypeError('invalid_worker_interval');
  let stopped = false;
  let running = null;
  const tick = () => {
    if (stopped || running) return;
    running = runBeds24ReservationSyncOnce(options).catch(onError).finally(() => { running = null; });
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return { runNow: tick, stop: () => { stopped = true; clearInterval(timer); } };
}
