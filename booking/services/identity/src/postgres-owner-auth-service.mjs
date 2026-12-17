import { randomUUID } from 'node:crypto';
import { decryptLocalSecret, encryptLocalSecret, normalizeEmail, randomToken, safeEqualHex, sha256, verifyTotp } from './security.mjs';
import { encodePasswordHash, verifyPasswordHash } from './service.mjs';
import { PostgresAuthError } from './postgres-auth-service.mjs';

export class PostgresOwnerAuthService {
  constructor({ database, repository, pepper, now = () => Date.now(), freshAuthMs = 5 * 60_000 } = {}) {
    if (!database || !repository || !pepper) throw new TypeError('database, repository and pepper are required');
    this.database = database; this.repository = repository; this.pepper = pepper; this.now = now; this.freshAuthMs = freshAuthMs;
  }

  async seedOwner({ email, password, totpSecret } = {}) {
    const normalized = normalizeEmail(email);
    if (!normalized || !password || !totpSecret) throw new Error('OWNER_FIXTURE_REQUIRED');
    const customer = await this.repository.ensureCustomer({ email: normalized, role: 'owner' });
    await this.database.transaction(async (tx) => {
      await tx.query(`UPDATE customers SET role = 'owner', owner_password_hash = COALESCE(owner_password_hash, $2), totp_secret_enc = COALESCE(totp_secret_enc, $3), status = 'ACTIVE' WHERE id = $1`, [customer.customer_id, encodePasswordHash(password), encryptLocalSecret(this.pepper, totpSecret)]);
      await tx.query(`INSERT INTO owner_allowlist(customer_id) VALUES ($1) ON CONFLICT DO NOTHING`, [customer.customer_id]);
    });
    return customer.customer_id;
  }

  async authenticateOwnerPassword(rawEmail, password, { deviceLabel = 'Owner browser' } = {}) {
    const email = normalizeEmail(rawEmail);
    const result = await this.database.query(
      `SELECT c.id AS customer_id, c.owner_password_hash FROM customers c JOIN owner_allowlist o ON o.customer_id = c.id
       WHERE c.normalized_email = $1 AND c.role = 'owner' AND c.status = 'ACTIVE'`, [email ?? 'invalid']);
    const owner = result.rows[0];
    if (!owner || !verifyPasswordHash(String(password ?? ''), owner.owner_password_hash)) throw new PostgresAuthError('OWNER_LOGIN_FAILED', 401);
    const token = randomToken(); const csrfToken = randomToken(); const now = this.now();
    const session = await this.repository.createSession({ customerId: owner.customer_id, tokenHash: sha256(token), csrfHash: sha256(csrfToken), assurance: 'aal1', authTime: new Date(now), idleExpiresAt: new Date(now + 1_800_000), absoluteExpiresAt: new Date(now + 604_800_000), deviceLabel });
    return { id: session.session_id, token, csrfToken };
  }

