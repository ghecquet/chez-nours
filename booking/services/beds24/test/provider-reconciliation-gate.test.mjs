import test from 'node:test';
import assert from 'node:assert/strict';
import { assessProviderBlockReconciliation } from '../src/provider-reconciliation-gate.mjs';

const command = { providerBookingId: '95700262', propertyId: '900001', roomId: '900002', arrival: '2027-06-11', departure: '2027-06-14' };
const bookings = (status = 'confirmed') => ({ state: 'fresh', data: { records: [{ id: 95700262, propertyId: '900001', roomId: '900002', arrival: command.arrival, departure: command.departure, status }] } });
const availability = (value) => ({ state: 'fresh', data: { availability: { '2027-06-11': value, '2027-06-12': value, '2027-06-13': value } } });

test('requires exact booking identity and closed availability before an occupied block is accepted', () => {
  const result = assessProviderBlockReconciliation({ command, phase: 'occupied', bookings: bookings(), availability: availability(false) });
  assert.equal(result.state, 'reconciled');
  assert.equal(result.phase, 'occupied');
  const mismatch = assessProviderBlockReconciliation({ command, phase: 'occupied', bookings: bookings(), availability: availability(true) });
  assert.equal(mismatch.state, 'manual_review');
  assert.equal(mismatch.reason, 'provider_observations_disagree');
});

test('requires cancelled booking and restored availability before release', () => {
  const result = assessProviderBlockReconciliation({ command, phase: 'released', bookings: bookings('cancelled'), availability: availability(true) });
  assert.equal(result.state, 'reconciled');
  const stale = assessProviderBlockReconciliation({ command, phase: 'released', bookings: bookings('cancelled'), availability: { state: 'unknown', data: null } });
  assert.equal(stale.state, 'manual_review');
});

test('fails closed for duplicate or mismatched provider records', () => {
  const duplicate = { state: 'fresh', data: { records: [bookings().data.records[0], { ...bookings().data.records[0] }] } };
  const result = assessProviderBlockReconciliation({ command, phase: 'occupied', bookings: duplicate, availability: availability(false) });
  assert.equal(result.state, 'manual_review');
  assert.equal(result.booking.reason, 'provider_booking_ambiguous');
});
