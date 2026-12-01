import { createHash } from 'node:crypto';

const GENERIC_OTP_START = Object.freeze({
  status: 202,
  message: 'If this address is eligible, a code will arrive shortly.',
});
const GENERIC_OTP_FAILURE = Object.freeze({
  ok: false,
  code: 'INVALID_OR_EXPIRED_CODE',
  message: 'The code is invalid or expired.',
});

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function normalizedEmail(value) {
  return String(value).trim().toLowerCase();
}

function notFound() {
  const error = new Error('Resource not found');
  error.code = 'NOT_FOUND';
  return error;
}

function freshAuthRequired() {
  const error = new Error('Fresh multi-factor authentication required');
  error.code = 'FRESH_AUTH_REQUIRED';
  return error;
}

/**
 * Provider-neutral executable contract, not an authentication implementation.
 * In-memory state and fixture hooks are intentionally unsuitable for production.
 */
export class IdentityContract {
  constructor({
    now = () => Date.now(),
    codeFactory = () => '000000',
    tokenFactory = (() => {
      let sequence = 0;
      return (prefix) => `${prefix}-${++sequence}`;
    })(),
    otpTtlMs = 5 * 60_000,
    otpMaxAttempts = 5,
    otpRateWindowMs = 10 * 60_000,
    otpStartsPerEmail = 3,
    otpStartsPerIp = 10,
    sessionTtlMs = 7 * 24 * 60 * 60_000,
    freshAuthMs = 5 * 60_000,
  } = {}) {
    Object.assign(this, {
      now,
      codeFactory,
      tokenFactory,
      otpTtlMs,
      otpMaxAttempts,
      otpRateWindowMs,
      otpStartsPerEmail,
      otpStartsPerIp,
      sessionTtlMs,
      freshAuthMs,
    });
    this.users = new Map();
    this.reservations = new Map();
    this.inviteGrants = new Map();
    this.otpChallenges = [];
    this.otpStarts = [];
    this.sessions = new Map();
    this.emailChanges = new Map();
    this.audit = [];
    this.sequence = 0;
  }

  addUser({ id, email, role = 'customer' }) {
    this.users.set(id, { id, email: normalizedEmail(email), role });
  }

  addReservation({ id, primaryCustomerId, itinerary, welcome, billing }) {
    this.reservations.set(id, {
      id,
      primaryCustomerId,
      itinerary,
      welcome,
      billing,
    });
  }

  addInviteGrant({ id, reservationId, userId, expiresAt, welcomeReleased = false }) {
    this.inviteGrants.set(id, {
      id,
      reservationId,
      userId,
      expiresAt,
      welcomeReleased,
      revokedAt: null,
    });
  }

  revokeInviteGrant(id, actorId) {
    const grant = this.inviteGrants.get(id);
    if (!grant) throw notFound();
    grant.revokedAt = this.now();
    this.#audit('invite.revoked', actorId, { grantId: id, reservationId: grant.reservationId });
  }

  requestOtp(email, ip) {
    const at = this.now();
    const address = normalizedEmail(email);
    const recent = this.otpStarts.filter((entry) => at - entry.at < this.otpRateWindowMs);
    const emailCount = recent.filter((entry) => entry.emailHash === hash(address)).length;
    const ipCount = recent.filter((entry) => entry.ipHash === hash(ip)).length;
    this.otpStarts.push({ at, emailHash: hash(address), ipHash: hash(ip) });

    if (emailCount >= this.otpStartsPerEmail || ipCount >= this.otpStartsPerIp) {
      this.#audit('otp.rate_limited', null, { emailHash: hash(address), ipHash: hash(ip) });
      return { ...GENERIC_OTP_START };
    }

    const user = [...this.users.values()].find((candidate) => candidate.email === address);
    const challengeId = `challenge-${++this.sequence}`;
    const code = this.codeFactory(challengeId);
    this.otpChallenges.push({
      id: challengeId,
      emailHash: hash(address),
      userId: user?.id ?? null,
      secretHash: hash(`${challengeId}:${code}`),
      expiresAt: at + this.otpTtlMs,
      attempts: 0,
      consumedAt: null,
    });
    this.#audit('otp.requested', user?.id ?? null, { challengeId });
    return { ...GENERIC_OTP_START };
  }

