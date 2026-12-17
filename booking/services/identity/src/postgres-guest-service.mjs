import { randomUUID } from 'node:crypto';
import { PostgresAuthError } from './postgres-auth-service.mjs';
import { keyedHash, normalizeEmail, randomToken, sha256 } from './security.mjs';

/** Guest-facing PostgreSQL service used by the HTTP adapter during cutover. */
export class PostgresGuestService {
  constructor({ auth, reservations, database, guestAccess = null } = {}) {
    if (!auth || !reservations || !database) throw new TypeError('auth, reservations and database are required');
    this.auth = auth;
    this.reservations = reservations;
    this.database = database;
    this.guestAccess = guestAccess;
  }

  startOtp(...args) { return this.auth.startOtp(...args); }
  verifyOtp(...args) { return this.auth.verifyOtp(...args); }
  authenticate(...args) { return this.auth.authenticate(...args); }
  assertCsrf(...args) { return this.auth.assertCsrf(...args); }
  logout(...args) { return this.auth.logout(...args); }
  listSessions(...args) { return this.auth.listSessions(...args); }
  rotateSession(...args) { return this.auth.rotateSession(...args); }

  async identityForVerifiedStayLink(email) {
    const normalizedEmail = normalizeEmail(email);
    if (!this.guestAccess || !normalizedEmail) throw new PostgresAuthError('NOT_FOUND', 404);
    const customer = await this.auth.repository.ensureGuestCustomer(normalizedEmail);
    if (customer?.role !== 'customer' || customer.status !== 'ACTIVE') {
      throw new PostgresAuthError('NOT_FOUND', 404);
    }
    return { customer_id: customer.customer_id, normalized_email: normalizedEmail };
  }

  async reservationHistory(session) {
    if (this.guestAccess) return this.guestAccess.history(session.normalized_email);
    return this.reservations.historyForCustomer(session.customer_id);
  }

  async reservationProjection(session, reservationId) {
    const row = this.guestAccess
      ? await this.guestAccess.findOwned(session.normalized_email, reservationId)
      : await this.reservations.findOwned(session.customer_id, reservationId);
    if (!row) throw new PostgresAuthError('NOT_FOUND', 404);
    return row;
  }

  async reservationFinancialDocuments(session, reservationId) {
    const row = await this.reservationProjection(session, reservationId);
    const currency = /^[A-Z]{3}$/.test(String(row.billing.currency ?? '')) ? row.billing.currency : 'EUR';
    return { reservationId: row.id, documents: [
      { type: 'BOOKING_CONFIRMATION', status: 'AVAILABLE', label: 'Confirmation de réservation', amountMinor: row.billing.totalMinor, currency },
      { type: 'PAYMENT_RECEIPT', status: 'NOT_CONFIGURED', label: 'Reçu de paiement', reason: 'PAYMENT_DOCUMENT_PROVIDER_NOT_CONFIGURED' },
      { type: 'INVOICE', status: 'DISABLED', label: 'Facture', reason: 'INVOICE_CONFIGURATION_REQUIRES_OPERATOR_AND_TAX_REVIEW' },
    ] };
  }

