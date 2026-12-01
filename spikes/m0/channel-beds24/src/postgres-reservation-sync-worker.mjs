import { randomUUID } from 'node:crypto';
import { projectBeds24ReservationSync } from './reservation-sync-projection.mjs';

const STATUS = Object.freeze(['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry']);
const DAY = 86_400_000;

function iso(value) { return new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z'); }

export async function runPostgresBeds24ReservationSyncOnce({ client, database, now = new Date(), lookbackMs = 30 * DAY, overlapMs = 5 * 60_000 } = {}) {
  if (!client || !database) throw new TypeError('client and database are required');
  const current = iso(now);
  const prior = (await database.query(`SELECT cursor FROM provider_sync_state WHERE provider = 'beds24'`)).rows[0]?.cursor;
  const start = prior ? new Date(new Date(prior).valueOf() - overlapMs) : new Date(new Date(now).valueOf() - lookbackMs);
  const observation = await client.readBookings({ modifiedFrom: iso(start), modifiedTo: current, status: STATUS });
  if (observation?.state !== 'fresh' || !Array.isArray(observation?.data?.records)) return { state: 'unknown', reason: observation?.reason ?? 'provider_observation_unknown', decisions: 0, conflicts: 0 };
  const existing = (await database.query(`SELECT external_reservation_id AS "externalReservationId", version, arrival, departure, state, source, timestamps FROM provider_reservations WHERE provider = 'beds24'`)).rows.map((row) => ({ ...row, version: new Date(row.version).toISOString(), stay: { arrival: String(row.arrival).slice(0, 10), departure: String(row.departure).slice(0, 10) } }));
  const sync = projectBeds24ReservationSync({ records: observation.data.records, mapping: { propertyId: client.propertyId, roomId: client.roomId }, existing });
  if (sync.state !== 'fresh') {
    await database.query(`INSERT INTO provider_sync_conflicts(id, provider, reason, details) VALUES ($1, 'beds24', $2, $3::jsonb)`, [randomUUID(), sync.reason ?? 'unknown', JSON.stringify(sync.conflicts ?? [])]);
    return { state: sync.state, reason: sync.reason, decisions: 0, conflicts: sync.conflicts?.length ?? 0 };
  }
  await database.transaction(async (tx) => {
    for (const event of sync.data.events) {
      await tx.query(
        `INSERT INTO provider_reservations(provider, external_reservation_id, arrival, departure, state, source, version, timestamps)
         VALUES ('beds24', $1, $2::date, $3::date, $4, $5, $6, $7::jsonb)
         ON CONFLICT (provider, external_reservation_id) DO UPDATE SET arrival = EXCLUDED.arrival, departure = EXCLUDED.departure, state = EXCLUDED.state, source = EXCLUDED.source, version = EXCLUDED.version, timestamps = EXCLUDED.timestamps, updated_at = clock_timestamp()`,
        [event.externalReservationId, event.stay.arrival, event.stay.departure, event.state, event.source, event.version, JSON.stringify(event.timestamps)],
      );
    }
    await tx.query(`INSERT INTO provider_sync_state(provider, cursor) VALUES ('beds24', $1) ON CONFLICT (provider) DO UPDATE SET cursor = EXCLUDED.cursor, updated_at = clock_timestamp()`, [current]);
  });
  return { state: 'fresh', reason: null, decisions: sync.data.events.length, conflicts: 0, cursor: current };
}

export function startPostgresBeds24ReservationSyncWorker({ intervalMs = 15 * 60_000, onError = () => {}, ...options } = {}) {
  let stopped = false; let running = null;
  const runOnce = () => runPostgresBeds24ReservationSyncOnce(options);
  const tick = () => { if (stopped || running) return; running = runOnce().catch(onError).finally(() => { running = null; }); };
  const timer = setInterval(tick, intervalMs); timer.unref?.();
  tick();
  return { runNow: tick, runOnce, stop: () => { stopped = true; clearInterval(timer); } };
}
