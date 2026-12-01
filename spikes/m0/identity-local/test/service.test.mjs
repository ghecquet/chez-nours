import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, login } from './helpers.mjs';
import { AuthError, GENERIC_START } from '../src/service.mjs';
import { keyedHash, sha256, totp } from '../src/security.mjs';
import { openDatabase } from '../src/database.mjs';
import { Worker } from 'node:worker_threads';

test('OTP response is generic, normalized, unknown-safe, and code is hashed at rest', () => {
  const f = fixture();
  try {
    assert.deepEqual(f.service.startOtp('  CAMILLE.CHEZ-NOURS@EXAMPLE.COM ', '10.0.0.1'), GENERIC_START);
    assert.deepEqual(f.service.startOtp('unknown@example.com', '10.0.0.1'), GENERIC_START);
    assert.equal(f.sink.all().length, 1);
    const message = f.sink.latestFor('camille.chez-nours@example.com');
    const row = f.db.prepare('SELECT code_hash FROM otp_challenges WHERE id = ?').get(message.challengeId);
    assert.notEqual(row.code_hash, message.code);
    assert.equal(row.code_hash, keyedHash(f.pepper, `otp:${message.challengeId}:${message.code}`));
  } finally { f.close(); }
});

test('OTP is superseded, single-use, expiring, and bounded by attempts', () => {
  const f = fixture({ otpTtlMs: 1000, otpMaxAttempts: 2, ratePerEmail: 20 });
  try {
    const email = 'camille.chez-nours@example.com';
    f.service.startOtp(email, 'ip');
    const first = f.sink.latestFor(email).code;
    f.service.startOtp(email, 'ip');
    const second = f.sink.latestFor(email).code;
    assert.equal(f.service.verifyOtp(email, first, { ipAddress: 'ip' }), null);
    const session = f.service.verifyOtp(email, second, { ipAddress: 'ip' });
    assert.ok(session.token);
    assert.equal(f.service.verifyOtp(email, second, { ipAddress: 'ip' }), null);
    f.clock.value += 1001;
    f.service.startOtp(email, 'ip2');
    const expired = f.sink.latestFor(email).code;
    f.clock.value += 1001;
    assert.equal(f.service.verifyOtp(email, expired, { ipAddress: 'ip2' }), null);
    f.service.startOtp(email, 'ip3');
    const finalChallenge = f.sink.latestFor(email);
    const valid = finalChallenge.code;
    const [wrongOne, wrongTwo] = ['000000', '000001', '000002'].filter((candidate) => candidate !== valid);
    assert.equal(f.service.verifyOtp(email, wrongOne, { ipAddress: 'ip3' }), null);
    assert.equal(f.service.verifyOtp(email, wrongTwo, { ipAddress: 'ip3' }), null);
    assert.equal(f.service.verifyOtp(email, valid, { ipAddress: 'ip3' }), null);
    const capped = f.db.prepare('SELECT attempts, max_attempts FROM otp_challenges WHERE id = ?').get(finalChallenge.challengeId);
    assert.deepEqual({ attempts: Number(capped.attempts), maxAttempts: Number(capped.max_attempts) }, { attempts: 2, maxAttempts: 2 });
  } finally { f.close(); }
});

