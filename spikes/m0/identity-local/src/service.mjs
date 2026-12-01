import { randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { transaction } from './database.mjs';
import {
  decryptLocalSecret,
  encryptLocalSecret,
  keyedHash,
  normalizeEmail,
  randomToken,
  safeEqualHex,
  sha256,
  verifyTotp,
} from './security.mjs';
import { evaluateStayAccess, projectRetentionSchedule, STAY_ACCESS_DEFAULTS } from './stay-access-policy.mjs';

export const GENERIC_START = Object.freeze({
  message: 'If this address is eligible, a code will arrive shortly.',
});
export const GENERIC_VERIFY_FAILURE = Object.freeze({
  code: 'INVALID_OR_EXPIRED_CODE',
  message: 'The code is invalid or expired.',
});

const PASSWORD_HASH_OPTIONS = Object.freeze({ N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const PASSWORD_HASH_BYTES = 64;
const WELCOME_CONTENT_ID = 'welcome-main';
const WELCOME_SEED = Object.freeze({
  fr: Object.freeze({ title: 'Message de bienvenue · exemple', body: 'Contenu de démonstration synthétique. Les informations réelles du logement restent à confirmer.' }),
  en: Object.freeze({ title: 'Welcome message · sample', body: 'Synthetic demonstration content. Real property details still need to be confirmed.' }),
  es: Object.freeze({ title: 'Mensaje de bienvenida · ejemplo', body: 'Contenido sintético de demostración. Los detalles reales del alojamiento aún deben confirmarse.' }),
});

function passwordHash(password, salt) {
  return scryptSync(String(password), salt, PASSWORD_HASH_BYTES, PASSWORD_HASH_OPTIONS).toString('base64url');
}

export function encodePasswordHash(password) {
  const salt = randomUUID();
  return `scrypt$16384$${salt}$${passwordHash(password, salt)}`;
}

export function verifyPasswordHash(password, encoded) {
  const [algorithm, cost, salt, expected] = String(encoded ?? '').split('$');
  if (algorithm !== 'scrypt' || cost !== '16384' || !salt || !expected) return false;
  const actual = Buffer.from(passwordHash(password, salt), 'base64url');
  const wanted = Buffer.from(expected, 'base64url');
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

function canonicalWelcomeContent(content) {
  const locales = ['fr', 'en', 'es'];
  if (!content || typeof content !== 'object' || Array.isArray(content)
    || Object.keys(content).length !== locales.length || locales.some((locale) => !Object.hasOwn(content, locale))) {
    throw new AuthError('INVALID_CONTENT', 400);
  }
  const normalized = {};
  for (const locale of locales) {
    const translation = content[locale];
    if (!translation || typeof translation !== 'object' || Array.isArray(translation)
      || Object.keys(translation).length !== 2 || !Object.hasOwn(translation, 'title') || !Object.hasOwn(translation, 'body')
      || typeof translation.title !== 'string' || typeof translation.body !== 'string') {
      throw new AuthError('INVALID_CONTENT', 400);
    }
    const title = translation.title.trim();
    const body = translation.body.trim();
    if (!title || title.length > 120 || !body || body.length > 2_000) throw new AuthError('INVALID_CONTENT', 400);
    normalized[locale] = { title, body };
  }
  return normalized;
}

function canonicalSiteCopy(content) {
  const locales = ['fr', 'en', 'es'];
  if (!content || typeof content !== 'object' || Array.isArray(content)
    || Object.keys(content).length !== locales.length || locales.some((locale) => !Object.hasOwn(content, locale))) {
    throw new AuthError('INVALID_CONTENT', 400);
  }
  const normalized = {};
  for (const locale of locales) {
    const value = content[locale];
    const text = typeof value === 'string' ? value.trim() : String(value?.text ?? '').trim();
    if (!text || text.length > 5_000) throw new AuthError('INVALID_CONTENT', 400);
    normalized[locale] = { text };
  }
  return normalized;
}

function welcomeContentDigest(content) {
  return sha256(JSON.stringify(content));
}

function addCalendarDays(dateValue, days) {
  const [year, month, day] = dateValue.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function parisNoon(dateValue) {
  const [year, month, day] = dateValue.split('-').map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day, 12);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  let instant = targetAsUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));
    const renderedAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    instant += targetAsUtc - renderedAsUtc;
  }
  return instant;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const SPECIMEN_COPY = Object.freeze({
  fr: Object.freeze({
    title: 'Confirmation de séjour · spécimen', label: 'DOCUMENT SPÉCIMEN · NON ÉMIS',
    warning: 'Document de démonstration sans valeur légale. Ce document n’est ni une facture ni un reçu, et ne prouve ni réservation réelle ni paiement.',
    reference: 'Référence synthétique', arrival: 'Arrivée', departure: 'Départ', amount: 'Montant illustratif',
    metadata: 'Créé pour la démonstration locale', note: 'Référence, dates et montant entièrement synthétiques.',
  }),
  en: Object.freeze({
    title: 'Stay confirmation · specimen', label: 'SPECIMEN DOCUMENT · NOT ISSUED',
    warning: 'Demonstration document with no legal value. This is neither an invoice nor a receipt and proves no real booking or payment.',
    reference: 'Synthetic reference', arrival: 'Arrival', departure: 'Departure', amount: 'Illustrative amount',
    metadata: 'Created for the local demonstration', note: 'Reference, dates and amount are entirely synthetic.',
  }),
  es: Object.freeze({
    title: 'Confirmación de estancia · espécimen', label: 'DOCUMENTO DE MUESTRA · NO EMITIDO',
    warning: 'Documento de demostración sin valor legal. No es una factura ni un recibo, y no acredita una reserva real ni un pago.',
    reference: 'Referencia sintética', arrival: 'Llegada', departure: 'Salida', amount: 'Importe ilustrativo',
    metadata: 'Creado para la demostración local', note: 'La referencia, las fechas y el importe son totalmente sintéticos.',
  }),
});

function renderStaySpecimen({ reservationId, locale, sequence, createdAt, itinerary, billing }) {
  const copy = SPECIMEN_COPY[locale];
  const reference = escapeHtml(`SYNTHETIC-${reservationId}`);
  const arrival = escapeHtml(itinerary.checkIn);
  const departure = escapeHtml(itinerary.checkOut);
  const currency = /^[A-Z]{3}$/.test(String(billing.currency ?? '')) ? billing.currency : 'EUR';
  const totalMinor = Number.isSafeInteger(billing.totalMinor) ? billing.totalMinor : 0;
  const numericAmount = (Math.abs(totalMinor) / 100).toFixed(2);
  const amount = locale === 'en' ? `${currency} ${numericAmount}` : `${numericAmount.replace('.', ',')} ${currency}`;
  const createdIso = new Date(createdAt).toISOString();
  const safeAmount = escapeHtml(amount);
  const safeCreated = escapeHtml(createdIso);
  const safeCurrency = escapeHtml(currency);
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${escapeHtml(copy.title)}</title>
  <style>
    :root { color-scheme: light; font-family: Georgia, 'Times New Roman', serif; color: #302a27; background: #fff; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 2rem; }
    main { width: min(48rem, 100%); margin: 0 auto; padding: clamp(1.5rem, 6vw, 4rem); border: 1px solid #ded8d2; }
    .specimen { display: inline-block; margin: 0 0 1.5rem; padding: .55rem .75rem; border: 2px solid #7b302b; color: #7b302b; font: 700 .78rem/1.3 Arial, sans-serif; letter-spacing: .08em; }
    h1 { margin: 0 0 1rem; font-size: clamp(2rem, 7vw, 3.5rem); font-weight: 400; line-height: 1.05; }
    .warning { margin: 0 0 2rem; padding: 1rem; background: #f5f0ec; font: 1rem/1.55 Arial, sans-serif; }
    dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.5rem; margin: 0; }
    dt { margin-bottom: .35rem; color: #6d625a; font: .78rem/1.4 Arial, sans-serif; }
    dd { margin: 0; overflow-wrap: anywhere; font: 1.05rem/1.4 Arial, sans-serif; }
    .amount { grid-column: 1 / -1; padding-top: 1rem; border-top: 1px solid #ded8d2; }
    .amount dd { font-size: 1.4rem; }
    footer { margin-top: 2.5rem; padding-top: 1rem; border-top: 1px solid #ded8d2; color: #6d625a; font: .82rem/1.5 Arial, sans-serif; }
    @media (max-width: 36rem) { body { padding: .5rem; } dl { grid-template-columns: 1fr; gap: 1rem; } .amount { grid-column: auto; } }
    @media print { body { padding: 0; } main { width: 100%; border: 0; } }
  </style>
</head>
<body>
  <main>
    <p class="specimen">${escapeHtml(copy.label)}</p>
    <h1>${escapeHtml(copy.title)}</h1>
    <p class="warning">${escapeHtml(copy.warning)}</p>
    <dl>
      <div><dt>${escapeHtml(copy.reference)}</dt><dd>${reference}</dd></div>
      <div><dt>${escapeHtml(copy.arrival)}</dt><dd><time datetime="${arrival}">${arrival}</time></dd></div>
      <div><dt>${escapeHtml(copy.departure)}</dt><dd><time datetime="${departure}">${departure}</time></dd></div>
      <div class="amount"><dt>${escapeHtml(copy.amount)} · ${safeCurrency}</dt><dd>${safeAmount}</dd></div>
    </dl>
    <footer>
      <p>${escapeHtml(copy.metadata)} · <time datetime="${safeCreated}">${safeCreated}</time></p>
      <p>${escapeHtml(copy.note)} · ${escapeHtml(copy.warning)}</p>
      <p>Specimen ${sequence}</p>
    </footer>
  </main>
</body>
</html>`;
}

export class AuthError extends Error {
  constructor(code, status = 401) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export class LocalAuthService {
  constructor({
    db,
    pepper,
    mailSink,
    now = () => Date.now(),
    otpTtlMs = 5 * 60_000,
    otpMaxAttempts = 5,
    rateWindowMs = 10 * 60_000,
    ratePerEmail = 3,
    ratePerIp = 10,
    idleSessionMs = 30 * 60_000,
    absoluteSessionMs = 7 * 24 * 60 * 60_000,
    freshAuthMs = 5 * 60_000,
    ownerPasswordRateLimit = 5,
  }) {
    Object.assign(this, {
      db,
      pepper,
      mailSink,
      now,
      otpTtlMs,
      otpMaxAttempts,
      rateWindowMs,
      ratePerEmail,
      ratePerIp,
      idleSessionMs,
      absoluteSessionMs,
      freshAuthMs,
      ownerPasswordRateLimit,
    });
    this.ownerPasswordAttempts = new Map();
    this.ownerPasswordDummyHash = encodePasswordHash(randomUUID());
  }

  seedFixtures(seed, ownerTotpSecret, ownerPassword = randomUUID()) {
    return transaction(this.db, () => {
      const customerIds = new Map();
      for (const customer of seed.customers) {
        const email = normalizeEmail(customer.email);
        if (!email?.endsWith('@example.com')) throw new Error('fixtures must use example.com');
        let row = this.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get(email);
        if (!row) {
          const id = randomUUID();
          const encrypted = customer.role === 'owner' ? encryptLocalSecret(this.pepper, ownerTotpSecret) : null;
          this.db.prepare(
            'INSERT INTO customers(id, normalized_email, role, status, totp_secret_enc, created_at, owner_password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ).run(id, email, customer.role, customer.status, encrypted, this.now(), customer.role === 'owner' ? encodePasswordHash(ownerPassword) : null);
          row = { id };
          if (customer.role === 'owner') {
            this.db.prepare('INSERT INTO owner_allowlist(customer_id, created_at) VALUES (?, ?)').run(id, this.now());
          }
        }
        if (customer.role === 'owner') {
          const existing = this.db.prepare('SELECT owner_password_hash FROM customers WHERE id = ?').get(row.id);
          if (!existing.owner_password_hash) {
            this.db.prepare('UPDATE customers SET owner_password_hash = ? WHERE id = ?').run(encodePasswordHash(ownerPassword), row.id);
          }
        }
        customerIds.set(email, row.id);
      }
      for (const reservation of seed.reservations) {
        const customerId = customerIds.get(normalizeEmail(reservation.customerEmail));
        this.db.prepare(
          'INSERT OR IGNORE INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run(
          reservation.id,
          customerId,
          JSON.stringify(reservation.itinerary),
          JSON.stringify(reservation.billing),
          this.now(),
        );
      }
      const owner = this.db.prepare(
        `SELECT c.id FROM customers c JOIN owner_allowlist o ON o.customer_id = c.id
         WHERE c.role = 'owner' AND c.status = 'ACTIVE' ORDER BY c.created_at LIMIT 1`,
      ).get();
      if (!owner) throw new Error('an active allowlisted owner fixture is required');
      const seedContent = canonicalWelcomeContent(WELCOME_SEED);
      this.db.prepare(
        `INSERT OR IGNORE INTO owner_welcome_versions
         (content_id, version, source_version, published_at, actor_customer_id, sha256, content_json)
         VALUES (?, 1, NULL, ?, ?, ?, ?)`,
      ).run(WELCOME_CONTENT_ID, this.now(), owner.id, welcomeContentDigest(seedContent), JSON.stringify(seedContent));
      return Object.fromEntries(customerIds);
    });
  }

  audit(eventType, actorCustomerId = null, subjectId = null, metadata = {}) {
    this.db.prepare(
      'INSERT INTO audit_events(id, created_at, event_type, actor_customer_id, subject_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(randomUUID(), this.now(), eventType, actorCustomerId, subjectId, JSON.stringify(metadata));
  }

  startOtp(rawEmail, ipAddress) {
    const normalized = normalizeEmail(rawEmail);
    const addressKey = normalized ?? `invalid:${sha256(String(rawEmail ?? ''))}`;
    const emailHash = keyedHash(this.pepper, `email:${addressKey}`);
    const ipHash = keyedHash(this.pepper, `ip:${ipAddress}`);
    const at = this.now();
    let delivery = null;

    transaction(this.db, () => {
      this.db.prepare('DELETE FROM otp_rate_events WHERE created_at < ?').run(at - this.rateWindowMs);
      const emailCount = Number(this.db.prepare(
        'SELECT count(*) AS count FROM otp_rate_events WHERE email_hash = ? AND created_at >= ?',
      ).get(emailHash, at - this.rateWindowMs).count);
      const ipCount = Number(this.db.prepare(
        'SELECT count(*) AS count FROM otp_rate_events WHERE ip_hash = ? AND created_at >= ?',
      ).get(ipHash, at - this.rateWindowMs).count);
      this.db.prepare(
        'INSERT INTO otp_rate_events(id, email_hash, ip_hash, created_at) VALUES (?, ?, ?, ?)',
      ).run(randomUUID(), emailHash, ipHash, at);

      if (emailCount >= this.ratePerEmail || ipCount >= this.ratePerIp) {
        this.audit('otp.rate_limited', null, null, { emailHash, ipHash });
        return;
      }

      const customer = normalized
        ? this.db.prepare('SELECT id, status FROM customers WHERE normalized_email = ?').get(normalized)
        : null;
      const challengeId = randomUUID();
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      this.db.prepare(
        'UPDATE otp_challenges SET superseded_at = ? WHERE email_hash = ? AND consumed_at IS NULL AND superseded_at IS NULL',
      ).run(at, emailHash);
      this.db.prepare(
        `INSERT INTO otp_challenges(
          id, email_hash, customer_id, code_hash, created_at, expires_at, attempts, max_attempts, request_ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      ).run(
        challengeId,
        emailHash,
        customer?.status === 'ACTIVE' ? customer.id : null,
        keyedHash(this.pepper, `otp:${challengeId}:${code}`),
        at,
        at + this.otpTtlMs,
        this.otpMaxAttempts,
        ipHash,
      );
      this.audit('otp.requested', customer?.status === 'ACTIVE' ? customer.id : null, challengeId, {});
      if (customer?.status === 'ACTIVE') delivery = { to: normalized, code, challengeId, expiresAt: at + this.otpTtlMs };
    });

    if (delivery) {
      try {
        this.mailSink.deliver(delivery);
      } catch {
        // Delivery is deliberately outside the challenge transaction in this basic spike.
        // Adapter failure must never become a public account-existence oracle.
        try {
          this.audit('otp.delivery_failed', delivery.customerId ?? null, delivery.challengeId, {
            adapter: 'local-mail-sink',
            reason: 'adapter_error',
          });
        } catch {
          // Preserve the generic public contract even if local operator evidence also fails.
        }
      }
    }
    return { ...GENERIC_START };
  }

  verifyOtp(rawEmail, code, { ipAddress, deviceLabel }) {
    const normalized = normalizeEmail(rawEmail);
    const addressKey = normalized ?? `invalid:${sha256(String(rawEmail ?? ''))}`;
    const emailHash = keyedHash(this.pepper, `email:${addressKey}`);
    const at = this.now();
    let customerId = null;
    let challengeId = null;

    transaction(this.db, () => {
      const challenge = this.db.prepare(
        'SELECT * FROM otp_challenges WHERE email_hash = ? ORDER BY created_at DESC, rowid DESC LIMIT 1',
      ).get(emailHash);
      if (!challenge || challenge.consumed_at !== null || challenge.superseded_at !== null || at >= challenge.expires_at) {
        this.audit('otp.failed', challenge?.customer_id ?? null, challenge?.id ?? null, { reason: 'invalid_or_expired' });
        return;
      }
      const candidateHash = keyedHash(this.pepper, `otp:${challenge.id}:${String(code ?? '')}`);
      const valid = Boolean(challenge.customer_id) && safeEqualHex(candidateHash, challenge.code_hash);
      if (Number(challenge.attempts) >= Number(challenge.max_attempts)) {
        this.audit('otp.failed', challenge.customer_id, challenge.id, { reason: 'attempt_limit' });
        return;
      }
      if (!valid) {
        const updated = this.db.prepare(
          `UPDATE otp_challenges
           SET attempts = attempts + 1
           WHERE id = ? AND attempts < max_attempts
           RETURNING attempts, max_attempts`,
        ).get(challenge.id);
        this.audit('otp.failed', challenge.customer_id, challenge.id, {
          reason: Number(updated?.attempts) >= Number(updated?.max_attempts) ? 'attempt_limit' : 'invalid',
        });
        return;
      }
      this.db.prepare('UPDATE otp_challenges SET consumed_at = ? WHERE id = ?').run(at, challenge.id);
      customerId = challenge.customer_id;
      challengeId = challenge.id;
    });

    if (!customerId) return null;
    const session = this.createSession(customerId, 'aal1', at, deviceLabel);
    this.audit('otp.succeeded', customerId, challengeId, { sessionId: session.id, ipHash: keyedHash(this.pepper, `ip:${ipAddress}`) });
    return session;
  }

  authenticateOwnerPassword(rawEmail, password, { ipAddress = 'unknown', deviceLabel = 'Owner browser' } = {}) {
    const email = normalizeEmail(rawEmail);
    const now = this.now();
    for (const [key, entry] of this.ownerPasswordAttempts) {
      if (now - entry.firstAt >= this.rateWindowMs) this.ownerPasswordAttempts.delete(key);
    }
    if (this.ownerPasswordAttempts.size > 5_000) {
      const oldest = [...this.ownerPasswordAttempts].sort((left, right) => left[1].firstAt - right[1].firstAt).slice(0, 1_000);
      for (const [key] of oldest) this.ownerPasswordAttempts.delete(key);
    }
    const keys = [
      keyedHash(this.pepper, `owner-password-email:${email ?? 'invalid'}`),
      keyedHash(this.pepper, `owner-password-ip:${ipAddress}`),
    ];
    const limited = keys.some((key) => (this.ownerPasswordAttempts.get(key)?.count ?? 0) >= this.ownerPasswordRateLimit);
    if (limited) {
      this.audit('owner.password_rate_limited', null, null, {});
      throw new AuthError('OWNER_LOGIN_FAILED', 401);
    }
    for (const key of keys) {
      const entry = this.ownerPasswordAttempts.get(key) ?? { count: 0, firstAt: now };
      this.ownerPasswordAttempts.set(key, { count: entry.count + 1, firstAt: entry.firstAt });
    }
    const owner = email ? this.db.prepare(
      `SELECT c.id, c.owner_password_hash FROM customers c
       JOIN owner_allowlist o ON o.customer_id = c.id
       WHERE c.normalized_email = ? AND c.role = 'owner' AND c.status = 'ACTIVE'`,
    ).get(email) : null;
    const candidate = typeof password === 'string' && password.length > 0 && password.length <= 256 ? password : '';
    const valid = verifyPasswordHash(candidate, owner?.owner_password_hash ?? this.ownerPasswordDummyHash);
    if (!owner || !valid) {
      this.audit('owner.password_failed', owner?.id ?? null, null, {});
      throw new AuthError('OWNER_LOGIN_FAILED', 401);
    }
    for (const key of keys) this.ownerPasswordAttempts.delete(key);
    const session = this.createSession(owner.id, 'aal1', now, deviceLabel);
    this.audit('owner.password_succeeded', owner.id, session.id, {});
    return session;
  }

  createSession(customerId, assurance, authTime, deviceLabel = 'Unknown device') {
    const token = randomToken();
    const csrfToken = randomToken();
    const id = randomUUID();
    const at = this.now();
    this.db.prepare(
      `INSERT INTO sessions(
        id, token_hash, csrf_hash, customer_id, assurance, auth_time, created_at, last_seen_at,
        idle_expires_at, absolute_expires_at, device_label
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      sha256(token),
      sha256(csrfToken),
      customerId,
      assurance,
      authTime,
      at,
      at,
      at + this.idleSessionMs,
      at + this.absoluteSessionMs,
      String(deviceLabel).slice(0, 120),
    );
    return { id, token, csrfToken };
  }

  authenticate(token, { touch = true } = {}) {
    if (!token) throw new AuthError('UNAUTHENTICATED');
    const row = this.db.prepare(
      `SELECT s.*, c.role, c.status FROM sessions s
       JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = ?`,
    ).get(sha256(token));
    const at = this.now();
    if (!row || row.revoked_at !== null || row.status !== 'ACTIVE'
      || at >= row.idle_expires_at || at >= row.absolute_expires_at) {
      if (row && row.revoked_at === null) this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(at, row.id);
      throw new AuthError('UNAUTHENTICATED');
    }
    if (touch) {
      const idleExpires = Math.min(at + this.idleSessionMs, Number(row.absolute_expires_at));
      this.db.prepare('UPDATE sessions SET last_seen_at = ?, idle_expires_at = ? WHERE id = ?').run(at, idleExpires, row.id);
      row.last_seen_at = at;
      row.idle_expires_at = idleExpires;
    }
    return row;
  }

  assertCsrf(session, csrfToken) {
    if (!csrfToken || !safeEqualHex(sha256(csrfToken), session.csrf_hash)) throw new AuthError('CSRF_REJECTED', 403);
  }

  rotateSession(session) {
    return transaction(this.db, () => {
      this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(this.now(), session.id);
      const rotated = this.createSession(session.customer_id, session.assurance, session.auth_time, session.device_label);
      this.audit('session.rotated', session.customer_id, session.id, { replacementSessionId: rotated.id });
      return rotated;
    });
  }

  listSessions(session) {
    return this.db.prepare(
      `SELECT id, assurance, created_at AS createdAt, last_seen_at AS lastSeenAt,
       idle_expires_at AS idleExpiresAt, absolute_expires_at AS absoluteExpiresAt,
       revoked_at AS revokedAt, device_label AS deviceLabel
       FROM sessions WHERE customer_id = ? ORDER BY created_at DESC`,
    ).all(session.customer_id);
  }

  revokeSession(session, targetSessionId) {
    const target = this.db.prepare('SELECT id FROM sessions WHERE id = ? AND customer_id = ?').get(
      targetSessionId,
      session.customer_id,
    );
    if (!target) throw new AuthError('NOT_FOUND', 404);
    this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(this.now(), target.id);
    this.audit('session.revoked', session.customer_id, target.id, {});
  }

  logout(session) {
    this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(this.now(), session.id);
    this.audit('session.logged_out', session.customer_id, session.id, {});
  }

  reservationProjection(session, reservationId) {
    const row = this.db.prepare(
      'SELECT * FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!row) {
      this.audit('reservation.access_denied', session.customer_id, reservationId, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    return {
      id: row.id,
      itinerary: JSON.parse(row.itinerary_json),
      billing: JSON.parse(row.billing_json),
    };
  }

  reservationFinancialDocuments(session, reservationId) {
    const row = this.db.prepare(
      'SELECT id, billing_json AS billingJson FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!row) throw new AuthError('NOT_FOUND', 404);
    const billing = JSON.parse(row.billingJson);
    const currency = /^[A-Z]{3}$/.test(String(billing.currency ?? '')) ? billing.currency : 'EUR';
    const totalMinor = Number.isSafeInteger(billing.totalMinor) && billing.totalMinor >= 0 ? billing.totalMinor : 0;
    const documents = [
      { type: 'BOOKING_CONFIRMATION', status: 'AVAILABLE', label: 'Confirmation de réservation', amountMinor: totalMinor, currency },
      { type: 'PAYMENT_RECEIPT', status: 'NOT_CONFIGURED', label: 'Reçu de paiement', reason: 'PAYMENT_DOCUMENT_PROVIDER_NOT_CONFIGURED' },
      { type: 'INVOICE', status: 'DISABLED', label: 'Facture', reason: 'INVOICE_CONFIGURATION_REQUIRES_OPERATOR_AND_TAX_REVIEW' },
    ];
    this.audit('customer.financial_documents_viewed', session.customer_id, row.id, { documentTypes: documents.map(({ type }) => type) });
    return { reservationId: row.id, documents };
  }

  reservationHistory(session) {
    const rows = this.db.prepare(
      'SELECT id, itinerary_json, billing_json FROM reservations WHERE primary_customer_id = ? ORDER BY created_at DESC, id DESC',
    ).all(session.customer_id);
    return rows.map((row) => ({
      id: row.id,
      itinerary: JSON.parse(row.itinerary_json),
      billing: JSON.parse(row.billing_json),
    }));
  }

  createStayRequest(session, reservationId, { kind, message = '' } = {}) {
    if (!['MODIFICATION', 'CANCELLATION'].includes(kind)) throw new AuthError('INVALID_STAY_REQUEST', 400);
    const reservation = this.db.prepare(
      'SELECT id, itinerary_json AS itineraryJson FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!reservation) throw new AuthError('NOT_FOUND', 404);
    const normalizedMessage = String(message).trim();
    if (!normalizedMessage || normalizedMessage.length > 2_000) throw new AuthError('INVALID_STAY_REQUEST', 400);
    const now = this.now();
    const id = randomUUID();
    this.db.prepare(
      `INSERT INTO stay_requests (id, reservation_id, requester_customer_id, kind, status, message, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'REQUESTED', ?, ?, ?)`,
    ).run(id, reservation.id, session.customer_id, kind, normalizedMessage, now, now);
    this.audit('customer.stay_request_created', session.customer_id, id, { reservationId, kind });
    return { id, reservationId, kind, status: 'REQUESTED', message: normalizedMessage, createdAt: new Date(now).toISOString() };
  }

  customerStayRequestsProjection(session, reservationId) {
    const owned = this.db.prepare('SELECT id FROM reservations WHERE id = ? AND primary_customer_id = ?').get(reservationId, session.customer_id);
    if (!owned) throw new AuthError('NOT_FOUND', 404);
    const rows = this.db.prepare(
      `SELECT id, kind, status, message, created_at AS createdAt, updated_at AS updatedAt, owner_note AS ownerNote
       FROM stay_requests WHERE reservation_id = ? AND requester_customer_id = ? ORDER BY created_at DESC`,
    ).all(reservationId, session.customer_id);
    return { reservationId, requests: rows.map((row) => ({
      id: row.id, kind: row.kind, status: row.status, message: row.message,
      createdAt: new Date(Number(row.createdAt)).toISOString(), updatedAt: new Date(Number(row.updatedAt)).toISOString(),
      ownerNote: row.ownerNote,
    })) };
  }

  ownerStayRequestsProjection(session) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const rows = this.db.prepare(
      `SELECT id, reservation_id AS reservationId, kind, status, message,
              created_at AS createdAt, updated_at AS updatedAt, owner_note AS ownerNote
       FROM stay_requests ORDER BY CASE status WHEN 'REQUESTED' THEN 1 WHEN 'IN_REVIEW' THEN 2 ELSE 3 END, created_at DESC`,
    ).all();
    return { requests: rows.map((row) => ({
      id: row.id, reservationId: row.reservationId, kind: row.kind, status: row.status,
      message: row.message, createdAt: new Date(Number(row.createdAt)).toISOString(),
      updatedAt: new Date(Number(row.updatedAt)).toISOString(), ownerNote: row.ownerNote,
    })) };
  }

  reviewStayRequest(session, requestId, { status, ownerNote = '' } = {}) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    if (!['IN_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(status)) throw new AuthError('INVALID_STAY_REQUEST_STATUS', 400);
    const row = this.db.prepare('SELECT id, reservation_id AS reservationId, kind FROM stay_requests WHERE id = ?').get(requestId);
    if (!row) throw new AuthError('NOT_FOUND', 404);
    const note = String(ownerNote).trim();
    if (note.length > 2_000) throw new AuthError('INVALID_STAY_REQUEST', 400);
    const now = this.now();
    this.db.prepare('UPDATE stay_requests SET status = ?, owner_note = ?, updated_at = ? WHERE id = ?').run(status, note || null, now, requestId);
    this.audit('owner.stay_request_reviewed', session.customer_id, requestId, { status, kind: row.kind });
    return { id: requestId, reservationId: row.reservationId, kind: row.kind, status, ownerNote: note || null, updatedAt: new Date(now).toISOString() };
  }

  createTravelerInvite(session, reservationId, { email, expiresInMs = 7 * 24 * 60 * 60_000 } = {}) {
    const reservation = this.db.prepare('SELECT id FROM reservations WHERE id = ? AND primary_customer_id = ?').get(reservationId, session.customer_id);
    if (!reservation) throw new AuthError('NOT_FOUND', 404);
    const inviteeEmail = normalizeEmail(email);
    if (!inviteeEmail) throw new AuthError('INVALID_INVITE', 400);
    if (!Number.isSafeInteger(expiresInMs) || expiresInMs < 60_000 || expiresInMs > 30 * 24 * 60 * 60_000) throw new AuthError('INVALID_INVITE', 400);
    const token = randomToken(32);
    const now = this.now();
    const id = randomUUID();
    this.db.prepare(
      `INSERT INTO traveler_invites (id, reservation_id, inviter_customer_id, invitee_email, token_hash, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
    ).run(id, reservation.id, session.customer_id, inviteeEmail, keyedHash(this.pepper, `invite:${token}`), now, now + expiresInMs);
    this.audit('customer.traveler_invite_created', session.customer_id, id, { reservationId });
    return { id, reservationId, inviteeEmail, status: 'ACTIVE', expiresAt: new Date(now + expiresInMs).toISOString(), token };
  }

  customerTravelerInvitesProjection(session, reservationId) {
    const owned = this.db.prepare('SELECT id FROM reservations WHERE id = ? AND primary_customer_id = ?').get(reservationId, session.customer_id);
    if (!owned) throw new AuthError('NOT_FOUND', 404);
    const rows = this.db.prepare(
      `SELECT id, invitee_email AS inviteeEmail, status, created_at AS createdAt, expires_at AS expiresAt,
              revoked_at AS revokedAt, accepted_at AS acceptedAt
       FROM traveler_invites WHERE reservation_id = ? AND inviter_customer_id = ? ORDER BY created_at DESC`,
    ).all(reservationId, session.customer_id);
    return { reservationId, invites: rows.map((row) => ({
      id: row.id, inviteeEmail: row.inviteeEmail, status: row.status,
      createdAt: new Date(Number(row.createdAt)).toISOString(), expiresAt: new Date(Number(row.expiresAt)).toISOString(),
      revokedAt: row.revokedAt ? new Date(Number(row.revokedAt)).toISOString() : null,
      acceptedAt: row.acceptedAt ? new Date(Number(row.acceptedAt)).toISOString() : null,
    })) };
  }

  revokeTravelerInvite(session, inviteId) {
    const now = this.now();
    const result = this.db.prepare(
      `UPDATE traveler_invites SET status = 'REVOKED', revoked_at = ?
       WHERE id = ? AND inviter_customer_id = ? AND status IN ('ACTIVE', 'ACCEPTED')`,
    ).run(now, inviteId, session.customer_id);
    if (!result.changes) throw new AuthError('NOT_FOUND', 404);
    this.audit('customer.traveler_invite_revoked', session.customer_id, inviteId, {});
    return { id: inviteId, status: 'REVOKED', revokedAt: new Date(now).toISOString() };
  }

  redeemTravelerInvite(token) {
    if (typeof token !== 'string' || token.length < 20 || token.length > 200) throw new AuthError('INVALID_INVITE', 404);
    const now = this.now();
    const row = this.db.prepare(
      `SELECT i.id, i.reservation_id AS reservationId, i.status, i.expires_at AS expiresAt,
              r.itinerary_json AS itineraryJson
       FROM traveler_invites i JOIN reservations r ON r.id = i.reservation_id
       WHERE i.token_hash = ?`,
    ).get(keyedHash(this.pepper, `invite:${token}`));
    if (!row || row.status === 'REVOKED' || now >= Number(row.expiresAt)) throw new AuthError('INVALID_INVITE', 404);
    if (row.status === 'ACTIVE') this.db.prepare('UPDATE traveler_invites SET status = \'ACCEPTED\', accepted_at = ? WHERE id = ?').run(now, row.id);
    const itinerary = JSON.parse(row.itineraryJson);
    this.audit('traveler_invite.redeemed', null, row.id, { reservationId: row.reservationId });
    return {
      reservationId: row.reservationId,
      status: 'ACCEPTED',
      expiresAt: new Date(Number(row.expiresAt)).toISOString(),
      itinerary: { checkIn: itinerary.checkIn, checkOut: itinerary.checkOut, travellerCount: itinerary.travellerCount ?? itinerary.guestCount ?? null, status: itinerary.status ?? 'CONFIRMED' },
      permissions: { itinerary: true, releasedWelcome: true, billing: false, profile: false, payment: false, requests: false, cancellation: false },
    };
  }

  staySpecimenMetadata(row) {
    return {
      documentId: row.document_id,
      sequence: Number(row.sequence),
      locale: row.locale,
      sha256: row.sha256,
      createdAt: new Date(Number(row.created_at)).toISOString(),
      downloadPath: `/api/v1/me/reservations/${encodeURIComponent(row.reservation_id)}/documents/${encodeURIComponent(row.document_id)}`,
    };
  }

  createStayConfirmationSpecimen(session, reservationId, locale) {
    if (!['fr', 'en', 'es'].includes(locale)) throw new AuthError('INVALID_LOCALE', 400);
    const reservation = this.db.prepare(
      'SELECT id, itinerary_json, billing_json FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!reservation) {
      this.audit('reservation.access_denied', session.customer_id, reservationId, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    return transaction(this.db, () => {
      const existing = this.db.prepare(
        'SELECT * FROM stay_confirmation_specimens WHERE reservation_id = ? AND locale = ?',
      ).get(reservation.id, locale);
      if (existing) {
        this.audit('stay_specimen.returned', session.customer_id, null, {
          sequence: Number(existing.sequence), sha256: existing.sha256,
        });
        return this.staySpecimenMetadata(existing);
      }
      const nextSequence = Number(this.db.prepare(
        'SELECT COALESCE(MAX(sequence), 0) + 1 AS sequence FROM stay_confirmation_specimens WHERE reservation_id = ?',
      ).get(reservation.id).sequence);
      const documentId = randomUUID();
      const createdAt = this.now();
      const itinerary = JSON.parse(reservation.itinerary_json);
      const billing = JSON.parse(reservation.billing_json);
      const html = renderStaySpecimen({ reservationId: reservation.id, locale, sequence: nextSequence, createdAt, itinerary, billing });
      const digest = sha256(html);
      this.db.prepare(
        `INSERT INTO stay_confirmation_specimens
         (document_id, reservation_id, locale, sequence, created_at, created_by_customer_id, sha256, html)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(documentId, reservation.id, locale, nextSequence, createdAt, session.customer_id, digest, html);
      this.audit('stay_specimen.created', session.customer_id, null, { sequence: nextSequence, sha256: digest });
      return this.staySpecimenMetadata({
        document_id: documentId,
        reservation_id: reservation.id,
        sequence: nextSequence,
        locale,
        sha256: digest,
        created_at: createdAt,
      });
    });
  }

  getStayConfirmationSpecimen(session, reservationId, documentId) {
    const row = this.db.prepare(
      `SELECT d.document_id, d.reservation_id, d.locale, d.sequence, d.created_at,
              d.created_by_customer_id, d.sha256, d.html
       FROM stay_confirmation_specimens d
       JOIN reservations r ON r.id = d.reservation_id
       WHERE d.document_id = ? AND d.reservation_id = ? AND r.primary_customer_id = ?`,
    ).get(documentId, reservationId, session.customer_id);
    if (!row) {
      this.audit('stay_specimen.access_denied', session.customer_id, null, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    this.audit('stay_specimen.downloaded', session.customer_id, null, {
      sequence: Number(row.sequence), sha256: row.sha256,
    });
    return { ...this.staySpecimenMetadata(row), html: row.html };
  }

  ownerOperationsProjection(session) {
    const allowlisted = this.db.prepare('SELECT 1 FROM owner_allowlist WHERE customer_id = ?').get(session.customer_id);
    if (!allowlisted || session.role !== 'owner' || session.assurance !== 'aal2') {
      this.audit('owner.operations_denied', session.customer_id, null, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    const now = this.now();
    this.audit('owner.operations_viewed', session.customer_id, null, {});
    this.recordOwnerAlert({ severity: 'HIGH', code: 'CHANNEL_STALE', message: 'Les données de canal d’exemple sont périmées. Réconciliez les disponibilités avant toute réservation.', context: { source: 'SYNTHETIC_CHANNEL' } });
    const alerts = this.ownerAlertsProjection(session).alerts;
    const stayRequestSummary = this.db.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status IN ('REQUESTED','IN_REVIEW') THEN 1 ELSE 0 END) AS open
       FROM stay_requests`,
    ).get();
    const policeFormSummary = this.db.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status <> 'VALIDATED' THEN 1 ELSE 0 END) AS pending
       FROM police_forms`,
    ).get();
    const dailyBrief = {
      openAlerts: alerts.filter((alert) => alert.status !== 'RESOLVED').length,
      openStayRequests: Number(stayRequestSummary?.open ?? 0),
      policeFormsPending: Number(policeFormSummary?.pending ?? 0),
      nextArrival: '2028-02-12',
      nextDeparture: '2028-02-15',
      source: 'SYNTHETIC_REVIEW_FIXTURE',
    };
    return {
      environment: 'SYNTHETIC_REVIEW_FIXTURE',
      generatedAt: new Date(now).toISOString(),
      reservations: [
        { id: 'RES-DEMO-001', status: 'CONFIRMED', source: 'DIRECT', checkIn: '2028-02-12', checkOut: '2028-02-15', guestCount: 4, readiness: 'READY_FOR_REVIEW' },
      ],
      holds: [
        { id: 'HOLD-DEMO-ACTIVE', status: 'ACTIVE', checkIn: '2028-03-02', checkOut: '2028-03-05', guestCount: 2, expiresAt: new Date(now + 14 * 60_000).toISOString() },
        { id: 'HOLD-DEMO-EXPIRED', status: 'EXPIRED', checkIn: '2028-03-08', checkOut: '2028-03-10', guestCount: 3, expiresAt: new Date(now - 15 * 60_000).toISOString() },
      ],
      channel: { status: 'STALE', source: 'SYNTHETIC_CHANNEL', minutesSinceSync: 93, expectedIntervalMinutes: 30 },
      alerts,
      dailyBrief,
    };
  }

  ownerReservationsProjection(session, search = '') {
    this.assertOwnerWelcomeAccess(session);
    const term = String(search ?? '').trim();
    const rows = this.db.prepare(
      `SELECT r.id, r.itinerary_json AS itineraryJson, r.billing_json AS billingJson,
              r.created_at AS createdAt, c.status AS customerStatus
       FROM reservations r JOIN customers c ON c.id = r.primary_customer_id
       WHERE (? = '' OR r.id LIKE ?) ORDER BY r.created_at DESC LIMIT 100`,
    ).all(term, `%${term}%`);
    const reservations = rows.map((row) => {
      const itinerary = JSON.parse(row.itineraryJson);
      const billing = JSON.parse(row.billingJson);
      const forms = this.db.prepare(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'VALIDATED' THEN 1 ELSE 0 END) AS validated
         FROM police_forms WHERE reservation_id = ?`,
      ).get(row.id);
      const requests = this.db.prepare(
        `SELECT COUNT(*) AS count FROM stay_requests WHERE reservation_id = ? AND status IN ('REQUESTED','IN_REVIEW')`,
      ).get(row.id);
      return {
        id: row.id,
        status: itinerary.status ?? 'CONFIRMED',
        checkIn: itinerary.checkIn,
        checkOut: itinerary.checkOut,
        travellerCount: itinerary.travellerCount ?? itinerary.guestCount ?? null,
        customerStatus: row.customerStatus,
        createdAt: new Date(Number(row.createdAt)).toISOString(),
        billing: {
          currency: /^[A-Z]{3}$/.test(String(billing.currency ?? '')) ? billing.currency : 'EUR',
          totalMinor: Number.isSafeInteger(billing.totalMinor) ? billing.totalMinor : 0,
          paymentStatus: billing.paymentStatus ?? 'UNKNOWN',
        },
        policeForms: { submitted: Number(forms.total ?? 0), validated: Number(forms.validated ?? 0) },
        openRequests: Number(requests.count ?? 0),
      };
    });
    this.audit('owner.reservations_viewed', session.customer_id, null, { count: reservations.length, searched: Boolean(term) });
    return { reservations };
  }

  ownerReservationDetailProjection(session, reservationId) {
    this.assertOwnerWelcomeAccess(session);
    const result = this.ownerReservationsProjection(session, reservationId);
    const reservation = result.reservations.find((item) => item.id === reservationId);
    if (!reservation) throw new AuthError('NOT_FOUND', 404);
    const requests = this.db.prepare(
      `SELECT id, kind, status, created_at AS createdAt, updated_at AS updatedAt, owner_note AS ownerNote
       FROM stay_requests WHERE reservation_id = ? ORDER BY created_at DESC`,
    ).all(reservationId).map((row) => ({
      id: row.id, kind: row.kind, status: row.status,
      createdAt: new Date(Number(row.createdAt)).toISOString(), updatedAt: new Date(Number(row.updatedAt)).toISOString(),
      ownerNote: row.ownerNote,
    }));
    return { reservation, requests };
  }

  assertOwnerWelcomeAccess(session, { fresh = false } = {}) {
    const allowlisted = this.db.prepare('SELECT 1 FROM owner_allowlist WHERE customer_id = ?').get(session.customer_id);
    if (!allowlisted || session.role !== 'owner' || session.assurance !== 'aal2') {
      this.audit('owner.welcome_access_denied', session.customer_id, null, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    if (fresh && this.now() - Number(session.auth_time) > this.freshAuthMs) {
      this.audit('owner.welcome_action_denied', session.customer_id, null, { reason: 'fresh_auth_required' });
      throw new AuthError('FRESH_AAL2_REQUIRED', 403);
    }
  }

  ownerWelcomeSnapshot() {
    const rows = this.db.prepare(
      `SELECT version, source_version AS sourceVersion, published_at AS publishedAt,
              sha256, content_json AS contentJson
       FROM owner_welcome_versions WHERE content_id = ? ORDER BY version`,
    ).all(WELCOME_CONTENT_ID);
    const versions = rows.map((row) => ({
      version: Number(row.version),
      sourceVersion: row.sourceVersion === null ? null : Number(row.sourceVersion),
      publishedAt: new Date(Number(row.publishedAt)).toISOString(),
      sha256: row.sha256,
      content: JSON.parse(row.contentJson),
    }));
    return {
      environment: 'SYNTHETIC_REVIEW_FIXTURE',
      currentVersion: versions.at(-1)?.version ?? 0,
      versions,
    };
  }

  ownerWelcomeContentProjection(session) {
    this.assertOwnerWelcomeAccess(session);
    const snapshot = this.ownerWelcomeSnapshot();
    const current = snapshot.versions.at(-1);
    this.audit('owner.welcome_content_viewed', session.customer_id, WELCOME_CONTENT_ID, {
      version: snapshot.currentVersion,
      sha256: current?.sha256 ?? null,
    });
    return snapshot;
  }

  stayPolicyConfig() {
    const row = this.db.prepare(
      `SELECT release_lead_hours AS releaseLeadHours,
              police_form_retention_months AS policeFormRetentionMonths
       FROM stay_policy_config WHERE config_key = 'default'`,
    ).get();
    return row ? {
      releaseLeadHours: Number(row.releaseLeadHours),
      policeFormRetentionMonths: Number(row.policeFormRetentionMonths),
    } : STAY_ACCESS_DEFAULTS;
  }

  ownerStayPolicyProjection(session) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    return { environment: 'SYNTHETIC_REVIEW_FIXTURE', ...this.stayPolicyConfig() };
  }

  updateStayPolicyConfig(session, config) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const releaseLeadHours = Number(config?.releaseLeadHours);
    const policeFormRetentionMonths = Number(config?.policeFormRetentionMonths);
    if (!Number.isSafeInteger(releaseLeadHours) || releaseLeadHours < 0 || releaseLeadHours > 720
      || !Number.isSafeInteger(policeFormRetentionMonths) || policeFormRetentionMonths < 1 || policeFormRetentionMonths > 24) {
      throw new AuthError('INVALID_STAY_POLICY', 400);
    }
    const updatedAt = this.now();
    this.db.prepare(
      `UPDATE stay_policy_config SET release_lead_hours = ?, police_form_retention_months = ?, updated_at = ?, updated_by_customer_id = ?
       WHERE config_key = 'default'`,
    ).run(releaseLeadHours, policeFormRetentionMonths, updatedAt, session.customer_id);
    this.audit('owner.stay_policy_updated', session.customer_id, 'default', { releaseLeadHours, policeFormRetentionMonths });
    return { environment: 'SYNTHETIC_REVIEW_FIXTURE', releaseLeadHours, policeFormRetentionMonths, updatedAt: new Date(updatedAt).toISOString() };
  }

  customerPoliceFormsProjection(session, reservationId) {
    const reservation = this.db.prepare(
      'SELECT id, itinerary_json AS itineraryJson FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!reservation) throw new AuthError('NOT_FOUND', 404);
    const itinerary = JSON.parse(reservation.itineraryJson);
    const forms = this.db.prepare(
      `SELECT traveller_index AS travellerIndex, status, submitted_at AS submittedAt,
              validated_at AS validatedAt, retention_until AS retentionUntil
       FROM police_forms WHERE reservation_id = ? ORDER BY traveller_index`,
    ).all(reservation.id).map((row) => ({
      travellerIndex: Number(row.travellerIndex), status: row.status,
      submittedAt: row.submittedAt ? new Date(Number(row.submittedAt)).toISOString() : null,
      validatedAt: row.validatedAt ? new Date(Number(row.validatedAt)).toISOString() : null,
      retentionUntil: row.retentionUntil,
    }));
    const travellerCount = Number.isSafeInteger(itinerary.travellerCount) ? itinerary.travellerCount : Number.isSafeInteger(itinerary.guestCount) ? itinerary.guestCount : 1;
    const nationality = itinerary.bookerNationality ?? itinerary.nationality ?? 'FR';
    const validatedPoliceFormCount = forms.filter((form) => form.status === 'VALIDATED').length;
    const policy = evaluateStayAccess({
      checkIn: itinerary.checkIn, checkOut: itinerary.checkOut, bookerNationality: nationality,
      travellerCount, validatedPoliceFormCount, now: new Date(this.now()),
      cancelled: itinerary.status === 'CANCELLED' || itinerary.cancelled === true,
      revoked: itinerary.accessRevoked === true, config: this.stayPolicyConfig(),
    });
    return { reservationId, requiredPoliceForms: policy.requiredPoliceForms, validatedPoliceFormCount, accessStatus: policy.status, forms };
  }

  recordOwnerAlert({ severity = 'MEDIUM', code, message, context = {}, notify = true } = {}) {
    if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) || !code || !message) throw new TypeError('invalid owner alert');
    const existing = this.db.prepare(`SELECT id, notification_sent_at AS notificationSentAt FROM owner_alerts WHERE code = ? AND status <> 'RESOLVED' ORDER BY created_at DESC LIMIT 1`).get(code);
    const now = this.now();
    const id = existing?.id ?? randomUUID();
    if (!existing) this.db.prepare(`INSERT INTO owner_alerts (id, severity, code, status, message, context_json, created_at) VALUES (?, ?, ?, 'OPEN', ?, ?, ?)`).run(id, severity, code, String(message).slice(0, 500), JSON.stringify(context ?? {}), now);
    if (notify && !existing?.notificationSentAt) {
      const owner = this.db.prepare(`SELECT c.normalized_email AS email FROM customers c JOIN owner_allowlist o ON o.customer_id = c.id WHERE c.role = 'owner' AND c.status = 'ACTIVE' ORDER BY c.created_at LIMIT 1`).get();
      if (owner?.email) {
        try {
          this.mailSink.deliver({ kind: 'owner-alert', to: owner.email, alertId: id, severity, code, message: String(message).slice(0, 500), createdAt: new Date(now).toISOString() });
          this.db.prepare('UPDATE owner_alerts SET notification_sent_at = ? WHERE id = ?').run(now, id);
        } catch (error) { this.audit('owner.alert_delivery_failed', null, id, { code, error: error?.code ?? 'DELIVERY_FAILED' }); }
      }
    }
    return id;
  }

  ownerAlertsProjection(session) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const rows = this.db.prepare(`SELECT id, severity, code, status, message, created_at AS createdAt, acknowledged_at AS acknowledgedAt, resolved_at AS resolvedAt FROM owner_alerts ORDER BY CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END, created_at DESC`).all();
    return { alerts: rows.map((row) => ({ id: row.id, severity: row.severity, code: row.code, status: row.status, message: row.message, createdAt: new Date(Number(row.createdAt)).toISOString(), acknowledgedAt: row.acknowledgedAt ? new Date(Number(row.acknowledgedAt)).toISOString() : null, resolvedAt: row.resolvedAt ? new Date(Number(row.resolvedAt)).toISOString() : null })) };
  }

  acknowledgeOwnerAlert(session, alertId, { resolve = false } = {}) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const now = this.now();
    const result = this.db.prepare(`UPDATE owner_alerts SET status = ?, acknowledged_at = COALESCE(acknowledged_at, ?), resolved_at = CASE WHEN ? = 'RESOLVED' THEN ? ELSE resolved_at END WHERE id = ? AND status <> 'RESOLVED'`).run(resolve ? 'RESOLVED' : 'ACKNOWLEDGED', now, resolve ? 'RESOLVED' : 'ACKNOWLEDGED', now, alertId);
    if (!result.changes) throw new AuthError('NOT_FOUND', 404);
    this.audit('owner.alert_acknowledged', session.customer_id, alertId, { resolved: Boolean(resolve) });
    return { ok: true, id: alertId, status: resolve ? 'RESOLVED' : 'ACKNOWLEDGED' };
  }

  submitPoliceForm(session, reservationId, travellerIndex, formData) {
    const reservation = this.db.prepare(
      'SELECT id, itinerary_json AS itineraryJson FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!reservation) throw new AuthError('NOT_FOUND', 404);
    const itinerary = JSON.parse(reservation.itineraryJson);
    const nationality = String(itinerary.bookerNationality ?? itinerary.nationality ?? 'FR').toUpperCase();
    const travellerCount = Number.isSafeInteger(itinerary.travellerCount) ? itinerary.travellerCount : Number.isSafeInteger(itinerary.guestCount) ? itinerary.guestCount : 1;
    if (nationality === 'FR') throw new AuthError('POLICE_FORM_NOT_REQUIRED', 400);
    if (!Number.isSafeInteger(travellerIndex) || travellerIndex < 1 || travellerIndex > travellerCount) throw new AuthError('INVALID_TRAVELLER', 400);
    if (!formData || typeof formData !== 'object' || Array.isArray(formData)) throw new AuthError('INVALID_POLICE_FORM', 400);
    const fullName = String(formData.fullName ?? '').trim();
    const birthDate = String(formData.birthDate ?? '').trim();
    if (!fullName || fullName.length > 160 || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) throw new AuthError('INVALID_POLICE_FORM', 400);
    const now = this.now();
    const retention = projectRetentionSchedule({ checkIn: itinerary.checkIn, checkOut: itinerary.checkOut, config: this.stayPolicyConfig() });
    // Keep the local demo schema deliberately minimal until the legally reviewed
    // police-form field inventory is approved; never persist arbitrary client keys.
    const encrypted = encryptLocalSecret(this.pepper, JSON.stringify({ fullName, birthDate }));
    this.db.prepare(
      `INSERT INTO police_forms (id, reservation_id, traveller_index, status, payload_enc, submitted_at, retention_until, created_at, updated_at)
       VALUES (?, ?, ?, 'SUBMITTED', ?, ?, ?, ?, ?)
       ON CONFLICT(reservation_id, traveller_index) DO UPDATE SET status = 'SUBMITTED', payload_enc = excluded.payload_enc,
       submitted_at = excluded.submitted_at, retention_until = excluded.retention_until, updated_at = excluded.updated_at`,
    ).run(randomUUID(), reservation.id, travellerIndex, encrypted, now, retention.policeForm.legalRetentionUntil, now, now);
    this.audit('customer.police_form_submitted', session.customer_id, reservation.id, { travellerIndex });
    return this.customerPoliceFormsProjection(session, reservationId);
  }

  validatePoliceForm(session, reservationId, travellerIndex) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const row = this.db.prepare(
      `SELECT p.id, p.status, r.itinerary_json AS itineraryJson
       FROM police_forms p JOIN reservations r ON r.id = p.reservation_id
       WHERE p.reservation_id = ? AND p.traveller_index = ?`,
    ).get(reservationId, travellerIndex);
    if (!row) throw new AuthError('NOT_FOUND', 404);
    if (row.status !== 'SUBMITTED') throw new AuthError('INVALID_POLICE_FORM_STATUS', 409);
    const itinerary = JSON.parse(row.itineraryJson);
    const retention = projectRetentionSchedule({ checkIn: itinerary.checkIn, checkOut: itinerary.checkOut, config: this.stayPolicyConfig() });
    const now = this.now();
    this.db.prepare(
      `UPDATE police_forms SET status = 'VALIDATED', validated_at = ?, retention_until = ?, updated_at = ? WHERE id = ?`,
    ).run(now, retention.policeForm.legalRetentionUntil, now, row.id);
    this.audit('owner.police_form_validated', session.customer_id, reservationId, { travellerIndex });
    return { ok: true, reservationId, travellerIndex, status: 'VALIDATED', validatedAt: new Date(now).toISOString() };
  }

  ownerPoliceFormsProjection(session) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const rows = this.db.prepare(
      `SELECT p.reservation_id AS reservationId, p.traveller_index AS travellerIndex,
              p.status, p.submitted_at AS submittedAt, p.validated_at AS validatedAt,
              p.retention_until AS retentionUntil
       FROM police_forms p ORDER BY p.updated_at DESC, p.reservation_id, p.traveller_index`,
    ).all();
    return {
      environment: 'SYNTHETIC_REVIEW_FIXTURE',
      forms: rows.map((row) => ({
        reservationId: row.reservationId, travellerIndex: Number(row.travellerIndex), status: row.status,
        submittedAt: row.submittedAt ? new Date(Number(row.submittedAt)).toISOString() : null,
        validatedAt: row.validatedAt ? new Date(Number(row.validatedAt)).toISOString() : null,
        retentionUntil: row.retentionUntil,
      })),
    };
  }

  customerWelcomeProjection(session, reservationId, locale, { forceRelease = false } = {}) {
    if (!['fr', 'en', 'es'].includes(locale)) throw new AuthError('INVALID_LOCALE', 400);
    const reservation = this.db.prepare(
      'SELECT id, itinerary_json AS itineraryJson FROM reservations WHERE id = ? AND primary_customer_id = ?',
    ).get(reservationId, session.customer_id);
    if (!reservation) {
      this.audit('customer.welcome_access_denied', session.customer_id, reservationId, {});
      throw new AuthError('NOT_FOUND', 404);
    }
    const itinerary = JSON.parse(reservation.itineraryJson);
    const travellerCount = Number.isSafeInteger(itinerary.travellerCount)
      ? itinerary.travellerCount : Number.isSafeInteger(itinerary.guestCount) ? itinerary.guestCount : 1;
    const policy = evaluateStayAccess({
      checkIn: itinerary.checkIn,
      checkOut: itinerary.checkOut,
      bookerNationality: itinerary.bookerNationality ?? itinerary.nationality ?? 'FR',
      travellerCount,
      validatedPoliceFormCount: Number.isSafeInteger(itinerary.validatedPoliceFormCount)
        ? itinerary.validatedPoliceFormCount : Number.isSafeInteger(itinerary.policeFormsValidated) ? itinerary.policeFormsValidated : 0,
      now: new Date(this.now()),
      cancelled: itinerary.status === 'CANCELLED' || itinerary.cancelled === true,
      revoked: itinerary.accessRevoked === true,
      config: this.stayPolicyConfig(),
    });
    // `forceRelease` remains a local synthetic-demo capability only. It cannot
    // override cancellation, revocation, checkout expiry, or missing police forms.
    const releaseStatus = forceRelease && policy.status === 'LOCKED' ? 'RELEASED' : policy.status;
    this.audit('customer.welcome_release_evaluated', session.customer_id, reservation.id, {
      locale, releaseStatus, policyStatus: policy.status, releaseAt: policy.releaseAt,
    });
    if (releaseStatus !== 'RELEASED') {
      return {
        environment: 'SYNTHETIC_REVIEW_FIXTURE', reservationId: reservation.id,
        locale, releaseStatus, releaseAt: policy.releaseAt,
        requiredPoliceForms: policy.requiredPoliceForms,
        validatedPoliceFormCount: policy.validatedPoliceFormCount,
      };
    }
    const row = this.db.prepare(
      `SELECT version, published_at AS publishedAt, sha256, content_json AS contentJson
       FROM owner_welcome_versions WHERE content_id = ? ORDER BY version DESC LIMIT 1`,
    ).get(WELCOME_CONTENT_ID);
    if (!row) throw new AuthError('NOT_FOUND', 404);
    const content = canonicalWelcomeContent(JSON.parse(row.contentJson));
    this.audit('customer.welcome_content_viewed', session.customer_id, reservation.id, {
      version: Number(row.version), locale, sha256: row.sha256,
    });
    return {
      environment: 'SYNTHETIC_REVIEW_FIXTURE',
      reservationId: reservation.id,
      locale,
      releaseStatus,
      releaseAt: policy.releaseAt,
      requiredPoliceForms: policy.requiredPoliceForms,
      validatedPoliceFormCount: policy.validatedPoliceFormCount,
      version: Number(row.version),
      publishedAt: new Date(Number(row.publishedAt)).toISOString(),
      sha256: row.sha256,
      content: content[locale],
      protectedContentIncluded: true,
    };
  }

  publishOwnerWelcomeContent(session, expectedVersion, content) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const normalized = canonicalWelcomeContent(content);
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw new AuthError('INVALID_VERSION', 400);
    const canonicalJson = JSON.stringify(normalized);
    const digest = welcomeContentDigest(normalized);
    return transaction(this.db, () => {
      const current = this.db.prepare(
        'SELECT version FROM owner_welcome_versions WHERE content_id = ? ORDER BY version DESC LIMIT 1',
      ).get(WELCOME_CONTENT_ID);
      const currentVersion = Number(current?.version ?? 0);
      if (currentVersion !== expectedVersion) throw new AuthError('VERSION_CONFLICT', 409);
      const version = currentVersion + 1;
      const publishedAt = this.now();
      this.db.prepare(
        `INSERT INTO owner_welcome_versions
         (content_id, version, source_version, published_at, actor_customer_id, sha256, content_json)
         VALUES (?, ?, NULL, ?, ?, ?, ?)`,
      ).run(WELCOME_CONTENT_ID, version, publishedAt, session.customer_id, digest, canonicalJson);
      this.audit('owner.welcome_content_published', session.customer_id, WELCOME_CONTENT_ID, { version, sha256: digest });
      return this.ownerWelcomeSnapshot();
    });
  }

  ownerSiteCopyProjection(session, contentId) {
    this.assertOwnerWelcomeAccess(session);
    if (typeof contentId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(contentId) || contentId === WELCOME_CONTENT_ID) {
      throw new AuthError('INVALID_CONTENT_ID', 400);
    }
    const rows = this.db.prepare(
      `SELECT version, published_at AS publishedAt, sha256, content_json AS contentJson
       FROM site_copy_versions WHERE content_id = ? ORDER BY version`,
    ).all(contentId);
    return {
      contentId,
      currentVersion: Number(rows.at(-1)?.version ?? 0),
      versions: rows.map((row) => ({
        version: Number(row.version), publishedAt: new Date(Number(row.publishedAt)).toISOString(),
        sha256: row.sha256, content: canonicalSiteCopy(JSON.parse(row.contentJson)),
      })),
    };
  }

  publishOwnerSiteCopy(session, contentId, expectedVersion, content) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    if (typeof contentId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(contentId) || contentId === WELCOME_CONTENT_ID) {
      throw new AuthError('INVALID_CONTENT_ID', 400);
    }
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) throw new AuthError('INVALID_VERSION', 400);
    const normalized = canonicalSiteCopy(content);
    const digest = welcomeContentDigest(normalized);
    return transaction(this.db, () => {
      const current = this.db.prepare(
        'SELECT version FROM site_copy_versions WHERE content_id = ? ORDER BY version DESC LIMIT 1',
      ).get(contentId);
      const currentVersion = Number(current?.version ?? 0);
      if (currentVersion !== expectedVersion) throw new AuthError('VERSION_CONFLICT', 409);
      const version = currentVersion + 1;
      const publishedAt = this.now();
      this.db.prepare(
        `INSERT INTO site_copy_versions (content_id, version, published_at, actor_customer_id, sha256, content_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(contentId, version, publishedAt, session.customer_id, digest, JSON.stringify(normalized));
      this.audit('owner.site_copy_published', session.customer_id, contentId, { version, sha256: digest });
      return this.ownerSiteCopyProjection(session, contentId);
    });
  }

  privacyProjection(session) {
    const preference = this.db.prepare(
      'SELECT marketing_opt_in AS marketingOptIn, updated_at AS updatedAt FROM customer_preferences WHERE customer_id = ?',
    ).get(session.customer_id);
    const requests = this.db.prepare(
      `SELECT id, kind, status, requested_at AS requestedAt, completed_at AS completedAt
       FROM privacy_requests WHERE customer_id = ? ORDER BY requested_at DESC`,
    ).all(session.customer_id).map((row) => ({
      id: row.id, kind: row.kind, status: row.status,
      requestedAt: new Date(Number(row.requestedAt)).toISOString(),
      completedAt: row.completedAt ? new Date(Number(row.completedAt)).toISOString() : null,
    }));
    return {
      marketingOptIn: preference ? Boolean(preference.marketingOptIn) : true,
      preferenceUpdatedAt: preference?.updatedAt ? new Date(Number(preference.updatedAt)).toISOString() : null,
      requests,
    };
  }

  requestPrivacyAction(session, kind) {
    if (!['UNSUBSCRIBE', 'ERASURE', 'EXPORT'].includes(kind)) throw new AuthError('INVALID_PRIVACY_REQUEST', 400);
    const now = this.now();
    const id = randomUUID();
    return transaction(this.db, () => {
      if (kind === 'UNSUBSCRIBE') {
        this.db.prepare(
          `INSERT INTO customer_preferences(customer_id, marketing_opt_in, updated_at) VALUES (?, 0, ?)
           ON CONFLICT(customer_id) DO UPDATE SET marketing_opt_in = 0, updated_at = excluded.updated_at`,
        ).run(session.customer_id, now);
      }
      const status = kind === 'UNSUBSCRIBE' ? 'COMPLETED' : 'REQUESTED';
      this.db.prepare(
        `INSERT INTO privacy_requests(id, customer_id, kind, status, requested_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(id, session.customer_id, kind, status, now, kind === 'UNSUBSCRIBE' ? now : null);
      this.audit('customer.privacy_request_created', session.customer_id, id, { kind, status });
      return { id, kind, status, requestedAt: new Date(now).toISOString(), completedAt: kind === 'UNSUBSCRIBE' ? new Date(now).toISOString() : null };
    });
  }

  customerDataExport(session) {
    const customer = this.db.prepare(
      'SELECT normalized_email AS email, created_at AS createdAt, status FROM customers WHERE id = ?',
    ).get(session.customer_id);
    const reservations = this.db.prepare(
      'SELECT id, itinerary_json AS itineraryJson, billing_json AS billingJson, created_at AS createdAt FROM reservations WHERE primary_customer_id = ? ORDER BY created_at',
    ).all(session.customer_id).map((row) => ({
      id: row.id, itinerary: JSON.parse(row.itineraryJson), billing: JSON.parse(row.billingJson),
      createdAt: new Date(Number(row.createdAt)).toISOString(),
    }));
    this.audit('customer.privacy_export_generated', session.customer_id, null, { reservationCount: reservations.length });
    return { generatedAt: new Date(this.now()).toISOString(), customer: { email: customer.email, createdAt: new Date(Number(customer.createdAt)).toISOString(), status: customer.status }, reservations };
  }

  ownerPrivacyRequestsProjection(session) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    const rows = this.db.prepare(
      `SELECT id, kind, status, requested_at AS requestedAt, completed_at AS completedAt
       FROM privacy_requests ORDER BY requested_at DESC`,
    ).all();
    return { requests: rows.map((row) => ({
      id: row.id, kind: row.kind, status: row.status,
      requestedAt: new Date(Number(row.requestedAt)).toISOString(),
      completedAt: row.completedAt ? new Date(Number(row.completedAt)).toISOString() : null,
    })) };
  }

  reviewPrivacyRequest(session, requestId, { decision = 'IN_REVIEW' } = {}) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    if (!['IN_REVIEW', 'COMPLETED', 'REJECTED'].includes(decision)) throw new AuthError('INVALID_PRIVACY_DECISION', 400);
    const row = this.db.prepare('SELECT id, kind, customer_id AS customerId, status FROM privacy_requests WHERE id = ?').get(requestId);
    if (!row) throw new AuthError('NOT_FOUND', 404);
    const now = this.now();
    const completedAt = decision === 'COMPLETED' ? now : null;
    this.db.prepare('UPDATE privacy_requests SET status = ?, completed_at = ? WHERE id = ?').run(decision, completedAt, requestId);
    if (decision === 'COMPLETED' && row.kind === 'ERASURE') {
      // Close interactive access while retaining records subject to statutory
      // retention; the final deletion decision remains an operator/legal gate.
      this.db.prepare('UPDATE customers SET status = \'CLOSED\' WHERE id = ?').run(row.customerId);
      this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE customer_id = ? AND revoked_at IS NULL').run(now, row.customerId);
    }
    this.audit('owner.privacy_request_reviewed', session.customer_id, requestId, { decision, kind: row.kind });
    return { id: requestId, kind: row.kind, status: decision, completedAt: completedAt ? new Date(completedAt).toISOString() : null };
  }

  rollbackOwnerWelcomeContent(session, expectedVersion, targetVersion) {
    this.assertOwnerWelcomeAccess(session, { fresh: true });
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw new AuthError('INVALID_VERSION', 400);
    if (!Number.isSafeInteger(targetVersion) || targetVersion < 1) throw new AuthError('INVALID_TARGET_VERSION', 400);
    return transaction(this.db, () => {
      const current = this.db.prepare(
        'SELECT version FROM owner_welcome_versions WHERE content_id = ? ORDER BY version DESC LIMIT 1',
      ).get(WELCOME_CONTENT_ID);
      const currentVersion = Number(current?.version ?? 0);
      if (currentVersion !== expectedVersion) throw new AuthError('VERSION_CONFLICT', 409);
      const target = this.db.prepare(
        `SELECT content_json AS contentJson FROM owner_welcome_versions
         WHERE content_id = ? AND version = ?`,
      ).get(WELCOME_CONTENT_ID, targetVersion);
      if (!target) throw new AuthError('INVALID_TARGET_VERSION', 400);
      const content = canonicalWelcomeContent(JSON.parse(target.contentJson));
      const digest = welcomeContentDigest(content);
      const version = currentVersion + 1;
      const publishedAt = this.now();
      this.db.prepare(
        `INSERT INTO owner_welcome_versions
         (content_id, version, source_version, published_at, actor_customer_id, sha256, content_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(WELCOME_CONTENT_ID, version, targetVersion, publishedAt, session.customer_id, digest, JSON.stringify(content));
      this.audit('owner.welcome_content_rolled_back', session.customer_id, WELCOME_CONTENT_ID, {
        version,
        sourceVersion: targetVersion,
        sha256: digest,
      });
      return this.ownerWelcomeSnapshot();
    });
  }

  verifyOwnerMfa(session, code) {
    const owner = this.db.prepare(
      `SELECT c.totp_secret_enc, c.totp_last_step FROM customers c
       JOIN owner_allowlist o ON o.customer_id = c.id WHERE c.id = ? AND c.role = 'owner'`,
    ).get(session.customer_id);
    if (!owner?.totp_secret_enc) throw new AuthError('MFA_REQUIRED', 403);
    const secret = decryptLocalSecret(this.pepper, owner.totp_secret_enc);
    const step = verifyTotp(secret, code, this.now(), owner.totp_last_step ?? -1);
    if (step === null) {
      this.audit('owner.mfa_failed', session.customer_id, session.id, {});
      throw new AuthError('MFA_INVALID', 403);
    }
    this.db.prepare('UPDATE customers SET totp_last_step = ? WHERE id = ?').run(step, session.customer_id);
    this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(this.now(), session.id);
    const elevated = this.createSession(session.customer_id, 'aal2', this.now(), session.device_label);
    this.audit('owner.mfa_succeeded', session.customer_id, session.id, { replacementSessionId: elevated.id });
    return elevated;
  }

  ownerHighImpactAction(session, action, targetId) {
    const allowlisted = this.db.prepare('SELECT 1 FROM owner_allowlist WHERE customer_id = ?').get(session.customer_id);
    if (!allowlisted || session.role !== 'owner' || session.assurance !== 'aal2'
      || this.now() - Number(session.auth_time) > this.freshAuthMs) {
      this.audit('owner.action_denied', session.customer_id, targetId, { action });
      throw new AuthError('FRESH_AAL2_REQUIRED', 403);
    }
    this.audit('owner.action_completed', session.customer_id, targetId, { action, sessionId: session.id });
    return { ok: true, audit: 'recorded' };
  }

  cleanup() {
    const at = this.now();
    return transaction(this.db, () => {
      const rate = this.db.prepare('DELETE FROM otp_rate_events WHERE created_at < ?').run(at - this.rateWindowMs);
      const otp = this.db.prepare(
        'DELETE FROM otp_challenges WHERE expires_at < ? OR (consumed_at IS NOT NULL AND consumed_at < ?)',
      ).run(at - 24 * 60 * 60_000, at - 24 * 60 * 60_000);
      const sessions = this.db.prepare(
        `DELETE FROM sessions WHERE
         (revoked_at IS NOT NULL AND revoked_at < ?) OR absolute_expires_at < ?`,
      ).run(at - 7 * 24 * 60 * 60_000, at);
      // Keep the police-form audit row and retention metadata, but remove the
      // encrypted personal payload once the statutory retention window ends.
      const policeForms = this.db.prepare(
        `UPDATE police_forms SET payload_enc = NULL, updated_at = ?
         WHERE payload_enc IS NOT NULL AND retention_until <= ?`,
      ).run(at, new Date(at).toISOString().slice(0, 10));
      this.audit('cleanup.completed', null, null, {
        rateEvents: Number(rate.changes),
        otpChallenges: Number(otp.changes),
        sessions: Number(sessions.changes),
        policeFormPayloads: Number(policeForms.changes),
      });
      return { rateEvents: Number(rate.changes), otpChallenges: Number(otp.changes), sessions: Number(sessions.changes), policeFormPayloads: Number(policeForms.changes) };
    });
  }
}