  async customerPoliceFormsProjection(session, reservationId) {
    const reservation = await this.reservationProjection(session, reservationId);
    const result = await this.database.query(`SELECT traveller_index, status, submitted_at, validated_at FROM guest_police_forms WHERE reservation_id = $1 AND customer_id = $2 ORDER BY traveller_index`, [reservationId, session.customer_id]);
    return { reservationId, forms: result.rows, travellerCount: Number(reservation.itinerary?.travellerCount ?? reservation.itinerary?.guestCount ?? 1) };
  }
  async submitPoliceForm(session, reservationId, travellerIndex, payload) {
    await this.reservationProjection(session, reservationId);
    const id = randomUUID();
    await this.database.query(`INSERT INTO guest_police_forms(id, reservation_id, customer_id, traveller_index, status, payload_enc, submitted_at) VALUES ($1, $2, $3, $4, 'SUBMITTED', $5, clock_timestamp()) ON CONFLICT (reservation_id, customer_id, traveller_index) DO UPDATE SET status = 'SUBMITTED', payload_enc = EXCLUDED.payload_enc, submitted_at = clock_timestamp()`, [id, reservationId, session.customer_id, Number(travellerIndex), JSON.stringify(payload ?? {})]);
    return { reservationId, travellerIndex: Number(travellerIndex), status: 'SUBMITTED' };
  }
  async customerWelcomeProjection(session, reservationId) { await this.reservationProjection(session, reservationId); return { reservationId, state: 'LOCKED', content: null }; }
  async customerStayRequestsProjection(session, reservationId) {
    await this.reservationProjection(session, reservationId);
    const result = await this.database.query(
      `SELECT id, kind, status, message, created_at, updated_at, owner_note, smoobu_delivery,
              cancellation_workflow, refund_minor, cancellation_state, cancellation_confirmation
       FROM stay_requests WHERE reservation_id = $1 AND requester_customer_id = $2 ORDER BY created_at DESC`,
      [String(reservationId), session.customer_id],
    );
    return { reservationId, requests: result.rows };
  }
  async createStayRequest(session, reservationId, { kind, message = '' } = {}) {
    await this.reservationProjection(session, reservationId);
    if (!['MODIFICATION', 'CANCELLATION'].includes(kind)) throw new PostgresAuthError('INVALID_STAY_REQUEST', 400);
    const normalized = typeof message === 'string' ? message.trim() : '';
    if (!normalized || normalized.length > 2000) throw new PostgresAuthError('INVALID_STAY_REQUEST', 400);
    const id = randomUUID();
    if (this.guestAccess) {
      return this.submitSmoobuStayRequest(session, String(reservationId), id, kind, normalized);
    }
    await this.database.query(
      `INSERT INTO stay_requests(id, reservation_id, requester_customer_id, kind, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, String(reservationId), session.customer_id, kind, normalized],
    );
    return { id, reservationId, kind, status: 'REQUESTED', message: normalized, createdAt: new Date().toISOString() };
  }
  async submitSmoobuStayRequest(session, reservationId, id, kind, message) {
    const cancellation = kind === 'CANCELLATION';
    const requestKind = cancellation ? 'CANCELLATION' : 'MODIFICATION';
    const openRequest = `kind = '${requestKind}' AND smoobu_delivery IS NOT NULL
      AND status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED')`;
    const conflictKey = cancellation ? 'reservation_id, requester_customer_id' : 'reservation_id, requester_customer_id, (md5(message))';
    const inserted = await this.database.query(
      `INSERT INTO stay_requests(id, reservation_id, requester_customer_id, kind, message, smoobu_delivery)
       VALUES ($1, $2, $3, '${requestKind}', $4, 'SENDING')
       ON CONFLICT (${conflictKey}) WHERE ${openRequest} DO NOTHING
       RETURNING id`,
      [id, reservationId, session.customer_id, message],
    );
    if (!inserted.rowCount) {
      const existing = await this.database.query(
        `SELECT id, kind, status, message, smoobu_delivery FROM stay_requests
         WHERE reservation_id = $1 AND requester_customer_id = $2 AND ${openRequest}${cancellation ? '' : ' AND message = $3'}`,
        cancellation ? [reservationId, session.customer_id] : [reservationId, session.customer_id, message],
      );
      if (!existing.rows[0]) throw new PostgresAuthError('STAY_REQUEST_CHANGED', 409);
      return { ...existing.rows[0], reservationId, alreadyOpen: true };
    }
    let delivery = 'REVIEW';
    try {
      if (await this.guestAccess.sendStayRequest(session.normalized_email, reservationId, id, requestKind, message)) {
        delivery = 'ACCEPTED';
      }
    } catch { /* An uncertain Smoobu send is kept for review without automatic replay. */ }
    await this.database.query('UPDATE stay_requests SET smoobu_delivery = $2, updated_at = clock_timestamp() WHERE id = $1', [id, delivery]);
    return { id, reservationId, kind: requestKind, status: 'REQUESTED', message, smoobu_delivery: delivery };
  }
  async decideCancellation(owner, requestId, { decision, refundMinor } = {}) {
    if (!this.guestAccess || !['APPROVED', 'REJECTED'].includes(decision)) {
      throw new PostgresAuthError('INVALID_CANCELLATION_DECISION', 400);
    }
    const pending = await this.database.query(
      `SELECT r.reservation_id, c.normalized_email
       FROM stay_requests r JOIN customers c ON c.id = r.requester_customer_id
       WHERE r.id = $1 AND r.cancellation_workflow AND r.status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED') AND r.cancellation_state IS NULL`,
      [requestId],
    );
    const row = pending.rows[0];
    if (!row) throw new PostgresAuthError('STAY_REQUEST_CHANGED', 409);
    if (decision === 'APPROVED') {
      const stay = await this.guestAccess.findOwned(row.normalized_email, row.reservation_id);
      if (!stay) throw new PostgresAuthError('STAY_REQUEST_CHANGED', 409);
      if (!Number.isSafeInteger(refundMinor) || refundMinor < 0 || refundMinor > stay.billing.totalMinor) {
        throw new PostgresAuthError('INVALID_CANCELLATION_REFUND', 400);
      }
    }
    const result = await this.database.query(
      `UPDATE stay_requests SET status = $2, refund_minor = $3, cancellation_reviewed_by = $4, updated_at = clock_timestamp()
       WHERE id = $1 AND cancellation_workflow AND status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED') AND cancellation_state IS NULL
       RETURNING id, status, refund_minor`,
      [requestId, decision, decision === 'APPROVED' ? refundMinor : null, owner.customer_id],
    );
    if (!result.rows[0]) throw new PostgresAuthError('STAY_REQUEST_CHANGED', 409);
    return result.rows[0];
  }

  async acceptCancellation(session, reservationId, requestId, { refundMinor, locale } = {}) {
    if (!this.guestAccess || !Number.isSafeInteger(refundMinor) || refundMinor < 0) {
      throw new PostgresAuthError('INVALID_CANCELLATION_REFUND', 400);
    }
    const owned = await this.reservationProjection(session, reservationId);
    if (refundMinor > owned.billing.totalMinor) throw new PostgresAuthError('INVALID_CANCELLATION_REFUND', 400);
    const claimed = await this.database.query(
      `UPDATE stay_requests SET cancellation_state = 'PROCESSING', updated_at = clock_timestamp()
       WHERE id = $1 AND reservation_id = $2 AND requester_customer_id = $3 AND refund_minor = $4
         AND cancellation_workflow AND status = 'APPROVED' AND cancellation_state IS NULL RETURNING id`,
      [requestId, reservationId, session.customer_id, refundMinor],
    );
    if (!claimed.rowCount) throw new PostgresAuthError('STAY_REQUEST_CHANGED', 409);
    let confirmed = false;
    try { confirmed = await this.guestAccess.cancelStay(session.normalized_email, reservationId, refundMinor); } catch { /* Require review of an uncertain change. */ }
    if (!confirmed) {
      await this.database.query("UPDATE stay_requests SET cancellation_state = 'REVIEW', updated_at = clock_timestamp() WHERE id = $1", [requestId]);
      return { cancellation_state: 'REVIEW' };
    }
    await this.database.query(
      "UPDATE stay_requests SET status = 'COMPLETED', cancellation_state = 'CONFIRMED', cancellation_confirmation = 'PENDING', updated_at = clock_timestamp() WHERE id = $1",
      [requestId],
    );
    let delivery = 'REVIEW';
    try {
      if (await this.guestAccess.sendCancellationConfirmation(
        session.normalized_email, reservationId, refundMinor, ['fr', 'en', 'es'].includes(locale) ? locale : 'fr',
      )) delivery = 'ACCEPTED';
    } catch { /* The booking stays cancelled even when delivery needs review. */ }
    await this.database.query('UPDATE stay_requests SET cancellation_confirmation = $2 WHERE id = $1', [requestId, delivery]);
    return { cancellation_state: 'CONFIRMED', cancellation_confirmation: delivery, refund_minor: refundMinor };
  }

  async cancellationHistory(session) {
    const result = await this.database.query(
      `SELECT r.id, r.reservation_id, r.refund_minor, r.cancellation_state, r.cancellation_confirmation, r.updated_at
       FROM stay_requests r WHERE r.requester_customer_id = $1 AND r.cancellation_workflow
         AND r.cancellation_state IN ('PROCESSING', 'REVIEW', 'CONFIRMED')
         AND (r.cancellation_state = 'CONFIRMED' OR NOT EXISTS (
           SELECT 1 FROM smoobu_cancellations s WHERE s.reservation_id = r.reservation_id AND s.guest_email_hash = $2
         ))
       UNION ALL
       SELECT s.reservation_id, s.reservation_id, NULL, 'CONFIRMED', NULL, s.observed_at
       FROM smoobu_cancellations s WHERE s.guest_email_hash = $2 AND NOT EXISTS (
         SELECT 1 FROM stay_requests r WHERE r.reservation_id = s.reservation_id AND r.requester_customer_id = $1
           AND r.cancellation_workflow AND r.cancellation_state = 'CONFIRMED'
       )
       ORDER BY updated_at DESC`,
      [session.customer_id, this.cancellationEmailHash(session.normalized_email)],
    );
    return result.rows;
  }

  cancellationEmailHash(email) {
    return keyedHash(this.auth.pepper, 'smoobu-cancellation:' + email);
  }

  async syncSmoobuCancellation(event) {
    const cancellation = await this.guestAccess.readCancellationEvent(event);
    const email = normalizeEmail(cancellation?.email);
    if (!email) return false;
    await this.database.transaction(async tx => {
      await tx.query(
        `INSERT INTO smoobu_cancellations(reservation_id, guest_email_hash) VALUES ($1, $2)
         ON CONFLICT (reservation_id) DO UPDATE SET guest_email_hash = EXCLUDED.guest_email_hash
         WHERE smoobu_cancellations.guest_email_hash <> EXCLUDED.guest_email_hash`,
        [cancellation.id, this.cancellationEmailHash(email)],
      );
      await tx.query(
        `UPDATE stay_requests r SET status = 'COMPLETED', cancellation_state = 'CONFIRMED',
           refund_minor = CASE WHEN r.cancellation_state = 'REVIEW' THEN r.refund_minor ELSE NULL END,
           updated_at = clock_timestamp()
         FROM customers c WHERE r.reservation_id = $1 AND r.requester_customer_id = c.id AND c.normalized_email = $2
           AND r.kind = 'CANCELLATION' AND r.status IN ('REQUESTED', 'IN_REVIEW', 'APPROVED')
           AND (r.cancellation_state IS NULL OR r.cancellation_state = 'REVIEW')`,
        [cancellation.id, email],
      );
    });
    return true;
  }
  async customerTravelerInvitesProjection(session, reservationId) { await this.reservationProjection(session, reservationId); const r = await this.database.query(`SELECT id, invitee_email, status, created_at, expires_at, revoked_at, accepted_at FROM guest_traveler_invites WHERE reservation_id = $1 AND inviter_customer_id = $2 ORDER BY created_at DESC`, [reservationId, session.customer_id]); return { reservationId, invites: r.rows }; }
  async createTravelerInvite(session, reservationId, { email, expiresInMs = 7 * 24 * 60 * 60_000 } = {}) { await this.reservationProjection(session, reservationId); const invitee = normalizeEmail(email); if (!invitee) throw new PostgresAuthError('INVALID_INVITE', 400); const token = randomToken(32); const id = randomUUID(); const expires = new Date(Date.now() + Number(expiresInMs)); await this.database.query(`INSERT INTO guest_traveler_invites(id, reservation_id, inviter_customer_id, invitee_email, token_hash, expires_at) VALUES ($1, $2, $3, $4, $5, $6)`, [id, reservationId, session.customer_id, invitee, keyedHash(this.auth.pepper, `invite:${token}`), expires]); return { id, reservationId, inviteeEmail: invitee, status: 'ACTIVE', expiresAt: expires.toISOString(), token }; }
  async revokeTravelerInvite(session, inviteId) { const r = await this.database.query(`UPDATE guest_traveler_invites SET status = 'REVOKED', revoked_at = clock_timestamp() WHERE id = $1 AND inviter_customer_id = $2 AND status IN ('ACTIVE','ACCEPTED') RETURNING id`, [inviteId, session.customer_id]); if (!r.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return { id: inviteId, status: 'REVOKED' }; }
  async redeemTravelerInvite(token) { const r = await this.database.query(`SELECT id, reservation_id, status, expires_at FROM guest_traveler_invites WHERE token_hash = $1`, [keyedHash(this.auth.pepper, `invite:${token}`)]); const row = r.rows[0]; if (!row || row.status === 'REVOKED' || new Date(row.expires_at) <= new Date()) throw new PostgresAuthError('INVALID_INVITE', 404); await this.database.query(`UPDATE guest_traveler_invites SET status = 'ACCEPTED', accepted_at = clock_timestamp() WHERE id = $1 AND status = 'ACTIVE'`, [row.id]); return { reservationId: row.reservation_id, status: 'ACCEPTED', expiresAt: row.expires_at, permissions: { itinerary: true, releasedWelcome: true, billing: false, profile: false, payment: false, requests: false, cancellation: false } }; }
  async createStayConfirmationSpecimen(session, reservationId, locale) { if (!['fr','en','es'].includes(locale)) throw new PostgresAuthError('INVALID_LOCALE', 400); const reservation = await this.reservationProjection(session, reservationId); const existing = await this.database.query(`SELECT document_id, sequence, sha256, created_at FROM guest_stay_specimens WHERE reservation_id = $1 AND customer_id = $2 AND locale = $3`, [reservationId, session.customer_id, locale]); if (existing.rowCount) return { documentId: existing.rows[0].document_id, reservationId, locale, sequence: existing.rows[0].sequence, sha256: existing.rows[0].sha256, createdAt: existing.rows[0].created_at }; const sequence = 1; const documentId = randomUUID(); const html = `<html lang="${locale}"><body><h1>Chez Nours</h1><p>${reservation.itinerary?.checkIn ?? ''} – ${reservation.itinerary?.checkOut ?? ''}</p></body></html>`; const digest = sha256(html); await this.database.query(`INSERT INTO guest_stay_specimens(document_id, reservation_id, customer_id, locale, sequence, sha256, html) VALUES ($1, $2, $3, $4, $5, $6, $7)`, [documentId, reservationId, session.customer_id, locale, sequence, digest, html]); return { documentId, reservationId, locale, sequence, sha256: digest, createdAt: new Date().toISOString() }; }
  async getStayConfirmationSpecimen(session, reservationId, documentId) { await this.reservationProjection(session, reservationId); const r = await this.database.query(`SELECT document_id, locale, sequence, sha256, created_at, html FROM guest_stay_specimens WHERE document_id = $1 AND reservation_id = $2 AND customer_id = $3`, [documentId, reservationId, session.customer_id]); if (!r.rowCount) throw new PostgresAuthError('NOT_FOUND', 404); return { documentId: r.rows[0].document_id, reservationId, locale: r.rows[0].locale, sequence: r.rows[0].sequence, sha256: r.rows[0].sha256, createdAt: r.rows[0].created_at, html: r.rows[0].html }; }
  async privacyProjection(session) {
    const result = await this.database.query(
      `SELECT id, kind, status, requested_at, completed_at FROM privacy_requests
       WHERE customer_id = $1 ORDER BY requested_at DESC`,
      [session.customer_id],
    );
    return { requests: result.rows };
  }
  async requestPrivacyAction(session, kind) {
    if (!['UNSUBSCRIBE', 'ERASURE', 'EXPORT'].includes(kind)) throw new PostgresAuthError('INVALID_PRIVACY_ACTION', 400);
    const id = randomUUID();
    await this.database.query(
      `INSERT INTO privacy_requests(id, customer_id, kind, status) VALUES ($1, $2, $3, 'REQUESTED')`,
      [id, session.customer_id, kind],
    );
    return { requestId: id, kind, status: 'REQUESTED' };
  }
  async customerDataExport(session) {
    return { customerId: session.customer_id, reservations: await this.reservationHistory(session) };
  }
}
