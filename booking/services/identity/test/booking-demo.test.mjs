import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixture } from './helpers.mjs';
import { BookingDemoError, BookingDemoService } from '../src/booking-demo-service.mjs';
import { backupSQLiteDatabase, openDatabase, restoreSQLiteDatabase, verifySQLiteDatabase } from '../src/database.mjs';

function bookingFixture(maxGuests = 6) {
  const f = fixture();
  const service = new BookingDemoService({ db: f.db, now: () => f.clock.value, maxGuests });
  return { ...f, booking: service };
}
function quote(f, flowId, checkIn = '2028-02-18', checkOut = '2028-02-20') {
  return f.booking.createQuote(flowId, { checkIn, checkOut, guestCount: 4 });
}
function errorCode(fn, code) {
  assert.throws(fn, (error) => error instanceof BookingDemoError && error.code === code);
}

test('issues server-side anonymous flow IDs and rejects unknown or expired flows', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    assert.match(flow.flowId, /^[0-9a-f-]{36}$/i);
    assert.equal(flow.environment, 'SYNTHETIC_REVIEW_FIXTURE');
    errorCode(() => f.booking.createQuote('client-invented', { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 2 }), 'DEMO_FLOW_NOT_FOUND');
    f.clock.value += 24 * 60 * 60 * 1000;
    errorCode(() => f.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 2 }), 'DEMO_FLOW_EXPIRED');
  } finally { f.close(); }
});

test('enforces the configured guest capacity at the maximum and rejects larger parties', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    assert.equal(f.booking.maxGuests, 6);
    assert.equal(f.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 6 }).guestCount, 6);
    errorCode(() => f.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 7 }), 'GUEST_COUNT_EXCEEDS_CAPACITY');
  } finally { f.close(); }

  const configured = bookingFixture(4);
  try {
    const flow = configured.booking.createFlow();
    assert.equal(configured.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 4 }).guestCount, 4);
    errorCode(() => configured.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 5 }), 'GUEST_COUNT_EXCEEDS_CAPACITY');
  } finally { configured.close(); }

  const stale = bookingFixture(6);
  try {
    const flow = stale.booking.createFlow();
    const quote = stale.booking.createQuote(flow.flowId, { checkIn: '2028-02-18', checkOut: '2028-02-20', guestCount: 6 });
    const lowerCapacity = new BookingDemoService({ db: stale.db, now: () => stale.clock.value, maxGuests: 4 });
    errorCode(() => lowerCapacity.createHold(flow.flowId, quote.quoteId, 'capacity-change-key'), 'GUEST_COUNT_EXCEEDS_CAPACITY');
  } finally { stale.close(); }
});

test('persists immutable quote snapshots and scoped idempotent holds', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    assert.equal(q.totalMinor, 74000);
    assert.equal(q.terms.sha256.length, 64);
    assert.equal(q.houseRules.sha256.length, 64);
    assert.equal(q.bookingCreated, false);
    assert.equal(q.paymentCreated, false);
    assert.throws(() => f.db.prepare('UPDATE booking_demo_quotes SET total_minor = 1 WHERE quote_id = ?').run(q.quoteId));
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'same-key-0001');
    f.clock.value += 5_000;
    const replay = f.booking.createHold(flow.flowId, q.quoteId, 'same-key-0001');
    assert.equal(replay.holdId, hold.holdId);
    assert.equal(replay.expiresAt, hold.expiresAt);
    const another = quote(f, flow.flowId, '2028-02-17', '2028-02-18');
    errorCode(() => f.booking.createHold(flow.flowId, another.quoteId, 'same-key-0001'), 'IDEMPOTENCY_CONFLICT');
    const secondFlow = f.booking.createFlow();
    const anotherScope = quote(f, secondFlow.flowId);
    const differentDates = quote(f, secondFlow.flowId, '2028-02-21', '2028-02-22');
    assert.equal(f.booking.createHold(secondFlow.flowId, differentDates.quoteId, 'same-key-0001').status, 'ACTIVE');
    errorCode(() => f.booking.getHold(secondFlow.flowId, hold.holdId), 'DEMO_HOLD_NOT_FOUND');
    assert.deepEqual(Object.keys(hold).filter((key) => /email|name|phone|national/i.test(key)), []);
    assert.equal(hold.environment, 'SYNTHETIC_REVIEW_FIXTURE');
    assert.equal(hold.bookingCreated, false);
    assert.equal(hold.paymentCreated, false);
  } finally { f.close(); }
});