test('two database callers atomically reach but never exceed the wrong-attempt ceiling', async () => {
  const f = fixture({ otpMaxAttempts: 2 });
  try {
    const email = 'camille.chez-nours@example.com';
    f.service.startOtp(email, 'issuer');
    const challenge = f.sink.latestFor(email);
    const wrongCode = challenge.code === '000000' ? '000001' : '000000';
    const gate = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT * 2);
    const workerSource = `
      const { parentPort, workerData } = require('node:worker_threads');
      (async () => {
        const { openDatabase } = await import(workerData.databaseModule);
        const { LocalAuthService } = await import(workerData.serviceModule);
        const db = openDatabase(workerData.databasePath, workerData.migrationsDirectory);
        const service = new LocalAuthService({
          db,
          pepper: workerData.pepper,
          mailSink: { deliver() {} },
          now: () => workerData.now,
          otpMaxAttempts: 2,
        });
        const state = new Int32Array(workerData.gate);
        Atomics.add(state, 0, 1);
        Atomics.notify(state, 0);
        Atomics.wait(state, 1, 0);
        try {
          const result = service.verifyOtp(workerData.email, workerData.code, { ipAddress: 'worker' });
          parentPort.postMessage({ ok: true, authenticated: Boolean(result) });
        } catch (error) {
          parentPort.postMessage({ ok: false, error: error.code ?? error.message });
        } finally {
          db.close();
        }
      })();
    `;
    const common = {
      eval: true,
      workerData: {
        databaseModule: new URL('../src/database.mjs', import.meta.url).href,
        serviceModule: new URL('../src/service.mjs', import.meta.url).href,
        databasePath: f.databasePath,
        migrationsDirectory: `${f.root}/migrations`,
        pepper: f.pepper,
        now: f.clock.value,
        email,
        code: wrongCode,
        gate,
      },
    };
    const workers = [new Worker(workerSource, common), new Worker(workerSource, common)];
    const results = workers.map((worker) => new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', reject);
    }));
    while (Atomics.load(new Int32Array(gate), 0) < 2) await new Promise((resolve) => setTimeout(resolve, 5));
    Atomics.store(new Int32Array(gate), 1, 1);
    Atomics.notify(new Int32Array(gate), 1, 2);
    assert.deepEqual(await Promise.all(results), [
      { ok: true, authenticated: false },
      { ok: true, authenticated: false },
    ]);
    assert.equal(f.service.verifyOtp(email, wrongCode, { ipAddress: 'third' }), null);
    const row = f.db.prepare('SELECT attempts, max_attempts, consumed_at FROM otp_challenges WHERE id = ?').get(challenge.challengeId);
    assert.deepEqual(
      { attempts: Number(row.attempts), maxAttempts: Number(row.max_attempts), consumed: row.consumed_at !== null },
      { attempts: 2, maxAttempts: 2, consumed: false },
    );
  } finally { f.close(); }
});

test('concurrent database connections sequence immutable stay specimens without duplicates', async () => {
  const f = fixture();
  try {
    const customerId = f.db.prepare('SELECT primary_customer_id FROM reservations WHERE id = ?')
      .get('reservation-cn-m0-001').primary_customer_id;
    const workerSource = `
      const { parentPort, workerData } = await import('node:worker_threads');
      const { openDatabase } = await import(workerData.databaseModule);
      const { LocalAuthService } = await import(workerData.serviceModule);
      const db = openDatabase(workerData.databasePath, workerData.migrationsDirectory);
      const barrier = new Int32Array(workerData.barrier);
      Atomics.add(barrier, 0, 1);
      Atomics.notify(barrier, 0);
      while (Atomics.load(barrier, 0) < workerData.participants) {
        Atomics.wait(barrier, 0, Atomics.load(barrier, 0), 5000);
      }
      try {
        const service = new LocalAuthService({ db, pepper: workerData.pepper, mailSink: { deliver() {} }, now: () => workerData.now });
        parentPort.postMessage(service.createStayConfirmationSpecimen({ customer_id: workerData.customerId }, 'reservation-cn-m0-001', workerData.locale));
      } finally { db.close(); }
    `;
    async function simultaneousSpecimens(locales) {
      const barrier = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
      const workers = locales.map((locale) => new Worker(workerSource, {
        eval: true,
        workerData: {
          databaseModule: new URL('../src/database.mjs', import.meta.url).href,
          serviceModule: new URL('../src/service.mjs', import.meta.url).href,
          databasePath: f.databasePath,
          migrationsDirectory: `${f.root}/migrations`,
          pepper: f.pepper,
          now: f.clock.value,
          customerId,
          locale,
          barrier,
          participants: locales.length,
        },
      }));
      return Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.once('exit', (code) => { if (code !== 0) reject(new Error(`specimen worker exited ${code}`)); });
      })));
    }

    const sameLocale = await simultaneousSpecimens(['fr', 'fr', 'fr']);
    assert.equal(new Set(sameLocale.map((doc) => doc.documentId)).size, 1);
    assert.deepEqual(sameLocale.map((doc) => doc.sequence), [1, 1, 1]);
    const distinctLocales = await simultaneousSpecimens(['en', 'es']);
    assert.deepEqual(distinctLocales.map((doc) => doc.sequence).sort(), [2, 3]);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM stay_confirmation_specimens WHERE reservation_id = ?').get('reservation-cn-m0-001').n, 3);
    assert.equal(f.db.prepare('SELECT COUNT(DISTINCT sequence) AS n FROM stay_confirmation_specimens WHERE reservation_id = ?').get('reservation-cn-m0-001').n, 3);
  } finally { f.close(); }
});

