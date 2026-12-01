const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return typeof value === 'string' && TIME.test(value) && validDate(value.slice(0, 10))
    && Number.isFinite(Date.parse(value));
}

function validStay(stay) {
  return stay && validDate(stay.arrival) && validDate(stay.departure) && stay.arrival < stay.departure;
}

function overlaps(a, b) {
  // Hotel stays are half-open intervals: checkout on another guest's arrival is allowed.
  return a.arrival < b.departure && b.arrival < a.departure;
}

function isActive(event) {
  return ['confirmed', 'pending', 'blocked'].includes(event.state);
}

function sameApplied(row, event) {
  return row.version === event.version
    && row.arrival === event.stay.arrival
    && row.departure === event.stay.departure
    && row.state === event.state;
}

function unknown(reason) {
  return Object.freeze({ state: 'unknown', reason, decisions: Object.freeze([]), conflicts: Object.freeze([]) });
}

/**
 * Build a local import plan from a fresh, already PII-free provider sync projection.
 * The function is pure: it neither changes localReservations nor writes to Beds24.
 * A conflict blocks the whole batch so callers cannot partially apply around a clash.
 */
export function reconcileExternalReservations({ sync, localReservations } = {}) {
  if (sync?.state !== 'fresh' || !Array.isArray(sync?.data?.events)) return unknown('fresh_sync_required');
  if (!Array.isArray(localReservations)) return unknown('invalid_local_reservations');

  const localIds = new Set();
  const externalIds = new Set();
  for (const row of localReservations) {
    if (!row || typeof row.id !== 'string' || !row.id || localIds.has(row.id)
      || !['local', 'external'].includes(row.authority)
      || (row.authority === 'external' && (typeof row.externalReservationId !== 'string'
        || !/^\d{1,16}$/.test(row.externalReservationId) || externalIds.has(row.externalReservationId)))
      || typeof row.occupies !== 'boolean' || !validStay({ arrival: row.arrival, departure: row.departure })
      || !['confirmed', 'pending', 'blocked', 'cancelled'].includes(row.state)
      || (row.authority === 'external' && !validTime(row.version))) return unknown('malformed_local_reservations');
    localIds.add(row.id);
    if (row.authority === 'external') externalIds.add(row.externalReservationId);
  }

  const seen = new Set();
  const decisions = [];
  const conflicts = [];
  for (const event of sync.data.events) {
    if (!event || !/^\d{1,16}$/.test(event.externalReservationId ?? '') || seen.has(event.externalReservationId)
      || !validStay(event.stay) || !validTime(event.version)
      || !['create', 'modify', 'cancel'].includes(event.operation)
      || !['confirmed', 'pending', 'blocked', 'inquiry', 'cancelled'].includes(event.state)
      || ((event.operation === 'cancel') !== (event.state === 'cancelled'))) {
      return unknown('malformed_sync_event');
    }
    seen.add(event.externalReservationId);
    const prior = localReservations.find((row) => row.authority === 'external'
      && row.externalReservationId === event.externalReservationId);

    if (prior && event.version < prior.version) {
      conflicts.push({ code: 'external_version_older_than_local', externalReservationId: event.externalReservationId });
      continue;
    }
    if (prior && event.version === prior.version) {
      if (sameApplied(prior, event)) decisions.push({ type: 'already_applied', externalReservationId: event.externalReservationId });
      else conflicts.push({ code: 'same_version_different_local_state', externalReservationId: event.externalReservationId });
      continue;
    }
    if ((event.operation === 'create' && prior) || (event.operation === 'modify' && !prior)) {
      conflicts.push({ code: 'sync_operation_local_state_mismatch', externalReservationId: event.externalReservationId });
      continue;
    }
    if (event.state === 'inquiry') {
      conflicts.push({ code: 'inquiry_requires_review', externalReservationId: event.externalReservationId });
      continue;
    }
    if (event.operation === 'cancel' || event.state === 'cancelled') {
      if (!prior) {
        decisions.push({ type: 'already_absent', externalReservationId: event.externalReservationId });
      } else {
        decisions.push({ type: 'cancel', externalReservationId: event.externalReservationId,
          localReservationId: prior.id, expectedVersion: prior.version, version: event.version,
          releasesStay: prior.occupies, stay: { arrival: prior.arrival, departure: prior.departure } });
      }
      continue;
    }

    const stay = { arrival: event.stay.arrival, departure: event.stay.departure };
    const blockers = localReservations.filter((row) => row.occupies
      && row.externalReservationId !== event.externalReservationId
      && overlaps(stay, { arrival: row.arrival, departure: row.departure }));
    if (blockers.length) {
      conflicts.push({ code: 'overlap_local_occupancy', externalReservationId: event.externalReservationId,
        conflictingReservationIds: blockers.map((row) => row.id).sort() });
      continue;
    }
    decisions.push({
      type: prior ? 'modify' : 'import',
      externalReservationId: event.externalReservationId,
      ...(prior ? { localReservationId: prior.id, expectedVersion: prior.version } : {}),
      version: event.version,
      state: event.state,
      source: event.source,
      stay,
      occupies: isActive(event),
    });
  }

  if (conflicts.length) return Object.freeze({ state: 'conflict', reason: 'manual_reconciliation_required',
    decisions: Object.freeze([]), conflicts: Object.freeze(conflicts) });
  return Object.freeze({ state: 'ready', decisions: Object.freeze(decisions.map(Object.freeze)), conflicts: Object.freeze([]) });
}
