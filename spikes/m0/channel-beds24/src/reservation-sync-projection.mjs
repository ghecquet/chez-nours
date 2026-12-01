const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_ZONE = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const STATUS_MAP = Object.freeze({
  confirmed: 'confirmed',
  request: 'pending',
  new: 'pending',
  cancelled: 'cancelled',
  black: 'blocked',
  inquiry: 'inquiry',
});

function unknown(reason, conflicts = []) {
  return Object.freeze({ state: 'unknown', reason, conflicts: Object.freeze(conflicts), data: null });
}

function conflict(reason, conflicts) {
  return Object.freeze({ state: 'conflict', reason, conflicts: Object.freeze(conflicts), data: null });
}

function normalizedId(value) {
  const text = String(value ?? '');
  if (!/^\d{1,16}$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1) return null;
  return text;
}

function date(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value ? value : null;
}

function timestamp(value, optional = false) {
  if ((value === undefined || value === null || value === '') && optional) return null;
  if (typeof value !== 'string' || !DATE_TIME_ZONE.test(value)) return null;
  if (!date(value.slice(0, 10))) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.valueOf()) ? parsed.toISOString() : null;
}

function normalizeRecord(raw, propertyId, roomId) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'malformed_reservation' };
  const externalReservationId = normalizedId(raw.id);
  const rawPropertyId = normalizedId(raw.propertyId);
  const rawRoomId = normalizedId(raw.roomId);
  if (!externalReservationId) return { error: 'malformed_reservation' };
  if (rawPropertyId !== propertyId || rawRoomId !== roomId) {
    return { error: 'mapping_mismatch', externalReservationId };
  }
  const arrival = date(raw.arrival);
  const departure = date(raw.departure);
  const state = STATUS_MAP[raw.status];
  const source = typeof raw.channel === 'string' && /^[a-z][a-z0-9]{0,31}$/.test(raw.channel) ? raw.channel : null;
  const modifiedAt = timestamp(raw.modifiedTime);
  const createdAt = timestamp(raw.bookingTime, true);
  const cancelledAt = timestamp(raw.cancelTime, true);
  if (!arrival || !departure || arrival >= departure || !state || !source || !modifiedAt
    || (raw.bookingTime != null && raw.bookingTime !== '' && !createdAt)
    || (raw.cancelTime != null && raw.cancelTime !== '' && !cancelledAt)) {
    return { error: 'malformed_reservation', externalReservationId };
  }
  return {
    event: Object.freeze({
      externalReservationId,
      stay: Object.freeze({ arrival, departure }),
      state,
      source,
      version: modifiedAt,
      timestamps: Object.freeze({
        ...(createdAt ? { createdAt } : {}),
        modifiedAt,
        ...(cancelledAt ? { cancelledAt } : {}),
      }),
      conflict: null,
    }),
  };
}

function comparable(event) {
  return JSON.stringify({
    externalReservationId: event.externalReservationId,
    stay: event.stay,
    state: event.state,
    source: event.source,
    version: event.version,
    timestamps: event.timestamps,
  });
}

function validateMapping(mapping) {
  const propertyId = normalizedId(mapping?.propertyId);
  const roomId = normalizedId(mapping?.roomId);
  return propertyId && roomId ? { propertyId, roomId } : null;
}

/** Normalize read-only booking snapshots into provider-neutral, PII-free sync events. */
export function projectBeds24ReservationSync({ records, mapping, existing = [] } = {}) {
  const normalizedMapping = validateMapping(mapping);
  if (!normalizedMapping || !Array.isArray(records) || !Array.isArray(existing)) return unknown('invalid_sync_input');

  const grouped = new Map();
  for (const raw of records) {
    const result = normalizeRecord(raw, normalizedMapping.propertyId, normalizedMapping.roomId);
    if (result.error) return result.error === 'mapping_mismatch'
      ? conflict('reservation_mapping_mismatch', [{ code: result.error, externalReservationId: result.externalReservationId }])
      : unknown('malformed_reservation', result.externalReservationId
        ? [{ code: result.error, externalReservationId: result.externalReservationId }]
        : [{ code: result.error }]);
    const event = result.event;
    if (!grouped.has(event.externalReservationId)) grouped.set(event.externalReservationId, []);
    grouped.get(event.externalReservationId).push(event);
  }

  const existingById = new Map();
  for (const prior of existing) {
    if (!prior || typeof prior.externalReservationId !== 'string' || !timestamp(prior.version)
      || existingById.has(prior.externalReservationId)) return unknown('malformed_existing_sync_state');
    existingById.set(prior.externalReservationId, prior);
  }

  const events = [];
  for (const externalReservationId of [...grouped.keys()].sort()) {
    const versions = grouped.get(externalReservationId).sort((a, b) => a.version.localeCompare(b.version));
    const byVersion = new Map();
    for (const event of versions) {
      const key = event.version;
      const priorAtVersion = byVersion.get(key);
      if (priorAtVersion && comparable(priorAtVersion) !== comparable(event)) {
        return conflict('reservation_version_conflict', [{ code: 'same_version_different_payload', externalReservationId, version: key }]);
      }
      byVersion.set(key, event);
    }
    const latest = [...byVersion.values()].sort((a, b) => a.version.localeCompare(b.version)).at(-1);
    const prior = existingById.get(externalReservationId);
    if (prior && latest.version < prior.version) {
      return conflict('reservation_out_of_order', [{ code: 'older_than_applied_version', externalReservationId, version: latest.version }]);
    }
    if (prior && latest.version === prior.version) {
      if (comparable(prior) !== comparable(latest)) {
        return conflict('reservation_version_conflict', [{ code: 'same_version_different_payload', externalReservationId, version: latest.version }]);
      }
      continue;
    }
    events.push(Object.freeze({
      operation: prior ? (latest.state === 'cancelled' ? 'cancel' : 'modify') : (latest.state === 'cancelled' ? 'cancel' : 'create'),
      ...latest,
    }));
  }

  return Object.freeze({ state: 'fresh', conflicts: Object.freeze([]), data: Object.freeze({ events: Object.freeze(events) }) });
}