test('allocates all nights atomically and rolls back partial collisions', () => {
  const f = bookingFixture();
  try {
    const firstFlow = f.booking.createFlow();
    const firstQuote = quote(f, firstFlow.flowId, '2028-02-18', '2028-02-20');
    assert.equal(f.booking.createHold(firstFlow.flowId, firstQuote.quoteId, 'first-key-0001').status, 'ACTIVE');
    const secondFlow = f.booking.createFlow();
    const secondQuote = quote(f, secondFlow.flowId, '2028-02-17', '2028-02-19');
    errorCode(() => f.booking.createHold(secondFlow.flowId, secondQuote.quoteId, 'second-key-0001'), 'DEMO_STAY_UNAVAILABLE');
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims').get().n, 2);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM booking_demo_night_claims WHERE night_date = '2028-02-17'").get().n, 0);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_holds').get().n, 1);
  } finally { f.close(); }
});

test('confirmed synthetic reservations block overlapping holds and appear in availability', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId, '2028-11-13', '2028-11-15');
    errorCode(() => f.booking.createHold(flow.flowId, q.quoteId, 'confirmed-conflict-01'), 'DEMO_STAY_UNAVAILABLE');
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_holds').get().n, 0);
    assert.deepEqual(f.booking.unavailableNights('2028-11-12', '2028-11-16'), {
      '2028-11-13': 'SYNTHETIC_CONFIRMED_RESERVATION',
      '2028-11-14': 'SYNTHETIC_CONFIRMED_RESERVATION',
    });
  } finally { f.close(); }
});

test('expires exactly at thirty minutes, frees nights, and replay remains expired', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'expiry-key-0001');
    assert.equal(Date.parse(hold.expiresAt) - Date.parse(hold.createdAt), 30 * 60 * 1000);
    f.clock.value = Date.parse(hold.expiresAt);
    const expired = f.booking.getHold(flow.flowId, hold.holdId);
    assert.equal(expired.status, 'EXPIRED');
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims').get().n, 0);
    const replay = f.booking.createHold(flow.flowId, q.quoteId, 'expiry-key-0001');
    assert.equal(replay.status, 'EXPIRED');
    assert.equal(replay.expiresAt, hold.expiresAt);
    const newFlow = f.booking.createFlow();
    const newQuote = quote(f, newFlow.flowId);
    assert.equal(f.booking.createHold(newFlow.flowId, newQuote.quoteId, 'fresh-key-0001').status, 'ACTIVE');
  } finally { f.close(); }
});

test('simulated events append once, are replayable, and never create reservations or payment records', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'event-key-0001');
    const result = f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'provider-event-1', outcome: 'SUCCEEDED' });
    assert.equal(result.status, 'SIMULATED_SUCCEEDED');
    assert.equal(result.paymentCreated, false);
    assert.equal(result.bookingCreated, false);
    const replay = f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'provider-event-1', outcome: 'SUCCEEDED' });
    assert.equal(replay.duplicateEvent, true);
    assert.equal(replay.status, result.status);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n, 2);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_payment_events').get().n, 1);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM local_demo_work_items').get().n, 1);
    assert.throws(() => f.db.prepare("UPDATE booking_demo_payment_events SET outcome = 'FAILED'").run());
    const closed = f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'provider-event-2', outcome: 'FAILED' });
    assert.equal(closed.eventProcessingResult, 'REJECTED_CLOSED');
    errorCode(() => f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'provider-event-1', outcome: 'FAILED' }), 'EVENT_ID_CONFLICT');
  } finally { f.close(); }
});

test('synthetic event outbox retries are bounded and terminal work is visible for manual review', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'work-queue-key-01');
    f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'work-event-0001', outcome: 'FAILED' });
    let work = f.booking.workQueue.claimNext('worker-A');
    assert.equal(work.status, 'RUNNING');
    assert.equal(work.attemptCount, 1);
    assert.deepEqual(Object.keys(work).filter((key) => /email|name|phone|payload/i.test(key)), []);
    work = f.booking.workQueue.fail(work.workItemId, 'worker-A', work.leaseToken, 'LOCAL_SINK_UNAVAILABLE');
    assert.equal(work.status, 'RETRY_WAIT');
    assert.equal(Date.parse(work.availableAt), f.clock.value + 1_000);
    assert.equal(f.booking.workQueue.claimNext('worker-B'), null);

    f.clock.value += 1_000;
    work = f.booking.workQueue.claimNext('worker-B');
    assert.equal(work.attemptCount, 2);
    work = f.booking.workQueue.fail(work.workItemId, 'worker-B', work.leaseToken, 'LOCAL_SINK_UNAVAILABLE');
    assert.equal(work.status, 'RETRY_WAIT');
    f.clock.value = Date.parse(work.availableAt);
    work = f.booking.workQueue.claimNext('worker-B');
    assert.equal(work.attemptCount, 3);
    work = f.booking.workQueue.fail(work.workItemId, 'worker-B', work.leaseToken, 'LOCAL_SINK_UNAVAILABLE');
    assert.equal(work.status, 'DEAD_LETTER');
    assert.equal(work.lastErrorCode, 'LOCAL_SINK_UNAVAILABLE');
    assert.equal(f.booking.workQueue.claimNext('worker-C'), null);
    assert.equal(f.booking.workQueue.ownerProjection()[0].status, 'DEAD_LETTER');
    assert.deepEqual(f.booking.workQueue.attempts(work.workItemId).map((attempt) => attempt.outcome), [
      'RETRY_WAIT', 'RETRY_WAIT', 'DEAD_LETTER',
    ]);
  } finally { f.close(); }
});

