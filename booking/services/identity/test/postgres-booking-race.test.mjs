import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresBookingFlowRepository } from '../src/postgres-booking-flow-repository.mjs';
import { PostgresBookingFlowService } from '../src/postgres-booking-flow-service.mjs';
import { PostgresOperationalLedger, runPostgresBeds24Create, runPostgresBeds24OutboxOnce } from '../src/postgres-operational-ledger.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = fileURLToPath(new URL('../migrations-postgres/', import.meta.url));

test('overlapping holds conflict and concurrent replays return the original hold', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  let flowId;
  try {
    await database.migrate();
    const repository = new PostgresBookingFlowRepository({ database });
    const service = new PostgresBookingFlowService({ repository });
    ({ flowId } = await service.createFlow());
    const range = async (checkIn, checkOut) => (await service.createQuote(flowId, { checkIn, checkOut, guestCount: 2 })).quoteId;
    const first = await range('2040-04-04', '2040-04-07');
    const overlapping = await range('2040-04-05', '2040-04-07');
    const adjacent = await range('2040-04-07', '2040-04-09');
    const initial = await Promise.allSettled([
      service.createHold(flowId, first, flowId + '-one'),
      service.createHold(flowId, overlapping, flowId + '-two'),
    ]);
    assert.equal(initial.filter(result => result.status === 'fulfilled').length, 1);
    const rejected = initial.findIndex(result => result.status === 'rejected');
    assert.equal(initial[rejected].reason.code, 'DEMO_STAY_UNAVAILABLE');
    assert.equal(initial[rejected].reason.status, 409);

    const [adjacentHold, replay] = await Promise.all([
      service.createHold(flowId, adjacent, flowId + '-adjacent'),
      service.createHold(flowId, adjacent, flowId + '-adjacent'),
    ]);
    assert.equal(adjacentHold.holdId, replay.holdId);
    const winner = initial[1 - rejected].value;
    await database.query("UPDATE booking_holds SET expires_at = clock_timestamp() - interval '1 minute' WHERE hold_id = $1", [winner.holdId]);
    const released = await service.createHold(flowId, [first, overlapping][rejected], flowId + '-released');
    assert.notEqual(released.holdId, winner.holdId);
  } finally {
    try {
      if (flowId) await database.transaction(async tx => {
        await tx.query('DELETE FROM holds WHERE id IN (SELECT hold_id FROM booking_holds WHERE flow_id = $1)', [flowId]);
        await tx.query('DELETE FROM booking_holds WHERE flow_id = $1', [flowId]);
        await tx.query('DELETE FROM booking_quotes WHERE flow_id = $1', [flowId]);
        await tx.query('DELETE FROM booking_flows WHERE flow_id = $1', [flowId]);
      });
    } finally { await database.close(); }
  }
});

test('the callback and worker allow one provider write for concurrent overlapping commands', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  const pendingWrite = Promise.withResolvers();
  const bookingIds = [];
  const holdIds = [];
  let callback;
  try {
    await database.migrate();
    const ledger = new PostgresOperationalLedger({ database });
    const arrival = '2040-05-01';
    const departure = '2040-05-04';
    const makeBooking = async () => {
      const bookingId = randomUUID();
      const holdId = randomUUID();
      bookingIds.push(bookingId);
      holdIds.push(holdId);
      await database.query("INSERT INTO holds(id, status, expires_at) VALUES ($1, 'CONSUMED', clock_timestamp())", [holdId]);
      await ledger.upsertBooking({
        bookingId, holdId, checkIn: arrival, checkOut: departure,
        guestEmail: 'synthetic@example.invalid', guestCount: 2, totalMinor: 100,
      });
      return bookingId;
    };
    const bookingId = await makeBooking();
    const enqueue = id => ledger.enqueueBeds24Create({
      bookingId: id, payload: { arrival, departure, providerReference: id, guestCount: 2 },
    });
    const [first, replay] = await Promise.all([enqueue(bookingId), enqueue(bookingId)]);
    assert.equal(first.outbox_id, replay.outbox_id);

    let writes = 0;
    const writeStarted = Promise.withResolvers();
    const providerWrite = {
      async createBooking() {
        writes += 1;
        writeStarted.resolve();
        await pendingWrite.promise;
        throw new Error('test discards the acknowledgement');
      },
      async findBookingByReference() {
        return { state: 'found', bookingId, arrival, departure, status: 'confirmed' };
      },
    };
    callback = runPostgresBeds24Create({ database, providerWrite, bookingId });
    await Promise.race([writeStarted.promise, callback]);
    assert.equal(writes, 1);
    assert.equal((await runPostgresBeds24Create({ database, providerWrite, bookingId })).state, 'PROCESSING');
    const overlap = await makeBooking();
    const conflict = await enqueue(overlap);
    assert.deepEqual(await runPostgresBeds24OutboxOnce({ database, providerWrite }), { processed: 0, failed: 1 });
    assert.equal(writes, 1);
    pendingWrite.resolve();
    assert.equal((await callback).state, 'DONE');
    assert.equal((await runPostgresBeds24Create({ database, providerWrite, bookingId })).state, 'DONE');
    const statuses = await database.query('SELECT state, last_error FROM application_outbox WHERE outbox_id = $1', [conflict.outbox_id]);
    assert.deepEqual(statuses.rows, [{ state: 'MANUAL_REVIEW', last_error: 'DEMO_STAY_UNAVAILABLE' }]);
  } finally {
    pendingWrite.resolve();
    await callback?.catch(() => {});
    try {
      if (bookingIds.length) await database.transaction(async tx => {
        await tx.query('DELETE FROM application_outbox WHERE aggregate_id = ANY($1::text[])', [bookingIds]);
        await tx.query('DELETE FROM bookings WHERE booking_id = ANY($1::text[])', [bookingIds]);
        await tx.query('DELETE FROM holds WHERE id = ANY($1::text[])', [holdIds]);
      });
    } finally { await database.close(); }
  }
});
