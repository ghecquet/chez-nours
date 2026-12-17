const ACTIVE = new Set(['confirmed', 'request', 'new', 'black']);

function datesBetween(arrival, departure) {
  const start = Date.parse(`${arrival}T00:00:00.000Z`);
  const end = Date.parse(`${departure}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return [];
  const dates = [];
  for (let cursor = start; cursor < end; cursor += 86400000) dates.push(new Date(cursor).toISOString().slice(0, 10));
  return dates;
}

function availabilityState(observation, dates, expectedAvailable) {
  if (observation?.state !== 'fresh' || !observation.data?.availability || typeof observation.data.availability !== 'object') {
    return { state: 'unknown', reason: 'availability_not_fresh' };
  }
  const mismatches = dates.filter((date) => observation.data.availability[date] !== expectedAvailable);
  return mismatches.length ? { state: 'conflict', reason: 'availability_mismatch', dates: mismatches } : { state: 'fresh', reason: null, dates: [] };
}

function bookingState(observation, command, expectedStatus) {
  if (observation?.state !== 'fresh' || !Array.isArray(observation.data?.records)) return { state: 'unknown', reason: 'bookings_not_fresh' };
  const matches = observation.data.records.filter((row) => String(row.id) === String(command.providerBookingId)
    && String(row.propertyId) === String(command.propertyId) && String(row.roomId) === String(command.roomId)
    && row.arrival === command.arrival && row.departure === command.departure);
  if (matches.length !== 1) return { state: 'conflict', reason: matches.length === 0 ? 'provider_booking_missing' : 'provider_booking_ambiguous', count: matches.length };
  return matches[0].status === expectedStatus || (expectedStatus === 'active' && ACTIVE.has(matches[0].status))
    ? { state: 'fresh', reason: null, record: matches[0] }
    : { state: 'conflict', reason: 'provider_booking_status_mismatch', status: matches[0].status };
}

/**
 * Provider observations must agree before local inventory changes state.
 * This gate has no side effects and never infers self-origin from dates alone.
 */
export function assessProviderBlockReconciliation({ command, bookings, availability, phase } = {}) {
  if (!command || !/^(\d{1,16})$/.test(String(command.providerBookingId ?? ''))
    || !command.propertyId || !command.roomId || !command.arrival || !command.departure) {
    return Object.freeze({ state: 'manual_review', reason: 'invalid_reconciliation_command' });
  }
  if (!['occupied', 'released'].includes(phase)) return Object.freeze({ state: 'manual_review', reason: 'invalid_reconciliation_phase' });
  const dates = datesBetween(command.arrival, command.departure);
  if (!dates.length) return Object.freeze({ state: 'manual_review', reason: 'invalid_reconciliation_dates' });
  const expectedStatus = phase === 'occupied' ? 'active' : 'cancelled';
  const booking = bookingState(bookings, command, expectedStatus);
  const availabilityCheck = availabilityState(availability, dates, phase === 'released');
  if (booking.state !== 'fresh' || availabilityCheck.state !== 'fresh') {
    return Object.freeze({ state: 'manual_review', reason: 'provider_observations_disagree', phase, booking, availability: availabilityCheck });
  }
  return Object.freeze({ state: 'reconciled', phase, booking: booking.record, dates, availability: availabilityCheck });
}