test('per-email and per-IP request throttles fail closed with generic response', () => {
  const f = fixture({ ratePerEmail: 1, ratePerIp: 10 });
  try {
    const email = 'camille.chez-nours@example.com';
    assert.deepEqual(f.service.startOtp(email, 'one'), GENERIC_START);
    assert.deepEqual(f.service.startOtp(email, 'two'), GENERIC_START);
    assert.equal(f.sink.all().length, 1);
  } finally { f.close(); }
  const byIp = fixture({ ratePerEmail: 10, ratePerIp: 2 });
  try {
    byIp.service.startOtp('camille.chez-nours@example.com', 'shared');
    byIp.service.startOtp('other.chez-nours@example.com', 'shared');
    byIp.service.startOtp('owner.chez-nours@example.com', 'shared');
    assert.equal(byIp.sink.all().length, 2);
    assert.equal(byIp.db.prepare("SELECT count(*) AS count FROM audit_events WHERE event_type = 'otp.rate_limited'").get().count, 1);
  } finally { byIp.close(); }
});

test('opaque sessions persist only hashes, rotate, revoke, and honor idle/absolute expiry', () => {
  const f = fixture({ idleSessionMs: 100, absoluteSessionMs: 300 });
  try {
    const first = login(f);
    const row = f.db.prepare('SELECT token_hash, csrf_hash FROM sessions WHERE id = ?').get(first.id);
    assert.equal(row.token_hash, sha256(first.token));
    assert.equal(row.csrf_hash, sha256(first.csrfToken));
    assert.notEqual(row.token_hash, first.token);
    const authenticated = f.service.authenticate(first.token, { touch: false });
    const rotated = f.service.rotateSession(authenticated);
    assert.throws(() => f.service.authenticate(first.token), AuthError);
    assert.equal(f.service.authenticate(rotated.token).id, rotated.id);
    f.clock.value += 101;
    assert.throws(() => f.service.authenticate(rotated.token), AuthError);
    const next = f.service.createSession(f.ids['camille.chez-nours@example.com'], 'aal1', f.clock.value, 'Second');
    f.clock.value += 301;
    assert.throws(() => f.service.authenticate(next.token), AuthError);
  } finally { f.close(); }
});

test('session survives database reopen and can be revoked by its customer only', () => {
  const f = fixture();
  const session = login(f);
  f.db.close();
  const reopened = openDatabase(f.databasePath, `${f.root}/migrations`);
  f.db = reopened;
  f.service.db = reopened;
  try {
    const row = f.service.authenticate(session.token);
    const other = f.service.createSession(f.ids['other.chez-nours@example.com'], 'aal1', f.clock.value, 'Other');
    assert.throws(() => f.service.revokeSession(row, other.id), (error) => error.code === 'NOT_FOUND');
    f.service.revokeSession(row, session.id);
    assert.throws(() => f.service.authenticate(session.token), AuthError);
  } finally { f.close(); }
});

