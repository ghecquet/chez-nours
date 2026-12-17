import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres configuration-only schema is repeatable and excludes operational records', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  try {
    await database.migrate();
    await database.migrate();
    await database.query('TRUNCATE site_content_versions, site_settings, integration_config, owner_policies');
    await database.transaction(async (tx) => {
      await tx.query("INSERT INTO site_settings(setting_key, setting_value) VALUES ('property', '{\"name\":\"Chez Nours\"}')");
      await tx.query("INSERT INTO site_content_versions(content_id, version, locale, title, body, status, content_sha256) VALUES ('welcome', 1, 'fr', 'Bienvenue', 'Séjour en montagne', 'PUBLISHED', 'test-hash')");
      await tx.query("INSERT INTO integration_config(integration_name, enabled, public_config, secret_reference) VALUES ('BEDS24', true, '{\"propertyId\":\"900001\",\"roomId\":\"900002\"}', 'staging/beds24')");
      await tx.query("INSERT INTO owner_policies(policy_key, policy_value) VALUES ('arrival_release', '{\"hours\":48}')");
    });
    assert.equal((await database.query('SELECT count(*)::int AS count FROM site_settings')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM site_content_versions')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM integration_config')).rows[0].count, 1);
    assert.equal((await database.query('SELECT count(*)::int AS count FROM owner_policies')).rows[0].count, 1);
  } finally { await database.close(); }
});