  verifyOtp(email, code, { ip = 'unknown', device = 'Unknown device' } = {}) {
    const addressHash = hash(normalizedEmail(email));
    const challenge = this.otpChallenges
      .filter((candidate) => candidate.emailHash === addressHash)
      .at(-1);

    if (!challenge) {
      this.#audit('otp.failed', null, { reason: 'missing', ipHash: hash(ip) });
      return { ...GENERIC_OTP_FAILURE };
    }
    if (challenge.consumedAt !== null) {
      this.#audit('otp.replayed', challenge.userId, { challengeId: challenge.id });
      return { ...GENERIC_OTP_FAILURE };
    }
    if (this.now() >= challenge.expiresAt) {
      this.#audit('otp.failed', challenge.userId, { challengeId: challenge.id, reason: 'expired' });
      return { ...GENERIC_OTP_FAILURE };
    }
    challenge.attempts += 1;
    const valid = challenge.attempts <= this.otpMaxAttempts
      && challenge.userId !== null
      && hash(`${challenge.id}:${code}`) === challenge.secretHash;
    if (!valid) {
      this.#audit('otp.failed', challenge.userId, {
        challengeId: challenge.id,
        reason: challenge.attempts >= this.otpMaxAttempts ? 'attempt_limit' : 'invalid',
      });
      return { ...GENERIC_OTP_FAILURE };
    }

    challenge.consumedAt = this.now();
    const session = this.issueFixtureSession({
      userId: challenge.userId,
      assurance: 'aal1',
      authTime: this.now(),
      device,
    });
    this.#audit('otp.succeeded', challenge.userId, { challengeId: challenge.id, sessionId: session.id });
    return { ok: true, sessionToken: session.token };
  }

  issueFixtureSession({ userId, assurance = 'aal1', authTime = this.now(), device = 'Fixture device' }) {
    if (!this.users.has(userId)) throw new Error('Fixture user missing');
    const id = `session-${++this.sequence}`;
    const token = this.tokenFactory('session');
    this.sessions.set(id, {
      id,
      userId,
      tokenHash: hash(token),
      assurance,
      authTime,
      device,
      createdAt: this.now(),
      expiresAt: this.now() + this.sessionTtlMs,
      revokedAt: null,
    });
    return { id, token };
  }

  authenticate(token) {
    const tokenHash = hash(String(token));
    const session = [...this.sessions.values()].find((candidate) => candidate.tokenHash === tokenHash);
    if (!session || session.revokedAt !== null || this.now() >= session.expiresAt) {
      const error = new Error('Session invalid');
      error.code = 'UNAUTHENTICATED';
      throw error;
    }
    return { ...session, user: this.users.get(session.userId) };
  }

  listSessions(token) {
    const actor = this.authenticate(token);
    return [...this.sessions.values()]
      .filter((session) => session.userId === actor.userId)
      .map(({ id, device, createdAt, expiresAt, revokedAt }) => ({ id, device, createdAt, expiresAt, revokedAt }));
  }

  revokeSession(token, sessionId) {
    const actor = this.authenticate(token);
    const target = this.sessions.get(sessionId);
    if (!target || target.userId !== actor.userId) throw notFound();
    target.revokedAt = this.now();
    this.#audit('session.revoked', actor.userId, { sessionId });
  }

  viewReservation(token, reservationId) {
    const actor = this.authenticate(token);
    const reservation = this.reservations.get(reservationId);
    if (!reservation) throw notFound();
    if (reservation.primaryCustomerId === actor.userId) {
      return {
        id: reservation.id,
        itinerary: reservation.itinerary,
        welcome: reservation.welcome,
        billing: reservation.billing,
        permissions: ['view_billing', 'request_change', 'cancel', 'invite_traveler'],
      };
    }
    const grant = [...this.inviteGrants.values()].find((candidate) =>
      candidate.reservationId === reservationId
      && candidate.userId === actor.userId
      && candidate.revokedAt === null
      && this.now() < candidate.expiresAt);
    if (!grant) {
      this.#audit('reservation.access_denied', actor.userId, { reservationId });
      throw notFound();
    }
    return {
      id: reservation.id,
      itinerary: reservation.itinerary,
      welcome: grant.welcomeReleased ? reservation.welcome : { state: 'locked' },
      permissions: [],
    };
  }

  performOwnerAction(token, action, targetId) {
    const actor = this.authenticate(token);
    if (actor.user.role !== 'owner'
      || actor.assurance !== 'aal2'
      || this.now() - actor.authTime > this.freshAuthMs) {
      this.#audit('owner.action_denied', actor.userId, { action, targetId });
      throw freshAuthRequired();
    }
    this.#audit('owner.action_completed', actor.userId, { action, targetId, sessionId: actor.id });
    return { ok: true };
  }

  requestEmailChange(token, newEmail) {
    const actor = this.authenticate(token);
    if (this.now() - actor.authTime > this.freshAuthMs) throw freshAuthRequired();
    const changeId = `email-change-${++this.sequence}`;
    const code = this.codeFactory(changeId);
    this.emailChanges.set(changeId, {
      id: changeId,
      userId: actor.userId,
      newEmail: normalizedEmail(newEmail),
      secretHash: hash(`${changeId}:${code}`),
      expiresAt: this.now() + this.otpTtlMs,
      consumedAt: null,
    });
    this.#audit('email_change.requested', actor.userId, { changeId });
    return { status: 202, changeId };
  }

  confirmEmailChange(token, changeId, code) {
    const actor = this.authenticate(token);
    const change = this.emailChanges.get(changeId);
    if (!change || change.userId !== actor.userId || change.consumedAt !== null
      || this.now() >= change.expiresAt || hash(`${changeId}:${code}`) !== change.secretHash) {
      const error = new Error('Verification failed');
      error.code = 'INVALID_OR_EXPIRED_CODE';
      throw error;
    }
    change.consumedAt = this.now();
    this.users.get(actor.userId).email = change.newEmail;
    this.#audit('email_change.confirmed', actor.userId, { changeId });
    return { ok: true };
  }

  assistReservationClaim(token, { customerId, reservationId, proof, reasonCode }) {
    const actor = this.authenticate(token);
    if (actor.user.role !== 'owner'
      || actor.assurance !== 'aal2'
      || this.now() - actor.authTime > this.freshAuthMs) {
      throw freshAuthRequired();
    }
    const generic = {
      status: 202,
      message: 'The claim has been recorded for verified processing.',
    };
    const reservation = this.reservations.get(reservationId);
    const validProof = proof?.purpose === 'reservation_claim'
      && proof.subjectId === customerId
      && this.now() < proof.expiresAt;
    if (!reservation || reservation.primaryCustomerId !== null || !this.users.has(customerId)
      || !validProof || reasonCode !== 'verified_historical_booking') {
      this.#audit('reservation_claim.denied', actor.userId, { reservationId, reason: 'verification_failed' });
      return generic;
    }
    reservation.primaryCustomerId = customerId;
    this.#audit('reservation_claim.completed', actor.userId, { reservationId, customerId, reasonCode });
    return generic;
  }

  auditEvents() {
    return structuredClone(this.audit);
  }

  #audit(type, actorId, metadata) {
    this.audit.push({
      id: `audit-${this.audit.length + 1}`,
      at: this.now(),
      type,
      actorId,
      metadata,
    });
  }
}

export const contractMessages = { GENERIC_OTP_START, GENERIC_OTP_FAILURE };
