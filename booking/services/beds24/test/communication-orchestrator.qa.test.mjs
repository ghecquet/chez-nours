import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEDS24_INFO_CODES,
  BEDS24_TEMPLATE_IDS,
  COMMUNICATION_EVENTS,
  COMMUNICATION_PLAN,
  assessAccessRelease,
  buildBeds24InfoCodePlan,
  buildCommunicationDecision,
  mapBeds24WebhookToCommunicationEvent,
} from '../src/communication-orchestrator.mjs';

const beforeGate = {
  status: 'confirmed',
  checkIn: '2027-12-20',
  invoiceBalance: 120,
  policeRequired: true,
  bookingInfoCodes: [BEDS24_INFO_CODES.POLICE_REQUIRED],
};

test('communication plan covers the premium lifecycle and gates access messaging', () => {
  const events = new Set(COMMUNICATION_PLAN.map((entry) => entry.event));
  for (const event of [
    COMMUNICATION_EVENTS.BOOKING_CREATED,
    COMMUNICATION_EVENTS.PAYMENT_RECEIVED,
    COMMUNICATION_EVENTS.PRE_ARRIVAL_14,
    COMMUNICATION_EVENTS.PRE_ARRIVAL_7,
    COMMUNICATION_EVENTS.PRE_ARRIVAL_2,
    COMMUNICATION_EVENTS.ARRIVAL_DAY,
    COMMUNICATION_EVENTS.PRE_DEPARTURE_1,
    COMMUNICATION_EVENTS.INVOICE_READY,
    COMMUNICATION_EVENTS.POST_STAY_THANKS,
    COMMUNICATION_EVENTS.REVIEW_REQUEST,
    COMMUNICATION_EVENTS.BOOKING_CANCELLED,
  ]) assert.ok(events.has(event), `missing lifecycle event ${event}`);

  const gated = COMMUNICATION_PLAN.find((entry) => entry.event === COMMUNICATION_EVENTS.PRE_ARRIVAL_2);
  assert.equal(gated.templateId, BEDS24_TEMPLATE_IDS.ARRIVAL_GUIDE);
  assert.equal(gated.trigger, 'checkin:-2d:gated');
  const blockedGuide = buildCommunicationDecision(beforeGate, { now: new Date('2027-12-18T12:00:00Z') }).plan.find(
    (entry) => entry.event === COMMUNICATION_EVENTS.PRE_ARRIVAL_2,
  );
  assert.equal(blockedGuide.enabled, false);
  assert.ok(blockedGuide.blockedReasons.includes('PAYMENT_INCOMPLETE'));
});

test('access remains blocked for unpaid stays and foreign stays without police validation', () => {
  const unpaid = assessAccessRelease(beforeGate, { now: new Date('2027-12-18T12:00:00Z') });
  assert.equal(unpaid.released, false);
  assert.deepEqual(unpaid.reasons.sort(), ['PAYMENT_INCOMPLETE', 'POLICE_FORM_INCOMPLETE']);

  const paidButUnvalidated = { ...beforeGate, invoiceBalance: 0, bookingInfoCodes: [BEDS24_INFO_CODES.PAYMENT_COMPLETE] };
  const stillBlocked = assessAccessRelease(paidButUnvalidated, { now: new Date('2027-12-18T12:00:00Z') });
  assert.equal(stillBlocked.released, false);
  assert.ok(stillBlocked.reasons.includes('POLICE_FORM_INCOMPLETE'));
});

