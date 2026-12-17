import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresBookingAllocationService } from '../src/postgres-booking-allocation-service.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres booking allocation service is atomic and idempotent', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory, max: 8 });
  try {
    await database.migrate();
    await database.query('TRUNCATE command_results, night_allocations, payment_transactions, bookings, holds');
    const service = new PostgresBookingAllocationService({ database, now: () => Date.parse('2030-01-01T00:00:00Z') });
    const attempts = await Promise.allSettled([
      service.createHold({ commandKey: 'concurrent-a', fingerprint: 'fp-a', checkIn: '2030-02-01', checkOut: '2030-02-03' }),
      service.createHold({ commandKey: 'concurrent-b', fingerprint: 'fp-b', checkIn: '2030-02-01', checkOut: '2030-02-03' }),
    ]);
    assert.equal(attempts.filter((attempt) => attempt.status === 'fulfilled').length, 1);
    assert.equal(attempts.filter((attempt) => attempt.status === 'rejected' && attempt.reason.message === 'STAY_UNAVAILABLE').length, 1);
    const replay = await service.createHold({ commandKey: 'concurrent-a', fingerprint: 'fp-a', checkIn: '2030-02-01', checkOut: '2030-02-03' });
    assert.equal(replay.status, 'ACTIVE');
    assert.equal((await database.query('SELECT count(*)::int AS count FROM holds')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM night_allocations')).rows[0].count, 2);
  } finally { await database.close(); }
});
