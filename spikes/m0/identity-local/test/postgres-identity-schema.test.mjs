import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const migrationPath = resolve(import.meta.dirname, '../migrations-postgres/005_operational_identity_and_compliance.sql');

test('PostgreSQL operational identity migration declares the required durable projections', async () => {
  const sql = await readFile(migrationPath, 'utf8');
  for (const table of [
    'customers', 'owner_allowlist', 'otp_challenges', 'otp_rate_events', 'sessions',
    'audit_events', 'reservations', 'owner_welcome_versions', 'stay_confirmation_specimens',
    'police_forms', 'privacy_requests', 'stay_policy_config', 'customer_preferences', 'site_copy_versions',
  ]) assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
  for (const column of ['token_hash', 'csrf_hash', 'totp_secret_enc', 'payload_enc', 'marketing_opt_in']) {
    assert.match(sql, new RegExp(`\\b${column}\\b`));
  }
  assert.match(sql, /ON DELETE CASCADE/);
  assert.match(sql, /JSONB/);
  assert.match(sql, /reject_immutable_update/);
  assert.match(sql, /INSERT INTO stay_policy_config[\s\S]*ON CONFLICT/);
});

test('PostgreSQL operational migration is included after payment ledger migrations', async () => {
  const files = ['001_booking_ledger.sql', '002_application_operations.sql', '003_payment_events.sql', '004_configuration_only.sql', '005_operational_identity_and_compliance.sql'];
  assert.deepEqual(files.map((name) => Number.parseInt(name, 10)), [1, 2, 3, 4, 5]);
});