test('access releases only after payment and police gates, then cancellation revokes it', () => {
  const ready = {
    ...beforeGate,
    invoiceBalance: 0,
    bookingInfoCodes: [BEDS24_INFO_CODES.PAYMENT_COMPLETE, BEDS24_INFO_CODES.POLICE_REQUIRED, BEDS24_INFO_CODES.POLICE_OK],
  };
  const released = assessAccessRelease(ready, { now: new Date('2027-12-18T12:00:00Z') });
  assert.equal(released.released, true);
  assert.deepEqual(released.reasons, []);
  const plan = buildBeds24InfoCodePlan(ready, { now: new Date('2027-12-18T12:00:00Z') });
  assert.ok(plan.add.includes(BEDS24_INFO_CODES.ACCESS_RELEASED));
  assert.ok(plan.remove.includes(BEDS24_INFO_CODES.ACCESS_REVOKED));

  const cancelled = { ...ready, status: 'cancelled' };
  const revoked = buildBeds24InfoCodePlan(cancelled, { now: new Date('2027-12-18T12:00:00Z') });
  assert.equal(revoked.access.released, false);
  assert.equal(revoked.access.revoked, true);
  assert.ok(revoked.add.includes(BEDS24_INFO_CODES.ACCESS_REVOKED));
  assert.ok(revoked.remove.includes(BEDS24_INFO_CODES.ACCESS_RELEASED));
});

test('Beds24 webhook status mapping is explicit and unknown input fails closed', () => {
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'new' }), COMMUNICATION_EVENTS.BOOKING_CREATED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'modify' }), COMMUNICATION_EVENTS.BOOKING_MODIFIED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'cancel' }), COMMUNICATION_EVENTS.BOOKING_CANCELLED);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'message' }), COMMUNICATION_EVENTS.GUEST_MESSAGE);
  assert.equal(mapBeds24WebhookToCommunicationEvent({ status: 'unexpected' }), COMMUNICATION_EVENTS.DELIVERY_EXCEPTION);
});

test('communication contract contains no guest-facing copy or access secret', async () => {
  const source = await import('node:fs/promises').then((fs) => fs.readFile(new URL('../src/communication-orchestrator.mjs', import.meta.url), 'utf8'));
  assert.doesNotMatch(source, /door|wifi|password|code d'accès|access code/i);
  assert.doesNotMatch(source, /Chez Nours is confirmed|Votre séjour/);
});

test('Beds24 template blueprint keeps FR/EN/ES subject parity', async () => {
  const fs = await import('node:fs/promises');
  const markdown = await fs.readFile(new URL('../../../../docs/archive/releases/m9-guest-communications/plan.md', import.meta.url), 'utf8');
  const start = markdown.indexOf('| Template key | French subject | English subject | Spanish subject |');
  assert.notEqual(start, -1, 'template catalogue is missing');
  const end = markdown.indexOf('\n\n## Beds24 content structure', start);
  const rows = markdown.slice(start, end === -1 ? undefined : end).split('\n')
    .filter((line) => line.startsWith('| `CN_'));
  assert.ok(rows.length >= 10, 'premium template catalogue is incomplete');
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
    assert.equal(cells.length, 5, `template row has missing locale: ${row}`);
    for (const locale of cells.slice(1, 4)) assert.ok(locale.length > 0, `empty locale in ${row}`);
  }
});

test('persisted communication manifest matches the executable contract', async () => {
  const fs = await import('node:fs/promises');
  const manifest = JSON.parse(await fs.readFile(new URL('../config/communication-contract.json', import.meta.url), 'utf8'));
  assert.equal(manifest.contractVersion, '2026-11-12');
  assert.equal(manifest.sourceOfTruth, 'BEDS24');
  assert.deepEqual(manifest.locales, ['fr', 'en', 'es']);
  assert.deepEqual(manifest.templates, BEDS24_TEMPLATE_IDS);
  assert.deepEqual(manifest.infoCodes, BEDS24_INFO_CODES);
  assert.deepEqual(manifest.plan, COMMUNICATION_PLAN);
  assert.deepEqual(manifest.accessRelease.requires, ['PAYMENT_COMPLETE', 'POLICE_OK_WHEN_REQUIRED', 'CHECKIN_DATE', 'LEAD_TIME_WINDOW']);
  assert.deepEqual(manifest.accessRelease.revokesOn, ['BOOKING_CANCELLED']);
});
