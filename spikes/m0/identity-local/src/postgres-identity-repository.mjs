import { randomUUID } from 'node:crypto';

/** Async PostgreSQL identity/session repository. It is deliberately separate
 * from LocalAuthService until the HTTP layer is migrated to async calls. */
export class PostgresIdentityRepository {
  constructor({ database, now = () => new Date() } = {}) {
    if (!database || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
    this.now = now;
  }

  async ensureCustomer({ customerId = randomUUID(), email, role = 'customer' } = {}) {
    if (!customerId || !email) throw new Error('IDENTITY_CUSTOMER_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      const result = await tx.query(
        `INSERT INTO customers(id, normalized_email, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (normalized_email) DO UPDATE SET status = 'ACTIVE'
         RETURNING id AS customer_id, normalized_email, role, status`,
        [String(customerId), String(email).trim().toLowerCase(), role],
      );
      return result.rows[0];
    });
  }

  async createOtpChallenge({ challengeId = randomUUID(), customerId = null, emailHash, codeHash, requestIpHash, expiresAt, maxAttempts = 5 } = {}) {
    if (!emailHash || !codeHash || !requestIpHash || !expiresAt) throw new Error('IDENTITY_OTP_FIELDS_REQUIRED');
    return this.database.transaction(async (tx) => {
      await tx.query(
        `UPDATE otp_challenges SET superseded_at = clock_timestamp()
         WHERE email_hash = $1 AND consumed_at IS NULL AND superseded_at IS NULL`,
        [String(emailHash)],
      );
      const result = await tx.query(
        `INSERT INTO otp_challenges(id, customer_id, email_hash, code_hash, request_ip_hash, expires_at, max_attempts, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp())
         RETURNING id AS challenge_id, expires_at`,
        [String(challengeId), customerId, String(emailHash), String(codeHash), String(requestIpHash), expiresAt, Number(maxAttempts)],
      );
      return result.rows[0];
    });
  }

  async findCustomerByEmail(email) {
    const result = await this.database.query('SELECT id AS customer_id, normalized_email, role, status FROM customers WHERE normalized_email = $1', [String(email).trim().toLowerCase()]);
    return result.rows[0] ?? null;
  }

  async latestOtp(emailHash) {
    const result = await this.database.query('SELECT id AS challenge_id, * FROM otp_challenges WHERE email_hash = $1 ORDER BY created_at DESC LIMIT 1', [String(emailHash)]);
    return result.rows[0] ?? null;
  }

  async consumeOtp(challengeId) {
    await this.database.query('UPDATE otp_challenges SET consumed_at = clock_timestamp() WHERE id = $1 AND consumed_at IS NULL', [String(challengeId)]);
  }

  async incrementOtpAttempts(challengeId) {
    const result = await this.database.query('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1 AND attempts < max_attempts RETURNING attempts, max_attempts', [String(challengeId)]);
    return result.rows[0] ?? null;
  }

  async revokeSession(sessionId) {
    await this.database.query('UPDATE sessions SET revoked_at = clock_timestamp() WHERE id = $1 AND revoked_at IS NULL', [String(sessionId)]);
  }

  async createSession({ sessionId = randomUUID(), customerId, tokenHash, csrfHash, assurance = 'aal1', authTime = this.now(), idleExpiresAt, absoluteExpiresAt, deviceLabel = 'Browser' } = {}) {
    if (!customerId || !tokenHash || !csrfHash || !idleExpiresAt || !absoluteExpiresAt) throw new Error('IDENTITY_SESSION_FIELDS_REQUIRED');
    const result = await this.database.query(
      `INSERT INTO sessions(id, customer_id, token_hash, csrf_hash, assurance, auth_time, last_seen_at, idle_expires_at, absolute_expires_at, device_label, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $6)
       RETURNING id AS session_id, customer_id, assurance, auth_time, idle_expires_at, absolute_expires_at`,
      [String(sessionId), String(customerId), String(tokenHash), String(csrfHash), assurance, authTime, idleExpiresAt, absoluteExpiresAt, String(deviceLabel)],
    );
    return result.rows[0];
  }

  async findSession(tokenHash) {
    const result = await this.database.query(
      `SELECT s.id AS session_id, s.customer_id, s.csrf_hash, s.assurance, s.auth_time,
              s.last_seen_at, s.idle_expires_at, s.absolute_expires_at,
              c.normalized_email, c.role, c.status
       FROM sessions s JOIN customers c ON c.id = s.customer_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL
         AND s.idle_expires_at > clock_timestamp() AND s.absolute_expires_at > clock_timestamp()
         AND c.status = 'ACTIVE'`,
      [String(tokenHash)],
    );
    return result.rows[0] ?? null;
  }
}