test('reservation authorization conceals cross-customer records', () => {
  const f = fixture();
  try {
    const session = f.service.authenticate(login(f).token);
    assert.equal(f.service.reservationProjection(session, 'reservation-cn-m0-001').id, 'reservation-cn-m0-001');
    const history = f.service.reservationHistory(session);
    assert.deepEqual(history.map((reservation) => reservation.id), ['reservation-cn-m0-001']);
    assert.equal(Object.hasOwn(history[0], 'primaryCustomerId'), false);
    assert.throws(() => f.service.reservationProjection(session, 'reservation-cn-m0-other'), (error) => error.status === 404);
    assert.throws(() => f.service.reservationProjection(session, 'missing'), (error) => error.status === 404);
  } finally { f.close(); }
});

test('financial documents distinguish confirmation from unconfigured receipt and invoice states', () => {
  const f = fixture();
  try {
    const customer = f.service.authenticate(login(f).token);
    const result = f.service.reservationFinancialDocuments(customer, 'reservation-cn-m0-001');
    assert.equal(result.documents.find((document) => document.type === 'BOOKING_CONFIRMATION').status, 'AVAILABLE');
    assert.equal(result.documents.find((document) => document.type === 'PAYMENT_RECEIPT').status, 'NOT_CONFIGURED');
    assert.equal(result.documents.find((document) => document.type === 'INVOICE').status, 'DISABLED');
    assert.throws(() => f.service.reservationFinancialDocuments(customer, 'reservation-cn-m0-other'), (error) => error.status === 404);
  } finally { f.close(); }
});

test('customer welcome projection is locale-specific, reservation-scoped, and excludes sensitive fields', () => {
  const f = fixture();
  try {
    f.clock.value = Date.parse('2028-11-10T12:00:00Z');
    const session = f.service.authenticate(login(f).token);
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const elevated = f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code);
    const owner = f.service.authenticate(elevated.token);
    const initial = f.service.ownerWelcomeContentProjection(owner);
    const syntheticSecret = 'SYNTHETIC-ACCESS-4821';
    const content = structuredClone(initial.versions.at(-1).content);
    for (const locale of ['fr', 'en', 'es']) content[locale].body = `Test access value ${syntheticSecret}`;
    f.service.publishOwnerWelcomeContent(owner, initial.currentVersion, content);
    const locked = f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'fr');
    assert.equal(locked.releaseStatus, 'LOCKED');
    assert.equal(locked.releaseAt, '2028-11-11T11:00:00.000Z');
    assert.equal(Object.hasOwn(locked, 'content'), false);
    assert.equal(Object.hasOwn(locked, 'version'), false);
    assert.equal(JSON.stringify(locked).includes(syntheticSecret), false);
    f.clock.value = Date.parse('2028-11-11T11:00:00.000Z');
    const released = f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'fr');
    assert.equal(released.environment, 'SYNTHETIC_REVIEW_FIXTURE');
    assert.equal(released.reservationId, 'reservation-cn-m0-001');
    assert.equal(released.locale, 'fr');
    assert.equal(released.releaseStatus, 'RELEASED');
    assert.equal(released.version, 2);
    assert.equal(released.protectedContentIncluded, true);
    assert.equal(released.content.title, content.fr.title);
    assert.match(released.content.body, new RegExp(syntheticSecret));
    assert.equal(f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'en', { forceRelease: true }).locale, 'en');
    assert.equal(f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'es', { forceRelease: true }).locale, 'es');
    f.clock.value = Date.parse('2028-11-15T11:00:00.000Z');
    const expired = f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'fr');
    assert.equal(expired.releaseStatus, 'EXPIRED');
    assert.equal(Object.hasOwn(expired, 'content'), false);
    assert.equal(Object.hasOwn(expired, 'version'), false);
    assert.throws(() => f.service.customerWelcomeProjection(session, 'reservation-cn-m0-other', 'fr'), (error) => error.status === 404);
    assert.throws(() => f.service.customerWelcomeProjection(session, 'missing', 'fr'), (error) => error.status === 404);
    assert.throws(() => f.service.customerWelcomeProjection(session, 'reservation-cn-m0-001', 'de'), (error) => error.code === 'INVALID_LOCALE');
  } finally { f.close(); }
});

