import test from 'node:test';
import assert from 'node:assert/strict';
import { projectOwnerCalendar } from '../src/owner-calendar.mjs';

test('labels sources and closes sales on an overlap', () => {
  const projection = projectOwnerCalendar({
    channelState: 'fresh',
    localReservations: [{ id: 'direct-1', checkIn: '2026-12-10', checkOut: '2026-12-12', status: 'CONFIRMED' }],
    beds24Reservations: [{ externalReservationId: 'provider-secret', arrival: '2026-12-11', departure: '2026-12-13', state: 'confirmed' }],
  });
  assert.deepEqual(projection.items.map((item) => item.source), ['DIRECT', 'BEDS24']);
  assert.equal(projection.state, 'MANUAL_REVIEW');
  assert.equal(projection.salesState, 'CLOSED');
  assert.equal(projection.conflicts.length, 2);
  assert.equal(JSON.stringify(projection).includes('provider-secret'), false);
});

test('unknown channel state fails closed without provider payloads', () => {
  const projection = projectOwnerCalendar({ channelState: 'unknown', beds24Reservations: [{ id: 'beds24-1', arrival: '2026-11-04', departure: '2026-11-06' }] });
  assert.equal(projection.salesState, 'CLOSED');
  assert.equal(projection.state, 'MANUAL_REVIEW');
  assert.equal(projection.items[0].source, 'BEDS24');
});

test('cancelled and expired occupancy is excluded', () => {
  const projection = projectOwnerCalendar({ channelState: 'fresh', localReservations: [{ id: 'x', checkIn: '2026-11-04', checkOut: '2026-11-06', status: 'CANCELLED' }], localHolds: [{ id: 'h', checkIn: '2026-11-04', checkOut: '2026-11-06', status: 'EXPIRED' }] });
  assert.equal(projection.items.length, 0);
  assert.equal(projection.salesState, 'OPEN');
});
