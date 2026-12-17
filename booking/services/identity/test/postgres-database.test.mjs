import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres booking ledger migrations and allocation invariants', { skip: !connectionString }, async () => {
  const db = await openPostgresDatabase({ connectionString, migrationsDirectory, max: 8 });
  try {
    await db.migrate();
    await db.migrate();
    await db.query('TRUNCATE command_results, night_allocations, payment_transactions, bookings, holds');

    const winner = await db.transaction(async (tx) => {
      await tx.query("INSERT INTO holds(id, status, expires_at) VALUES ('hold-a', 'ACTIVE', now() + interval '1 hour')");
      await tx.query("INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at) VALUES ('p', '2030-01-01', 'HOLD', 'hold-a', now() + interval '1 hour')");
      return 'hold-a';
    });
    assert.equal(winner, 'hold-a');
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.query("INSERT INTO holds(id, status, expires_at) VALUES ('hold-b', 'ACTIVE', now() + interval '1 hour')");
        await tx.query("INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at) VALUES ('p', '2030-01-01', 'HOLD', 'hold-b', now() + interval '1 hour')");
      }),
      /duplicate key|unique constraint/i,
    );
    assert.equal((await db.query('SELECT count(*)::int AS count FROM holds')).rows[0].count, 1);

    await db.transaction(async (tx) => {
      await tx.query("INSERT INTO command_results(command_key, fingerprint, hold_id, result_json) VALUES ('cmd-a', 'fp-a', 'hold-a', '{\"holdId\":\"hold-a\"}')");
    });
    const result = await db.query('SELECT result_json->>\'holdId\' AS hold_id FROM command_results WHERE command_key = $1', ['cmd-a']);
    assert.equal(result.rows[0].hold_id, 'hold-a');
  } finally { await db.close(); }
});
