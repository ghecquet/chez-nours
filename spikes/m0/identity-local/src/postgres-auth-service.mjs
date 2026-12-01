import { randomInt } from 'node:crypto';
import { keyedHash, normalizeEmail, randomToken, safeEqualHex, sha256 } from './security.mjs';

export const POSTGRES_GENERIC_START = Object.freeze({ message: 'If this address is eligible, a code will arrive shortly.' });

export class PostgresAuthError extends Error {
  constructor(code, status = 401) { super(code); this.name = 'PostgresAuthError'; this.code = code; this.status = status; }
}

export class PostgresAuthService {
  constructor({ repository, pepper, mailSink = null, now = () => Date.now(), otpTtlMs = 300000, otpMaxAttempts = 5, idleSessionMs = 1800000, absoluteSessionMs = 604800000 } = {}) {
    if (!repository || !repository.database) throw new TypeError('repository is required');
    if (!pepper) throw new TypeError('pepper is required');
    this.repository = repository;
    this.pepper = pepper;
    this.mailSink = mailSink;
    this.now = now;
    this.otpTtlMs = otpTtlMs;
    this.otpMaxAttempts = otpMaxAttempts;
    this.idleSessionMs = idleSessionMs;
    this.absoluteSessionMs = absoluteSessionMs;
  }

  async startOtp(rawEmail, ipAddress = 'unknown') {
    const normalized = normalizeEmail(rawEmail);
    const emailKey = normalized ?? `invalid:${sha256(String(rawEmail ?? ''))}`;
    const emailHash = keyedHash(this.pepper, `email:${emailKey}`);
    const customer = normalized ? await this.repository.findCustomerByEmail(normalized) : null;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const now = this.now();
    const challenge = await this.repository.createOtpChallenge({
      customerId: customer?.status === 'ACTIVE' ? customer.customer_id : null,
      emailHash,
      codeHash: keyedHash(this.pepper, `otp:${emailHash}:${code}`),
      requestIpHash: keyedHash(this.pepper, `ip:${ipAddress}`),
      expiresAt: new Date(now + this.otpTtlMs),
      maxAttempts: this.otpMaxAttempts,
    });
    if (customer?.status === 'ACTIVE' && this.mailSink) {
      try { this.mailSink.deliver({ to: normalized, code, challengeId: challenge.challenge_id, expiresAt: new Date(now + this.otpTtlMs).getTime() }); } catch { /* generic response */ }
    }
    return { ...POSTGRES_GENERIC_START };
  }

  async verifyOtp(rawEmail, code, { deviceLabel = 'Browser' } = {}) {
    const normalized = normalizeEmail(rawEmail);
    const emailKey = normalized ?? `invalid:${sha256(String(rawEmail ?? ''))}`;
    const emailHash = keyedHash(this.pepper, `email:${emailKey}`);
    const challenge = await this.repository.latestOtp(emailHash);
    const now = this.now();
    if (!challenge || challenge.consumed_at || challenge.superseded_at || now >= new Date(challenge.expires_at).getTime()) return null;
    if (Number(challenge.attempts) >= Number(challenge.max_attempts)) return null;
    const candidate = keyedHash(this.pepper, `otp:${emailHash}:${String(code ?? '')}`);
    const customer = challenge.customer_id ? await this.repository.database.query('SELECT id AS customer_id, role, status FROM customers WHERE id = $1', [challenge.customer_id]) : { rows: [] };
    if (!customer.rows[0] || customer.rows[0].status !== 'ACTIVE' || !safeEqualHex(candidate, challenge.code_hash)) { await this.repository.incrementOtpAttempts(challenge.challenge_id); return null; }
    await this.repository.consumeOtp(challenge.challenge_id);
    const token = randomToken();
    const csrfToken = randomToken();
    const session = await this.repository.createSession({ customerId: challenge.customer_id, tokenHash: sha256(token), csrfHash: sha256(csrfToken), authTime: new Date(now), idleExpiresAt: new Date(now + this.idleSessionMs), absoluteExpiresAt: new Date(now + this.absoluteSessionMs), deviceLabel });
    return { id: session.session_id, token, csrfToken };
  }

  async authenticate(token, { touch = true } = {}) {
    if (!token) throw new PostgresAuthError('UNAUTHENTICATED');
    const session = await this.repository.findSession(sha256(token));
    if (!session) throw new PostgresAuthError('UNAUTHENTICATED');
    if (touch) await this.repository.database.query('UPDATE sessions SET last_seen_at = clock_timestamp(), idle_expires_at = LEAST(clock_timestamp() + interval \'30 minutes\', absolute_expires_at) WHERE id = $1', [session.session_id]);
    return { ...session, id: session.session_id, customer_id: session.customer_id };
  }

  assertCsrf(session, csrfToken) {
    if (!csrfToken || !safeEqualHex(sha256(csrfToken), session.csrf_hash)) throw new PostgresAuthError('CSRF_REJECTED', 403);
  }

  async logout(session) { await this.repository.revokeSession(session.session_id ?? session.id); }

  async listSessions(session) {
    const result = await this.repository.database.query(
      `SELECT id, device_label, created_at, last_seen_at, idle_expires_at, assurance
       FROM sessions WHERE customer_id = $1 AND revoked_at IS NULL
       ORDER BY last_seen_at DESC`,
      [session.customer_id],
    );
    return result.rows;
  }

  async rotateSession(session) {
    await this.repository.revokeSession(session.session_id ?? session.id);
    const token = randomToken();
    const csrfToken = randomToken();
    const now = this.now();
    const created = await this.repository.createSession({
      customerId: session.customer_id,
      tokenHash: sha256(token),
      csrfHash: sha256(csrfToken),
      assurance: session.assurance ?? 'aal1',
      authTime: new Date(now),
      idleExpiresAt: new Date(now + this.idleSessionMs),
      absoluteExpiresAt: new Date(now + this.absoluteSessionMs),
      deviceLabel: session.device_label ?? 'Browser',
    });
    return { id: created.session_id, token, csrfToken };
  }
}
