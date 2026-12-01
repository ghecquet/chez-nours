import { readFile, readdir } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let Pool;
try {
  ({ Pool } = require('pg'));
} catch (error) {
  try { ({ Pool } = require('../../../../walking-skeleton/node_modules/pg'));
  } catch { throw new Error('pg dependency is required; install it in the application workspace', { cause: error }); }
}

export async function openPostgresDatabase({ connectionString, migrationsDirectory, max = 10, ssl, migrationsTable = 'schema_migrations' } = {}) {
  if (!connectionString) throw new Error('connectionString is required');
  if (!migrationsDirectory) throw new Error('migrationsDirectory is required');
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(migrationsTable)) throw new Error('migrationsTable must be a simple identifier');
  const pool = new Pool({ connectionString, max, ssl });
  const database = {
    pool,
    async query(text, values = []) { return pool.query(text, values); },
    async transaction(operation) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const tx = { query: (text, values = []) => client.query(text, values) };
        const value = await operation(tx);
        await client.query('COMMIT');
        return value;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch (rollbackError) { error.rollbackError = rollbackError; }
        throw error;
      } finally { client.release(); }
    },
    async migrate() {
      await pool.query(`CREATE TABLE IF NOT EXISTS ${migrationsTable} (
        version INTEGER PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
      )`);
      const files = (await readdir(migrationsDirectory)).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
      const applied = new Set((await pool.query(`SELECT version FROM ${migrationsTable}`)).rows.map((row) => Number(row.version)));
      for (const file of files) {
        const version = Number.parseInt(file, 10);
        if (applied.has(version)) continue;
        const sql = await readFile(resolve(migrationsDirectory, file), 'utf8');
        try {
          await database.transaction(async (tx) => {
            await tx.query(sql);
            await tx.query(`INSERT INTO ${migrationsTable}(version) VALUES ($1) ON CONFLICT (version) DO NOTHING`, [version]);
          });
        } catch (error) { throw new Error(`migration ${basename(file)} failed`, { cause: error }); }
      }
      return { applied: files.length };
    },
    async close() { await pool.end(); },
  };
  return database;
}