test('event inbox state and outbox intent commit or roll back together', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'atomic-outbox-key-01');
    f.db.exec(`CREATE TRIGGER reject_demo_outbox BEFORE INSERT ON local_demo_work_items
      BEGIN SELECT RAISE(ABORT, 'synthetic outbox failure'); END;`);
    assert.throws(() => f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, {
      eventId: 'atomic-outbox-event-1', outcome: 'FAILED',
    }));
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_payment_events').get().n, 0);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM local_demo_work_items').get().n, 0);
    assert.equal(f.booking.getHold(flow.flowId, hold.holdId).status, 'ACTIVE');
  } finally { f.close(); }
});

test('lease fencing rejects a delayed completion after the same worker reclaims an expired lease', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'lease-fence-key-01');
    f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'lease-fence-event-1', outcome: 'FAILED' });
    const first = f.booking.workQueue.claimNext('same-worker', { leaseMs: 1_000 });
    f.clock.value += 1_001;
    const reclaimed = f.booking.workQueue.claimNext('same-worker', { leaseMs: 1_000 });
    assert.equal(reclaimed.attemptCount, 2);
    assert.notEqual(reclaimed.leaseToken, first.leaseToken);
    assert.throws(
      () => f.booking.workQueue.complete(first.workItemId, 'same-worker', first.leaseToken),
      (error) => error.code === 'WORK_LEASE_LOST',
    );
    assert.equal(f.booking.workQueue.complete(reclaimed.workItemId, 'same-worker', reclaimed.leaseToken).status, 'COMPLETED');
    assert.deepEqual(f.booking.workQueue.attempts(reclaimed.workItemId).map((attempt) => attempt.outcome), ['LEASE_EXPIRED', 'COMPLETED']);
  } finally { f.close(); }
});

test('serializes concurrent queue claims so a work item has one lease owner', async () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'claim-race-key-0001');
    f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'claim-race-event-01', outcome: 'FAILED' });
    const workerSource = `
      const { parentPort, workerData } = await import('node:worker_threads');
      const { openDatabase } = await import(workerData.databaseModule);
      const { DurableWorkQueue } = await import(workerData.queueModule);
      const db = openDatabase(workerData.databasePath, workerData.migrationsPath);
      try {
        const queue = new DurableWorkQueue({ db, now: () => workerData.now });
        parentPort.postMessage(queue.claimNext(workerData.workerId));
      } finally { db.close(); }
    `;
    const workers = ['queue-worker-a', 'queue-worker-b'].map((workerId) => new Worker(workerSource, {
      eval: true,
      workerData: {
        databaseModule: new URL('../src/database.mjs', import.meta.url).href,
        queueModule: new URL('../src/durable-work-queue.mjs', import.meta.url).href,
        databasePath: f.databasePath,
        migrationsPath: `${f.root}/migrations`,
        now: f.clock.value,
        workerId,
      },
    }));
    const claims = await Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', reject);
    })));
    assert.equal(claims.filter(Boolean).length, 1);
    assert.equal(new Set(claims.filter(Boolean).map((claim) => claim.leaseToken)).size, 1);
    assert.equal(f.booking.workQueue.ownerProjection()[0].status, 'RUNNING');
  } finally { f.close(); }
});

test('survives database restart with the same hold and append-only event state', () => {
  const f = bookingFixture();
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const hold = f.booking.createHold(flow.flowId, q.quoteId, 'restart-key-0001');
    f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'restart-event-1', outcome: 'FAILED' });
    f.db.close();
    const reopened = openDatabase(f.databasePath, `${f.root}/migrations`);
    f.db = reopened;
    f.close = () => { reopened.close(); rmSync(f.directory, { recursive: true, force: true }); };
    f.booking = new BookingDemoService({ db: reopened, now: () => f.clock.value });
    const restored = f.booking.getHold(flow.flowId, hold.holdId);
    assert.equal(restored.status, 'SIMULATED_FAILED');
    assert.equal(restored.quote.quoteId, q.quoteId);
    assert.equal(f.booking.workQueue.ownerProjection()[0].status, 'PENDING');
    const replay = f.booking.appendSimulatedPaymentEvent(flow.flowId, hold.holdId, { eventId: 'restart-event-1', outcome: 'FAILED' });
    assert.equal(replay.duplicateEvent, true);
  } finally { f.close(); }
});

