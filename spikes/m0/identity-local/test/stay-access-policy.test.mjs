import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateStayAccess, projectRetentionSchedule, STAY_ACCESS_DEFAULTS } from '../src/stay-access-policy.mjs';

test('keeps French stays locked until the configured release window', () => {
  const result = evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 2, now: '2026-12-08T10:00:00Z' });
  assert.equal(result.status, 'LOCKED');
  assert.equal(result.requiredPoliceForms, 0);
  assert.equal(result.released, false);
});

test('releases French stays at the configured lead time', () => {
  const result = evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 2, now: '2026-12-08T12:00:00+01:00' });
  assert.equal(result.status, 'RELEASED');
  assert.equal(result.released, true);
});

test('blocks foreign stays until every traveller police form is validated', () => {
  const result = evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'ES', travellerCount: 3, validatedPoliceFormCount: 2, now: '2026-12-09T12:00:00+01:00' });
  assert.equal(result.status, 'BLOCKED_POLICE_FORM');
  assert.equal(result.requiredPoliceForms, 3);
});

test('cancellation and revocation always win over the release window', () => {
  const args = { checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 1, now: '2026-12-09T12:00:00+01:00' };
  assert.equal(evaluateStayAccess({ ...args, cancelled: true }).status, 'CANCELLED');
  assert.equal(evaluateStayAccess({ ...args, revoked: true }).status, 'REVOKED');
});

test('access expires at checkout and uses configurable lead time', () => {
  const result = evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 1, now: '2026-12-13T12:00:00+01:00', config: { releaseLeadHours: 24 } });
  assert.equal(result.status, 'EXPIRED');
  assert.equal(new Date(result.releaseAt).toISOString(), '2026-12-09T11:00:00.000Z');
});

test('retention projection separates police, access-secret and customer-contact categories', () => {
  const result = projectRetentionSchedule({ checkIn: '2026-12-10', checkOut: '2026-12-13', policeFormValidatedAt: '2026-12-10T15:00:00Z', erasureRequestedAt: '2026-12-14T09:00:00Z' });
  assert.equal(result.policeForm.legalRetentionUntil, '2027-06-10');
  assert.equal(result.accessSecrets.revokeAt, '2026-12-13');
  assert.equal(result.customerContact.action, 'REVIEW_RESTRICTED_RETENTION');
  assert.equal(STAY_ACCESS_DEFAULTS.policeFormRetentionMonths, 6);
});

test('rejects malformed policy inputs rather than releasing by fallback', () => {
  assert.throws(() => evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 0 }), /travellerCount/);
  assert.throws(() => evaluateStayAccess({ checkIn: '2026-12-10', checkOut: '2026-12-13', bookerNationality: 'FR', travellerCount: 1, config: { releaseLeadHours: -1 } }), /releaseLeadHours/);
});