test('foreign traveller police forms block access until owner validation', () => {
  const f = fixture();
  try {
    f.clock.value = Date.parse('2028-12-01T12:00:00Z');
    const customer = f.service.authenticate(login(f).token);
    const customerId = f.db.prepare('SELECT id FROM customers WHERE normalized_email = ?').get('camille.chez-nours@example.com').id;
    f.db.prepare('INSERT INTO reservations(id, primary_customer_id, itinerary_json, billing_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
      'reservation-foreign-m3', customerId,
      JSON.stringify({ checkIn: '2028-12-10', checkOut: '2028-12-13', bookerNationality: 'ES', travellerCount: 2 }),
      JSON.stringify({ currency: 'EUR', totalMinor: 100 }), f.clock.value,
    );
    const blocked = f.service.customerPoliceFormsProjection(customer, 'reservation-foreign-m3');
    assert.equal(blocked.accessStatus, 'BLOCKED_POLICE_FORM');
    f.service.submitPoliceForm(customer, 'reservation-foreign-m3', 1, { fullName: 'Ana Example', birthDate: '1990-01-01' });
    f.service.submitPoliceForm(customer, 'reservation-foreign-m3', 2, { fullName: 'Luis Example', birthDate: '1991-02-02' });
    assert.equal(f.service.customerPoliceFormsProjection(customer, 'reservation-foreign-m3').accessStatus, 'BLOCKED_POLICE_FORM');
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    f.service.validatePoliceForm(owner, 'reservation-foreign-m3', 1);
    f.service.validatePoliceForm(owner, 'reservation-foreign-m3', 2);
    assert.equal(f.service.customerPoliceFormsProjection(customer, 'reservation-foreign-m3').accessStatus, 'LOCKED');
    assert.ok(f.db.prepare('SELECT payload_enc FROM police_forms WHERE reservation_id = ?').get('reservation-foreign-m3').payload_enc);
    f.clock.value = Date.parse('2029-06-11T12:00:00Z');
    f.service.cleanup();
    assert.equal(f.db.prepare('SELECT payload_enc FROM police_forms WHERE reservation_id = ?').get('reservation-foreign-m3').payload_enc, null);
  } finally { f.close(); }
});

test('owner can update the stay access policy with bounded values and audit evidence', () => {
  const f = fixture();
  try {
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    assert.deepEqual(f.service.ownerStayPolicyProjection(owner), {
      environment: 'SYNTHETIC_REVIEW_FIXTURE', releaseLeadHours: 48, policeFormRetentionMonths: 6,
    });
    const updated = f.service.updateStayPolicyConfig(owner, { releaseLeadHours: 72, policeFormRetentionMonths: 12 });
    assert.equal(updated.releaseLeadHours, 72);
    assert.equal(f.service.stayPolicyConfig().policeFormRetentionMonths, 12);
    assert.throws(() => f.service.updateStayPolicyConfig(owner, { releaseLeadHours: 721, policeFormRetentionMonths: 12 }), (error) => error.code === 'INVALID_STAY_POLICY');
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE event_type = 'owner.stay_policy_updated'").get().n, 1);
  } finally { f.close(); }
});

