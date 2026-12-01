#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const fixture = JSON.parse(await readFile(new URL('fixtures/synthetic-scenario.json', root), 'utf8'));
const profiles = JSON.parse(await readFile(new URL('config/profiles.json', root), 'utf8'));
const preflight = fileURLToPath(new URL('scripts/preflight.mjs', root));
const evidenceValidator = fileURLToPath(new URL('scripts/validate-evidence.mjs', root));
const evidenceTemplate = fileURLToPath(new URL('fixtures/evidence-template.json', root));

assert.equal(fixture.synthetic, true);
assert.match(fixture.runId, /^cn-m0-/);
assert.equal(fixture.customer.email.endsWith('@example.com'), true);
assert.match(fixture.customer.phone, /^\+1[2-9][0-9]{9}$/);
assert.equal(fixture.payment.currency, 'eur');
assert.equal(fixture.property.externalMarker, 'CN-M0-SYNTHETIC-DO-NOT-PUBLISH');
assert.equal(new Date(`${fixture.stay.checkIn}T00:00:00Z`).getTime() > Date.now(), true);
assert.deepEqual(Object.keys(profiles).sort(), [
  'channel-beds24', 'channel-smoobu', 'datastore-d1', 'datastore-postgres',
  'identity-supabase', 'identity-workos', 'stripe',
]);

const offline = spawnSync(process.execPath, [preflight, '--offline'], { encoding: 'utf8' });
assert.equal(offline.status, 0, offline.stderr);
assert.equal(JSON.parse(offline.stdout).mode, 'offline');

const missing = spawnSync(process.execPath, [preflight, 'stripe'], {
  encoding: 'utf8',
  env: { PATH: process.env.PATH ?? '' },
});
assert.equal(missing.status, 2);
assert.equal(JSON.parse(missing.stdout).ready, false);

const testSecret = 'sk_' + 'test_SAFE_SENTINEL_NOT_REAL';
const webhookSecret = 'whsec_SAFE_SENTINEL_NOT_REAL';
const safeStripe = spawnSync(process.execPath, [preflight, 'stripe'], {
  encoding: 'utf8',
  env: {
    PATH: process.env.PATH ?? '',
    CN_EXTERNAL_EXECUTION: 'YES',
    STRIPE_SECRET_KEY: testSecret,
    STRIPE_WEBHOOK_SECRET: webhookSecret,
    STRIPE_ACCOUNT_MODE: 'test',
    STRIPE_TEST_ACCOUNT_CONFIRMED: 'YES',
    STRIPE_RETURN_BASE_URL: 'http://127.0.0.1:4242',
  },
});
assert.equal(safeStripe.status, 0, safeStripe.stdout + safeStripe.stderr);
assert.equal(safeStripe.stdout.includes(testSecret), false);
assert.equal(safeStripe.stdout.includes(webhookSecret), false);

const liveStripe = spawnSync(process.execPath, [preflight, 'stripe'], {
  encoding: 'utf8',
  env: {
    PATH: process.env.PATH ?? '',
    CN_EXTERNAL_EXECUTION: 'YES',
    STRIPE_SECRET_KEY: 'sk_' + 'live_REJECT_SENTINEL',
    STRIPE_WEBHOOK_SECRET: webhookSecret,
    STRIPE_ACCOUNT_MODE: 'test',
    STRIPE_TEST_ACCOUNT_CONFIRMED: 'YES',
    STRIPE_RETURN_BASE_URL: 'https://chez-nours.example',
  },
});
assert.equal(liveStripe.status, 2);
assert.equal(liveStripe.stdout.includes('live_REJECT_SENTINEL'), false);

const evidence = spawnSync(process.execPath, [evidenceValidator, evidenceTemplate], { encoding: 'utf8' });
assert.equal(evidence.status, 0, evidence.stdout + evidence.stderr);

process.stdout.write('provider-readiness validation: PASS\n');
process.stdout.write(`profiles: ${Object.keys(profiles).length}; synthetic fixture: ${fixture.runId}; secrets printed: 0\n`);
