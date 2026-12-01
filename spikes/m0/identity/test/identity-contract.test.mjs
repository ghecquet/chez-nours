import assert from 'node:assert/strict';
import test from 'node:test';
import { IdentityContract } from '../src/identity-contract.mjs';

function fixture() {
  let now = Date.parse('2026-10-29T10:00:00Z');
  const codes = new Map();
  const model = new IdentityContract({
    now: () => now,
    codeFactory: (id) => {
      const code = String(100000 + codes.size);
      codes.set(id, code);
      return code;
    },
  });
  model.addUser({ id: 'customer-a', email: 'Alice@example.com' });
  model.addUser({ id: 'customer-b', email: 'bob@example.com' });
  model.addUser({ id: 'traveler', email: 'traveler@example.com' });
  model.addUser({ id: 'owner', email: 'owner@example.com', role: 'owner' });
  model.addReservation({
    id: 'reservation-a',
    primaryCustomerId: 'customer-a',
    itinerary: { checkIn: '2027-01-10', checkOut: '2027-01-12' },
    welcome: { state: 'released', accessInstructions: 'sensitive-fixture' },
    billing: { total: 120000, currency: 'EUR' },
  });
  model.addInviteGrant({
    id: 'grant-a',
    reservationId: 'reservation-a',
    userId: 'traveler',
    expiresAt: now + 86_400_000,
    welcomeReleased: true,
  });
  return {
    model,
    codes,
    advance: (milliseconds) => { now += milliseconds; },
    lastCode: () => [...codes.values()].at(-1),
  };
}

test('OTP start is non-enumerating for known, unknown, and rate-limited addresses', () => {
  const { model } = fixture();
  const known = model.requestOtp('alice@example.com', '192.0.2.10');
  const unknown = model.requestOtp('nobody@example.com', '192.0.2.10');
  model.requestOtp('alice@example.com', '192.0.2.10');
  model.requestOtp('alice@example.com', '192.0.2.10');
  const limited = model.requestOtp('alice@example.com', '192.0.2.10');
  assert.deepEqual(known, unknown);
  assert.deepEqual(known, limited);
  assert.ok(model.auditEvents().some((event) => event.type === 'otp.rate_limited'));
});

test('OTP is single-use and replay fails with the same generic response as an invalid code', () => {
  const { model, lastCode } = fixture();
  model.requestOtp('alice@example.com', '192.0.2.10');
  const code = lastCode();
  const success = model.verifyOtp('alice@example.com', code);
  const replay = model.verifyOtp('alice@example.com', code);
  const invalid = model.verifyOtp('alice@example.com', '999999');
  assert.equal(success.ok, true);
  assert.deepEqual(replay, invalid);
  assert.ok(model.auditEvents().some((event) => event.type === 'otp.replayed'));
});

test('expired OTP and attempt-limited OTP fail closed', () => {
  const { model, lastCode, advance } = fixture();
  model.requestOtp('alice@example.com', '192.0.2.10');
  advance(5 * 60_000);
  assert.equal(model.verifyOtp('alice@example.com', lastCode()).ok, false);
  model.requestOtp('bob@example.com', '192.0.2.11');
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(model.verifyOtp('bob@example.com', '999999').ok, false);
  }
  assert.equal(model.verifyOtp('bob@example.com', lastCode()).ok, false);
});

test('customer reservation access is object-scoped and cross-customer access is concealed', () => {
  const { model } = fixture();
  const alice = model.issueFixtureSession({ userId: 'customer-a' });
  const bob = model.issueFixtureSession({ userId: 'customer-b' });
  assert.equal(model.viewReservation(alice.token, 'reservation-a').billing.currency, 'EUR');
  assert.throws(() => model.viewReservation(bob.token, 'reservation-a'), { code: 'NOT_FOUND' });
});

test('traveler projection excludes billing and controls, then revocation denies access', () => {
  const { model } = fixture();
  const traveler = model.issueFixtureSession({ userId: 'traveler' });
  const view = model.viewReservation(traveler.token, 'reservation-a');
  assert.deepEqual(Object.keys(view).sort(), ['id', 'itinerary', 'permissions', 'welcome']);
  assert.deepEqual(view.permissions, []);
  assert.equal('billing' in view, false);
  model.revokeInviteGrant('grant-a', 'customer-a');
  assert.throws(() => model.viewReservation(traveler.token, 'reservation-a'), { code: 'NOT_FOUND' });
});

test('expired traveler grant denies the same concealed reservation lookup', () => {
  const { model, advance } = fixture();
  const traveler = model.issueFixtureSession({ userId: 'traveler' });
  advance(86_400_000);
  assert.throws(() => model.viewReservation(traveler.token, 'reservation-a'), { code: 'NOT_FOUND' });
});