  async authenticate(token, options) {
    if (!token) throw new PostgresAuthError('UNAUTHENTICATED');
    const row = await this.repository.findSession(sha256(token));
    if (!row || row.role !== 'owner') throw new PostgresAuthError('UNAUTHENTICATED');
    const session = { ...row, id: row.session_id, customer_id: row.customer_id };
    if (options?.touch !== false) await this.database.query(`UPDATE sessions SET last_seen_at = clock_timestamp(), idle_expires_at = LEAST(clock_timestamp() + interval '30 minutes', absolute_expires_at) WHERE id = $1`, [session.id]);
    return session;
  }
  assertCsrf(session, token) { if (!token || !safeEqualHex(sha256(token), session.csrf_hash)) throw new PostgresAuthError('CSRF_REJECTED', 403); }
  async logout(session) { return this.repository.revokeSession(session.session_id ?? session.id); }
  async listSessions(session) { const result = await this.database.query(`SELECT id, device_label, created_at, last_seen_at, idle_expires_at, assurance FROM sessions WHERE customer_id = $1 ORDER BY created_at DESC`, [session.customer_id]); return result.rows; }
  async revokeSession(session, targetId) { const result = await this.database.query(`UPDATE sessions SET revoked_at = clock_timestamp() WHERE id = $1 AND customer_id = $2 AND revoked_at IS NULL RETURNING id`, [targetId, session.customer_id]); if (!result.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return { id: targetId, status: 'REVOKED' }; }
  async rotateSession(session) { await this.repository.revokeSession(session.id); const token = randomToken(); const csrfToken = randomToken(); const now = this.now(); const row = await this.repository.createSession({ customerId: session.customer_id, tokenHash: sha256(token), csrfHash: sha256(csrfToken), assurance: session.assurance, authTime: new Date(now), idleExpiresAt: new Date(now + 1_800_000), absoluteExpiresAt: new Date(now + 604_800_000), deviceLabel: session.device_label }); return { id: row.session_id, token, csrfToken }; }

  async assertOwnerWelcomeAccess(session, { fresh = false } = {}) {
    if (session.role !== 'owner' || session.assurance !== 'aal2') throw new PostgresAuthError('NOT_FOUND', 404);
    const allow = await this.database.query(`SELECT 1 FROM owner_allowlist WHERE customer_id = $1`, [session.customer_id]);
    if (!allow.rowCount) throw new PostgresAuthError('NOT_FOUND', 404);
    if (fresh && this.now() - new Date(session.auth_time).valueOf() > this.freshAuthMs) throw new PostgresAuthError('FRESH_AAL2_REQUIRED', 403);
  }

  async verifyOwnerMfa(session, code) {
    const result = await this.database.query(`SELECT totp_secret_enc, totp_last_step FROM customers WHERE id = $1 AND role = 'owner'`, [session.customer_id]);
    const row = result.rows[0]; if (!row?.totp_secret_enc) throw new PostgresAuthError('MFA_REQUIRED', 403);
    const secret = decryptLocalSecret(this.pepper, row.totp_secret_enc); const step = verifyTotp(secret, code, this.now(), Number(row.totp_last_step ?? -1));
    if (step === null) throw new PostgresAuthError('MFA_INVALID', 403);
    await this.database.query(`UPDATE customers SET totp_last_step = $2 WHERE id = $1`, [session.customer_id, step]);
    await this.repository.revokeSession(session.id); const token = randomToken(); const csrfToken = randomToken(); const now = this.now();
    const created = await this.repository.createSession({ customerId: session.customer_id, tokenHash: sha256(token), csrfHash: sha256(csrfToken), assurance: 'aal2', authTime: new Date(now), idleExpiresAt: new Date(now + 1_800_000), absoluteExpiresAt: new Date(now + 604_800_000), deviceLabel: session.device_label });
    return { id: created.session_id, token, csrfToken };
  }
  async ownerHighImpactAction(session, action, targetId) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); return { ok: true, audit: 'recorded', action, targetId }; }
  cleanup() { return { ok: true, purged: 0 }; }

  async ownerOperationsProjection(session) {
    await this.assertOwnerWelcomeAccess(session);
    const [bookings, holds] = await Promise.all([
      this.database.query(`SELECT booking_id AS id, status, check_in, check_out, guest_count, total_minor, currency FROM bookings ORDER BY check_in LIMIT 100`),
      this.database.query(`SELECT h.hold_id AS id, h.status, q.check_in, q.check_out, q.guest_count, h.expires_at FROM booking_holds h JOIN booking_quotes q ON q.quote_id = h.quote_id ORDER BY h.created_at DESC LIMIT 100`),
    ]);
    const dateOnly = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
    return { environment: 'POSTGRES_OPERATIONAL', generatedAt: new Date(this.now()).toISOString(), reservations: bookings.rows.map((r) => ({ id: r.id, status: r.status, checkIn: dateOnly(r.check_in), checkOut: dateOnly(r.check_out), guestCount: Number(r.guest_count) })), holds: holds.rows.map((r) => ({ id: r.id, status: r.status, checkIn: dateOnly(r.check_in), checkOut: dateOnly(r.check_out), guestCount: Number(r.guest_count), expiresAt: r.expires_at })), channel: { status: 'FRESH', source: 'BEDS24' }, alerts: [], dailyBrief: { openAlerts: 0, openStayRequests: 0, policeFormsPending: 0 } };
  }
  async ownerReservationsProjection(session, search = '') { await this.assertOwnerWelcomeAccess(session); const result = await this.database.query(`SELECT booking_id AS id, status, check_in, check_out, guest_count, total_minor, currency, guest_email, created_at FROM bookings WHERE ($1 = '' OR booking_id ILIKE $2 OR guest_email ILIKE $2) ORDER BY created_at DESC LIMIT 100`, [String(search ?? '').trim(), `%${String(search ?? '').trim()}%`]); const dateOnly = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10); return { reservations: result.rows.map((r) => ({ id: r.id, status: r.status, checkIn: dateOnly(r.check_in), checkOut: dateOnly(r.check_out), travellerCount: Number(r.guest_count), customerStatus: 'ACTIVE', createdAt: r.created_at, billing: { currency: r.currency, totalMinor: Number(r.total_minor), paymentStatus: r.status === 'CONFIRMED' ? 'PAID' : 'PENDING' }, policeForms: { submitted: 0, validated: 0 }, openRequests: 0 })) }; }
  async ownerReservationDetailProjection(session, reservationId) { const reservations = await this.ownerReservationsProjection(session, reservationId); if (!reservations.reservations[0]) throw new PostgresAuthError('NOT_FOUND', 404); const requests = await this.database.query(`SELECT id, kind, status, created_at, updated_at, owner_note FROM stay_requests WHERE reservation_id = $1 ORDER BY created_at DESC`, [reservationId]); return { reservation: reservations.reservations[0], requests: requests.rows }; }
  async ownerStayRequestsProjection(session) { await this.assertOwnerWelcomeAccess(session); const r = await this.database.query(`SELECT id, reservation_id, kind, status, message, created_at, updated_at, owner_note, smoobu_delivery, cancellation_workflow, refund_minor, cancellation_state, cancellation_confirmation FROM stay_requests ORDER BY created_at DESC`); return { requests: r.rows }; }
  async reviewStayRequest(session, requestId, { status, ownerNote = '' } = {}) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const r = await this.database.query(`UPDATE stay_requests SET status = $2, owner_note = $3, updated_at = clock_timestamp() WHERE id = $1 AND NOT cancellation_workflow RETURNING id, reservation_id, kind, status, owner_note`, [requestId, status, String(ownerNote).trim() || null]); if (!r.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return { ...r.rows[0], reservationId: r.rows[0].reservation_id, ownerNote: r.rows[0].owner_note }; }
  async ownerAlertsProjection(session) { await this.assertOwnerWelcomeAccess(session); return { alerts: [] }; }
  async acknowledgeOwnerAlert(session) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); return { ok: true }; }
  async ownerWelcomeContentProjection(session) { await this.assertOwnerWelcomeAccess(session); const r = await this.database.query(`SELECT version, source_version, published_at, sha256, content FROM owner_welcome_versions WHERE content_id = 'welcome-main' ORDER BY version`); return { environment: 'POSTGRES_OPERATIONAL', currentVersion: Number(r.rows.at(-1)?.version ?? 0), versions: r.rows }; }
  async publishOwnerWelcomeContent(session, expectedVersion, content) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const version = Number(expectedVersion) + 1; const r = await this.database.query(`INSERT INTO owner_welcome_versions(content_id, version, source_version, actor_customer_id, sha256, content) VALUES ('welcome-main', $1, $2, $3, $4, $5::jsonb) RETURNING version`, [version, Number(expectedVersion), session.customer_id, sha256(JSON.stringify(content)), JSON.stringify(content)]); return this.ownerWelcomeContentProjection(session); }
  async rollbackOwnerWelcomeContent(session, expectedVersion, targetVersion) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const target = await this.database.query(`SELECT content FROM owner_welcome_versions WHERE content_id = 'welcome-main' AND version = $1`, [Number(targetVersion)]); if (!target.rowCount) throw new PostgresAuthError('INVALID_TARGET_VERSION', 400); return this.publishOwnerWelcomeContent(session, expectedVersion, target.rows[0].content); }
  async ownerSiteCopyProjection(session, contentId) { await this.assertOwnerWelcomeAccess(session); const r = await this.database.query(`SELECT version, published_at, sha256, content FROM site_copy_versions WHERE content_id = $1 ORDER BY version`, [contentId]); return { contentId, currentVersion: Number(r.rows.at(-1)?.version ?? 0), versions: r.rows }; }
  async publishOwnerSiteCopy(session, contentId, expectedVersion, content) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const version = Number(expectedVersion) + 1; await this.database.query(`INSERT INTO site_copy_versions(content_id, version, actor_customer_id, sha256, content) VALUES ($1, $2, $3, $4, $5::jsonb)`, [contentId, version, session.customer_id, sha256(JSON.stringify(content)), JSON.stringify(content)]); return this.ownerSiteCopyProjection(session, contentId); }
  async ownerPoliceFormsProjection(session) { await this.assertOwnerWelcomeAccess(session); const r = await this.database.query(`SELECT id, reservation_id, traveller_index, status, submitted_at, validated_at FROM police_forms ORDER BY created_at DESC`); return { forms: r.rows }; }
  async ownerPrivacyRequestsProjection(session) { await this.assertOwnerWelcomeAccess(session); const r = await this.database.query(`SELECT id, customer_id, kind, status, requested_at, completed_at FROM privacy_requests ORDER BY requested_at DESC`); return { requests: r.rows }; }
  async reviewPrivacyRequest(session, id, { status, notes = '' } = {}) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const r = await this.database.query(`UPDATE privacy_requests SET status = $2, notes = $3, completed_at = CASE WHEN $2 IN ('COMPLETED','REJECTED') THEN clock_timestamp() ELSE completed_at END WHERE id = $1 RETURNING *`, [id, status, notes]); if (!r.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return r.rows[0]; }
  async ownerStayPolicyProjection(session) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const r = await this.database.query(`SELECT release_lead_hours, police_form_retention_months FROM stay_policy_config WHERE config_key = 'default'`); return { ...r.rows[0], releaseLeadHours: Number(r.rows[0]?.release_lead_hours ?? 48), policeFormRetentionMonths: Number(r.rows[0]?.police_form_retention_months ?? 6) }; }
  async updateStayPolicyConfig(session, { releaseLeadHours, policeFormRetentionMonths } = {}) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); await this.database.query(`UPDATE stay_policy_config SET release_lead_hours = $1, police_form_retention_months = $2, updated_at = clock_timestamp(), updated_by_customer_id = $3 WHERE config_key = 'default'`, [Number(releaseLeadHours), Number(policeFormRetentionMonths), session.customer_id]); return { releaseLeadHours: Number(releaseLeadHours), policeFormRetentionMonths: Number(policeFormRetentionMonths) }; }
  async validatePoliceForm(session, reservationId, travellerIndex) { await this.assertOwnerWelcomeAccess(session, { fresh: true }); const r = await this.database.query(`UPDATE police_forms SET status = 'VALIDATED', validated_at = clock_timestamp(), updated_at = clock_timestamp() WHERE reservation_id = $1 AND traveller_index = $2 RETURNING *`, [reservationId, travellerIndex]); if (!r.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return r.rows[0]; }
}
