import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEDS24_INFO_CODES,
  COMMUNICATION_EVENTS,
  assessAccessRelease,
  buildBeds24InfoCodePlan,
  buildCommunicationDecision,
  mapBeds24WebhookToCommunicationEvent,
} from '../src/communication-orchestrator.mjs';

const beforeWindow = new Date('2027-08-18T12:00:00.000Z');
const insideWindow = new Date('2027-08-19T12:00:00.000Z');

test('access remains blocked until payment, police validation and release window are complete', () => {
  const booking = {
    status: 'confirmed', checkIn: '2027-08-21', invoiceBalance: 300,
    policeRequired: true, bookingInfoCodes: [BEDS24_INFO_CODES.POLICE_REQUIRED],
  };
  const blocked = assessAccessRelease(booking, { now: beforeWindow });
  assert.equal(blocked.released, false);
  assert.deepEqual(blocked.reasons, ['PAYMENT_INCOMPLETE', 'POLICE_FORM_INCOMPLETE', 'RELEASE_WINDOW_NOT_OPEN']);

  const ready = assessAccessRelease({
    ...booking, invoiceBalance: 0,
    bookingInfoCodes: [BEDS24_INFO_CODES.POLICE_REQUIRED, BEDS24_INFO_CODES.POLICE_OK],
  }, { now: insideWindow });
  assert.equal(ready.released, true);
  assert.deepEqual(ready.reasons, []);
});

test('cancelled bookings always revoke access even if paid and validated', () => {
  const result = buildBeds24InfoCodePlan({
    status: 'cancelled', checkIn: '2027-08-21', invoiceBalance: 0,
    bookingInfoCodes: [BEDS24_INFO_CODES.POLICE_OK],
  }, { now: insideWindow });
  assert.equal(result.access.released, false);
  assert.equal(result.access.revoked, true);
  assert.ok(result.add.includes(BEDS24_INFO_CODES.ACCESS_REVOKED));
  assert.ok(!result.add.includes(BEDS24_INFO_CODES.ACCESS_RELEASED));
});

test('Beds24 webhook statuses map to stable communication events', () => {
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'new' }), COMMUNICATION_EVENTS.BOOKING_CREATED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'modify' }), COMMUNICATION_EVENTS.BOOKING_MODIFIED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'cancel' }), COMMUNICATION_EVENTS.BOOKING_CANCELLED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'message' }), COMMUNICATION_EVENTS.GUEST_MESSAGE);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'unexpected' }), COMMUNICATION_EVENTS.DELIVERY_EXCEPTION);
});

test('communication decision keeps content in Beds24 and gates arrival guide', () => {
  const decision = buildCommunicationDecision({
    status: 'confirmed', checkIn: '2027-08-21', invoiceBalance: 0,
    policeRequired: false, status: 'new',
  }, { now: insideWindow });
  assert.equal(decision.source, 'BEDS24');
  assert.equal(decision.access.released, true);
  const arrivalGuide = decision.plan.find((entry) => entry.event === COMMUNICATION_EVENTS.PRE_ARRIVAL_2);
  assert.equal(arrivalGuide.enabled, true);
  assert.equal(arrivalGuide.templateId, 'CN_ARRIVAL_GUIDE');
  assert.equal(Object.prototype.hasOwnProperty.call(decision, 'accessCode'), false);
});

test('communication decision marks gated guide blocked before release window', () => {
  const decision = buildCommunicationDecision({
    status: 'confirmed', checkIn: '2027-08-21', invoiceBalance: 0,
    policeRequired: false,
  }, { now: beforeWindow });
  assert.equal(decision.access.released, false);
  const guide = decision.plan.find((entry) => entry.event === COMMUNICATION_EVENTS.PRE_ARRIVAL_2);
  assert.equal(guide.enabled, false);
  assert.ok(guide.blockedReasons.includes('RELEASE_WINDOW_NOT_OPEN'));
});