test('revoked and expired sessions fail on the next server authorization check', () => {
  const { model, advance } = fixture();
  const current = model.issueFixtureSession({ userId: 'customer-a' });
  const other = model.issueFixtureSession({ userId: 'customer-a' });
  assert.equal(model.listSessions(current.token).length, 2);
  model.revokeSession(current.token, other.id);
  assert.throws(() => model.authenticate(other.token), { code: 'UNAUTHENTICATED' });
  advance(7 * 24 * 60 * 60_000);
  assert.throws(() => model.authenticate(current.token), { code: 'UNAUTHENTICATED' });
});

test('owner high-impact action requires owner role, aal2, and fresh authentication', () => {
  const { model, advance } = fixture();
  const customer = model.issueFixtureSession({ userId: 'customer-a', assurance: 'aal2' });
  const ownerAal1 = model.issueFixtureSession({ userId: 'owner', assurance: 'aal1' });
  const owner = model.issueFixtureSession({ userId: 'owner', assurance: 'aal2' });
  assert.throws(() => model.performOwnerAction(customer.token, 'refund', 'reservation-a'), { code: 'FRESH_AUTH_REQUIRED' });
  assert.throws(() => model.performOwnerAction(ownerAal1.token, 'refund', 'reservation-a'), { code: 'FRESH_AUTH_REQUIRED' });
  assert.deepEqual(model.performOwnerAction(owner.token, 'refund', 'reservation-a'), { ok: true });
  advance(5 * 60_000 + 1);
  assert.throws(() => model.performOwnerAction(owner.token, 'refund', 'reservation-a'), { code: 'FRESH_AUTH_REQUIRED' });
});

test('email changes do not link or mutate identity until fresh-session proof is confirmed', () => {
  const { model, lastCode, advance } = fixture();
  const fresh = model.issueFixtureSession({ userId: 'customer-a' });
  const pending = model.requestEmailChange(fresh.token, 'new@example.com');
  assert.equal(model.users.get('customer-a').email, 'alice@example.com');
  assert.throws(() => model.confirmEmailChange(fresh.token, pending.changeId, '999999'), { code: 'INVALID_OR_EXPIRED_CODE' });
  model.confirmEmailChange(fresh.token, pending.changeId, lastCode());
  assert.equal(model.users.get('customer-a').email, 'new@example.com');
  advance(5 * 60_000 + 1);
  assert.throws(() => model.requestEmailChange(fresh.token, 'later@example.com'), { code: 'FRESH_AUTH_REQUIRED' });
});

test('owner-assisted old reservation claim needs fresh aal2 and unexpired subject-bound proof', () => {
  const { model, advance } = fixture();
  model.addReservation({
    id: 'old-unlinked',
    primaryCustomerId: null,
    itinerary: { checkIn: '2024-01-10', checkOut: '2024-01-12' },
    welcome: { state: 'expired' },
    billing: { total: 90000, currency: 'EUR' },
  });
  const owner = model.issueFixtureSession({ userId: 'owner', assurance: 'aal2' });
  const invalid = model.assistReservationClaim(owner.token, {
    customerId: 'customer-a',
    reservationId: 'guessed-reference',
    proof: { purpose: 'reservation_claim', subjectId: 'customer-a', expiresAt: Date.parse('2026-10-29T10:10:00Z') },
    reasonCode: 'verified_historical_booking',
  });
  const valid = model.assistReservationClaim(owner.token, {
    customerId: 'customer-a',
    reservationId: 'old-unlinked',
    proof: { purpose: 'reservation_claim', subjectId: 'customer-a', expiresAt: Date.parse('2026-10-29T10:10:00Z') },
    reasonCode: 'verified_historical_booking',
  });
  assert.deepEqual(invalid, valid);
  assert.equal(model.reservations.get('old-unlinked').primaryCustomerId, 'customer-a');
  advance(5 * 60_000 + 1);
  assert.throws(() => model.assistReservationClaim(owner.token, {
    customerId: 'customer-b',
    reservationId: 'old-unlinked',
    proof: { purpose: 'reservation_claim', subjectId: 'customer-b', expiresAt: Date.parse('2026-10-29T10:20:00Z') },
    reasonCode: 'verified_historical_booking',
  }), { code: 'FRESH_AUTH_REQUIRED' });
});

test('audit evidence contains event IDs but no raw OTP, session token, or email', () => {
  const { model, lastCode } = fixture();
  model.requestOtp('alice@example.com', '192.0.2.10');
  const rawCode = lastCode();
  const auth = model.verifyOtp('alice@example.com', rawCode);
  const serialized = JSON.stringify(model.auditEvents());
  assert.equal(serialized.includes(rawCode), false);
  assert.equal(serialized.includes(auth.sessionToken), false);
  assert.equal(serialized.includes('alice@example.com'), false);
  assert.ok(model.auditEvents().every((event) => event.id && event.at && event.type));
});