test('privacy controls support immediate unsubscribe, traceable requests, export, and versioned site copy', () => {
  const f = fixture();
  try {
    f.clock.value = Date.parse('2028-12-01T12:00:00Z');
    const customer = f.service.authenticate(login(f).token);
    const unsub = f.service.requestPrivacyAction(customer, 'UNSUBSCRIBE');
    assert.equal(unsub.status, 'COMPLETED');
    assert.equal(f.service.privacyProjection(customer).marketingOptIn, false);
    const erasure = f.service.requestPrivacyAction(customer, 'ERASURE');
    assert.equal(erasure.status, 'REQUESTED');
    assert.equal(f.service.requestPrivacyAction(customer, 'EXPORT').status, 'REQUESTED');
    const exportData = f.service.customerDataExport(customer);
    assert.equal(exportData.customer.email, 'camille.chez-nours@example.com');
    assert.equal(Object.hasOwn(exportData, 'policeForms'), false);
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    assert.equal(f.service.ownerPrivacyRequestsProjection(owner).requests.some((request) => request.id === erasure.id), true);
    assert.equal(f.service.reviewPrivacyRequest(owner, erasure.id, { decision: 'COMPLETED' }).status, 'COMPLETED');
    assert.equal(f.db.prepare('SELECT status FROM customers WHERE id = ?').get(customer.customer_id).status, 'CLOSED');
    assert.equal(f.service.ownerSiteCopyProjection(owner, 'home.hero').currentVersion, 0);
    const published = f.service.publishOwnerSiteCopy(owner, 'home.hero', 0, {
      fr: { text: 'Bienvenue à Cauterets' }, en: { text: 'Welcome to Cauterets' }, es: { text: 'Bienvenido a Cauterets' },
    });
    assert.equal(published.currentVersion, 1);
    assert.equal(published.versions[0].content.fr.text, 'Bienvenue à Cauterets');
  } finally { f.close(); }
});

test('owner alerts persist, notify once, and support acknowledgement/resolution', () => {
  const f = fixture();
  try {
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    const id = f.service.recordOwnerAlert({ severity: 'HIGH', code: 'TEST_M3_ALERT', message: 'Review this synthetic alert.', context: { source: 'test' } });
    f.service.recordOwnerAlert({ severity: 'HIGH', code: 'TEST_M3_ALERT', message: 'Duplicate should not notify.', context: { source: 'test' } });
    assert.equal(f.sink.all().filter((message) => message.kind === 'owner-alert').length, 1);
    assert.equal(f.service.ownerAlertsProjection(owner).alerts.find((alert) => alert.id === id).status, 'OPEN');
    assert.equal(f.service.acknowledgeOwnerAlert(owner, id).status, 'ACKNOWLEDGED');
    assert.equal(f.service.acknowledgeOwnerAlert(owner, id, { resolve: true }).status, 'RESOLVED');
    assert.equal(f.service.ownerAlertsProjection(owner).alerts.find((alert) => alert.id === id).status, 'RESOLVED');
  } finally { f.close(); }
});

test('M4 stay requests and traveler invites remain scoped and redacted', () => {
  const f = fixture();
  try {
    f.clock.value = Date.parse('2028-11-10T12:00:00Z');
    const customer = f.service.authenticate(login(f).token);
    const request = f.service.createStayRequest(customer, 'reservation-cn-m0-001', { kind: 'CANCELLATION', message: 'Please cancel this stay.' });
    assert.equal(request.status, 'REQUESTED');
    assert.equal(f.service.customerStayRequestsProjection(customer, 'reservation-cn-m0-001').requests[0].kind, 'CANCELLATION');
    const invite = f.service.createTravelerInvite(customer, 'reservation-cn-m0-001', { email: 'traveller@example.com' });
    assert.equal(f.service.customerTravelerInvitesProjection(customer, 'reservation-cn-m0-001').invites[0].inviteeEmail, 'traveller@example.com');
    const shared = f.service.redeemTravelerInvite(invite.token);
    assert.equal(shared.reservationId, 'reservation-cn-m0-001');
    assert.equal(shared.permissions.billing, false);
    assert.equal(Object.hasOwn(shared, 'billing'), false);
    assert.equal(f.service.revokeTravelerInvite(customer, invite.id).status, 'REVOKED');
    assert.throws(() => f.service.redeemTravelerInvite(invite.token), (error) => error.code === 'INVALID_INVITE');
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    assert.equal(f.service.ownerStayRequestsProjection(owner).requests.length, 1);
    assert.equal(f.service.reviewStayRequest(owner, request.id, { status: 'IN_REVIEW', ownerNote: 'Reviewing availability.' }).status, 'IN_REVIEW');
  } finally { f.close(); }
});