test('local database backup restores holds and pending reconciliation work with integrity checks', () => {
  const f = bookingFixture();
  let restoredDb;
  try {
    const flow = f.booking.createFlow();
    const q = quote(f, flow.flowId);
    const activeHold = f.booking.createHold(flow.flowId, q.quoteId, 'backup-active-key-01');
    const paidFlow = f.booking.createFlow();
    const paidQuote = quote(f, paidFlow.flowId, '2028-02-21', '2028-02-22');
    const settledHold = f.booking.createHold(paidFlow.flowId, paidQuote.quoteId, 'backup-event-key-01');
    f.booking.appendSimulatedPaymentEvent(paidFlow.flowId, settledHold.holdId, {
      eventId: 'backup-event-0001', outcome: 'FAILED',
    });
    const backupPath = resolve(f.directory, 'snapshot.sqlite');
    const restorePath = resolve(f.directory, 'restored.sqlite');

    assert.deepEqual(backupSQLiteDatabase(f.db, backupPath), {
      integrity: 'ok', foreignKeyViolations: 0, schemaVersion: 20, created: true,
    });
    assert.deepEqual(verifySQLiteDatabase(backupPath), {
      integrity: 'ok', foreignKeyViolations: 0, schemaVersion: 20,
    });
    assert.deepEqual(restoreSQLiteDatabase(backupPath, restorePath, `${f.root}/migrations`), {
      integrity: 'ok', foreignKeyViolations: 0, schemaVersion: 20, restored: true,
    });
    assert.throws(() => restoreSQLiteDatabase(backupPath, restorePath, `${f.root}/migrations`), /already exists/);

    restoredDb = openDatabase(restorePath, `${f.root}/migrations`);
    const restoredService = new BookingDemoService({ db: restoredDb, now: () => f.clock.value });
    assert.equal(restoredService.getHold(flow.flowId, activeHold.holdId).status, 'ACTIVE');
    assert.equal(restoredService.getHold(paidFlow.flowId, settledHold.holdId).status, 'SIMULATED_FAILED');
    assert.equal(restoredService.workQueue.ownerProjection()[0].status, 'PENDING');
    assert.equal(restoredDb.prepare('SELECT COUNT(*) AS n FROM booking_demo_payment_events').get().n, 1);
  } finally {
    restoredDb?.close();
    f.close();
  }
});

test('serializes simultaneous cross-flow attempts for the same nights', async () => {
  const f = bookingFixture();
  try {
    const flows = [f.booking.createFlow(), f.booking.createFlow()];
    const quotes = flows.map((flow) => quote(f, flow.flowId));
    const workerCode = `
      const { workerData, parentPort } = await import('node:worker_threads');
      const { openDatabase } = await import(workerData.databaseModule);
      const { BookingDemoService } = await import(workerData.serviceModule);
      const db = openDatabase(workerData.databasePath, workerData.migrationsPath);
      const service = new BookingDemoService({ db, now: () => workerData.now });
      try { parentPort.postMessage({ ok: true, result: service.createHold(workerData.flowId, workerData.quoteId, workerData.key).status }); }
      catch (error) { parentPort.postMessage({ ok: false, code: error.code ?? error.message }); }
      finally { db.close(); }
    `;
    const workers = flows.map((flow, i) => new Worker(workerCode, {
      eval: true,
      workerData: {
        databaseModule: new URL('../src/database.mjs', import.meta.url).href,
        serviceModule: new URL('../src/booking-demo-service.mjs', import.meta.url).href,
        databasePath: f.databasePath,
        migrationsPath: `${f.root}/migrations`,
        now: f.clock.value,
        flowId: flow.flowId,
        quoteId: quotes[i].quoteId,
        key: `contend-key-${i}`,
      },
    }));
    const results = await Promise.all(workers.map((worker) => new Promise((resolve, reject) => {
      worker.once('message', resolve); worker.once('error', reject);
    })));
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.equal(results.filter((r) => r.code === 'DEMO_STAY_UNAVAILABLE').length, 1);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_night_claims').get().n, 2);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM booking_demo_holds').get().n, 1);
  } finally { f.close(); }
});
