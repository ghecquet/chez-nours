/**
 * Build the owner-facing occupancy projection from local and Beds24 observations.
 * This is deliberately a read-only, redacted boundary: no guest contact data or
 * provider payloads are returned and ambiguous channel state closes sales.
 */
function date(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null; }
function active(item) {
  const state = String(item?.state ?? item?.status ?? '').toLowerCase();
  return item?.occupies !== false && !['cancelled', 'canceled', 'expired', 'inquiry'].includes(state);
}
function normalize(item, source, index) {
  const arrival = date(item?.arrival ?? item?.checkIn);
  const departure = date(item?.departure ?? item?.checkOut);
  if (!arrival || !departure || arrival >= departure || !active(item)) return null;
  return {
    id: String(item?.id ?? item?.localId ?? `${source}-${index + 1}`),
    arrival, departure, source,
    status: String(item?.state ?? item?.status ?? 'active').toUpperCase(),
    occupies: true,
    conflict: false,
    conflictWith: [],
  };
}
function overlaps(a, b) { return a.arrival < b.departure && b.arrival < a.departure; }

export function projectOwnerCalendar({ localReservations = [], localHolds = [], beds24Reservations = [], channelState = 'unknown', generatedAt = new Date().toISOString() } = {}) {
  const items = [
    ...localReservations.map((item, index) => normalize(item, 'DIRECT', index)).filter(Boolean),
    ...localHolds.map((item, index) => normalize(item, 'HOLD', index)).filter(Boolean),
    ...beds24Reservations.map((item, index) => normalize(item, 'BEDS24', index)).filter(Boolean),
  ];
  items.sort((a, b) => `${a.arrival}:${a.id}`.localeCompare(`${b.arrival}:${b.id}`));
  for (let i = 0; i < items.length; i += 1) for (let j = i + 1; j < items.length; j += 1) {
    if (!overlaps(items[i], items[j])) continue;
    items[i].conflict = items[j].conflict = true;
    items[i].conflictWith.push(items[j].id); items[j].conflictWith.push(items[i].id);
  }
  const normalizedChannel = String(channelState).toLowerCase();
  const channelKnown = ['fresh', 'ready', 'healthy'].includes(normalizedChannel);
  const conflicts = items.filter((item) => item.conflict).length;
  const salesState = !channelKnown || conflicts ? 'CLOSED' : 'OPEN';
  return {
    generatedAt,
    sourcePolicy: 'BEDS24_READ_ONLY_PRIORITY',
    state: salesState === 'CLOSED' ? 'MANUAL_REVIEW' : 'READY',
    salesState,
    channel: { state: normalizedChannel, source: 'BEDS24', authoritative: true },
    conflicts: items.filter((item) => item.conflict).map((item) => ({ id: item.id, conflictWith: item.conflictWith })),
    items,
  };
}