test('owner operations exposes a redacted daily brief and source-labeled reservations', () => {
  const f = fixture();
  try {
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    const projection = f.service.ownerOperationsProjection(owner);
    assert.equal(projection.dailyBrief.source, 'SYNTHETIC_REVIEW_FIXTURE');
    assert.equal(projection.dailyBrief.openAlerts >= 1, true);
    assert.equal(projection.reservations[0].source, 'DIRECT');
    assert.equal(projection.reservations[0].readiness, 'READY_FOR_REVIEW');
    assert.equal(Object.hasOwn(projection.reservations[0], 'email'), false);
    assert.equal(Object.hasOwn(projection.reservations[0], 'nationality'), false);
  } finally { f.close(); }
});

test('owner allowlist, replay-resistant TOTP AAL2, and fresh authentication gate high-impact actions', () => {
  const f = fixture({ freshAuthMs: 300_000 });
  try {
    const customer = f.service.authenticate(login(f).token);
    assert.throws(() => f.service.ownerHighImpactAction(customer, 'refund', 'x'), (error) => error.code === 'FRESH_AAL2_REQUIRED');
    const ownerLogin = login(f, 'owner.chez-nours@example.com');
    const owner = f.service.authenticate(ownerLogin.token);
    const code = totp(f.ownerSecret, f.clock.value).code;
    const elevated = f.service.verifyOwnerMfa(owner, code);
    assert.throws(() => f.service.verifyOwnerMfa(f.service.authenticate(elevated.token), code), (error) => error.code === 'MFA_INVALID');
    const aal2 = f.service.authenticate(elevated.token);
    assert.deepEqual(f.service.ownerHighImpactAction(aal2, 'refund', 'booking-1'), { ok: true, audit: 'recorded' });
    f.clock.value += 300_001;
    assert.throws(() => f.service.ownerHighImpactAction(f.service.authenticate(elevated.token), 'refund', 'booking-1'), (error) => error.code === 'FRESH_AAL2_REQUIRED');
  } finally { f.close(); }
});

test('owner reservation context is searchable and redacted', () => {
  const f = fixture();
  try {
    const ownerAal1 = f.service.authenticate(login(f, 'owner.chez-nours@example.com').token);
    const owner = f.service.authenticate(f.service.verifyOwnerMfa(ownerAal1, totp(f.ownerSecret, f.clock.value).code).token);
    const list = f.service.ownerReservationsProjection(owner, 'reservation-cn-m0-001');
    assert.equal(list.reservations.length, 1);
    assert.equal(list.reservations[0].id, 'reservation-cn-m0-001');
    assert.equal(Object.hasOwn(list.reservations[0], 'email'), false);
    assert.equal(Object.hasOwn(list.reservations[0], 'name'), false);
    assert.equal(f.service.ownerReservationDetailProjection(owner, 'reservation-cn-m0-001').requests.length, 0);
    assert.throws(() => f.service.ownerReservationDetailProjection(owner, 'missing'), (error) => error.status === 404);
  } finally { f.close(); }
});

test('audit rows are immutable and contain no raw authentication credentials', () => {
  const f = fixture();
  try {
    const session = login(f);
    const serialized = JSON.stringify(f.db.prepare('SELECT * FROM audit_events').all());
    assert.equal(serialized.includes('camille.chez-nours@example.com'), false);
    assert.equal(serialized.includes(session.token), false);
    assert.throws(() => f.db.exec("UPDATE audit_events SET event_type='changed'"), /immutable/);
    assert.throws(() => f.db.exec('DELETE FROM audit_events'), /immutable/);
    assert.throws(() => f.db.prepare('UPDATE customers SET id = ? WHERE id = ?').run('replacement', f.ids['camille.chez-nours@example.com']), /immutable/);
  } finally { f.close(); }
});

test('cleanup expires local evidence rows and records counts', () => {
  const f = fixture({ rateWindowMs: 10, otpTtlMs: 10 });
  try {
    login(f);
    f.clock.value += 8 * 24 * 60 * 60_000;
    const result = f.service.cleanup();
    assert.ok(result.rateEvents >= 1);
    assert.ok(result.otpChallenges >= 1);
    assert.ok(result.sessions >= 1);
  } finally { f.close(); }
});
