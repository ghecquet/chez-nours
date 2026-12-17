#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const profiles = JSON.parse(await readFile(new URL('config/profiles.json', root), 'utf8'));

function result(profile, ready, missing = [], errors = []) {
  return { profile, ready, mode: 'preflight-only', missing, errors };
}

function exact(name, expected, errors) {
  if (process.env[name] !== expected) errors.push(`${name} must equal ${expected}`);
}

function parseUrl(name, errors) {
  try {
    return new URL(process.env[name]);
  } catch {
    errors.push(`${name} must be a valid URL`);
    return null;
  }
}

function validate(profile) {
  const definition = profiles[profile];
  if (!definition) return result(profile, false, [], ['unknown profile']);
  const required = ['CN_EXTERNAL_EXECUTION', ...definition.required];
  const missing = required.filter((name) => !process.env[name]);
  const errors = [];
  if (missing.length) return result(profile, false, missing, errors);
  exact('CN_EXTERNAL_EXECUTION', 'YES', errors);

  if (profile.startsWith('channel-')) {
    exact('CHANNEL_TRIAL_ACCOUNT_CONFIRMED', 'YES', errors);
    exact('CHANNEL_NO_LIVE_OTA_CONFIRMED', 'YES', errors);
    if (!['NO_COST_TRIAL', 'APPROVED_SPEND'].includes(process.env.CHANNEL_COMMERCIAL_AUTHORIZATION)) {
      errors.push('CHANNEL_COMMERCIAL_AUTHORIZATION must be NO_COST_TRIAL or APPROVED_SPEND');
    }
    const url = parseUrl('CHANNEL_API_BASE_URL', errors);
    const expectedHost = profile === 'channel-smoobu' ? 'login.smoobu.com' : 'api.beds24.com';
    if (url && (url.protocol !== 'https:' || url.hostname !== expectedHost)) {
      errors.push(`CHANNEL_API_BASE_URL must use the documented ${expectedHost} HTTPS API host`);
    }
    if (process.env.CHANNEL_TRIAL_PROPERTY_ID === 'CN-M0-SYNTHETIC-DO-NOT-PUBLISH') {
      errors.push('CHANNEL_TRIAL_PROPERTY_ID must be the provider-issued synthetic property identifier');
    }
  }

  if (profile === 'stripe') {
    exact('STRIPE_ACCOUNT_MODE', 'test', errors);
    exact('STRIPE_TEST_ACCOUNT_CONFIRMED', 'YES', errors);
    if (!/^(sk_test_|rk_test_)/.test(process.env.STRIPE_SECRET_KEY)) {
      errors.push('STRIPE_SECRET_KEY must be an sk_test_ or rk_test_ credential');
    }
    if (!/^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET)) {
      errors.push('STRIPE_WEBHOOK_SECRET must be a test endpoint or Stripe CLI whsec_ secret');
    }
    const url = parseUrl('STRIPE_RETURN_BASE_URL', errors);
    if (url && !['127.0.0.1', 'localhost'].includes(url.hostname) && !url.hostname.endsWith('.invalid')) {
      errors.push('STRIPE_RETURN_BASE_URL must be loopback or a reserved .invalid host for this readiness package');
    }
  }

  if (profile === 'identity-workos') {
    exact('IDENTITY_ENVIRONMENT', 'staging', errors);
    exact('IDENTITY_TEST_EMAIL_DOMAIN', 'example.com', errors);
    exact('IDENTITY_NO_REAL_MESSAGE_CONFIRMED', 'YES', errors);
    if (!/^sk_test_/.test(process.env.WORKOS_API_KEY)) errors.push('WORKOS_API_KEY must be a staging sk_test_ key');
    if (!/^client_/.test(process.env.WORKOS_CLIENT_ID)) errors.push('WORKOS_CLIENT_ID must be an AuthKit client_ identifier');
  }

  if (profile === 'identity-supabase') {
    exact('IDENTITY_ENVIRONMENT', 'disposable-eu-test', errors);
    exact('IDENTITY_TEST_EMAIL_DOMAIN', 'example.com', errors);
    exact('IDENTITY_NO_REAL_MESSAGE_CONFIRMED', 'YES', errors);
    const url = parseUrl('SUPABASE_URL', errors);
    if (url && (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co'))) {
      errors.push('SUPABASE_URL must be a hosted Supabase HTTPS project URL');
    }
    if (!/^sb_publishable_/.test(process.env.SUPABASE_PUBLISHABLE_KEY)) {
      errors.push('SUPABASE_PUBLISHABLE_KEY must be a publishable key; service-role keys are prohibited');
    }
  }

  if (profile === 'datastore-d1') {
    exact('D1_ENVIRONMENT', 'disposable-m0', errors);
    exact('D1_REMOTE_RESTORE_AUTHORIZED', 'YES', errors);
    if (!['NO_COST_TRIAL', 'APPROVED_SPEND'].includes(process.env.D1_COMMERCIAL_AUTHORIZATION)) {
      errors.push('D1_COMMERCIAL_AUTHORIZATION must be NO_COST_TRIAL or APPROVED_SPEND');
    }
    if (!process.env.D1_DATABASE_NAME.startsWith('chez-nours-m0-')) {
      errors.push('D1_DATABASE_NAME must start with chez-nours-m0-');
    }
    if (!/^[0-9a-f-]{36}$/i.test(process.env.D1_DATABASE_ID)) errors.push('D1_DATABASE_ID must be a UUID');
    if (!/^[0-9a-f]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID)) {
      errors.push('CLOUDFLARE_ACCOUNT_ID must have the expected 32-hex format');
    }
  }

  if (profile === 'datastore-postgres') {
    exact('MANAGED_POSTGRES_ENVIRONMENT', 'disposable-m0', errors);
    exact('MANAGED_POSTGRES_BILLING_AUTHORIZED', 'YES', errors);
    exact('MANAGED_POSTGRES_RESTORE_AUTHORIZED', 'YES', errors);
    const url = parseUrl('MANAGED_POSTGRES_URL', errors);
    if (url) {
      const database = url.pathname.replace(/^\//, '');
      if (!['postgres:', 'postgresql:'].includes(url.protocol)) errors.push('MANAGED_POSTGRES_URL must use postgres or postgresql');
      if (!database.endsWith('_m0_spike')) errors.push('managed PostgreSQL database name must end with _m0_spike');
      if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
        errors.push('MANAGED_POSTGRES_URL must target the authorized disposable managed candidate, not local PostgreSQL');
      }
      if (/(^|[-.])(prod|production|live)([-.]|$)/i.test(url.hostname)) {
        errors.push('MANAGED_POSTGRES_URL hostname appears to be production/live');
      }
      if (url.searchParams.get('sslmode') !== 'require' && url.searchParams.get('sslmode') !== 'verify-full') {
        errors.push('MANAGED_POSTGRES_URL must require TLS with sslmode=require or verify-full');
      }
    }
  }

  return result(profile, errors.length === 0, [], errors);
}

const [profile, option] = process.argv.slice(2);
if (!profile || profile === '--offline' || option === '--offline') {
  const selected = profile && profiles[profile] ? { [profile]: profiles[profile] } : profiles;
  const output = Object.fromEntries(Object.entries(selected).map(([name, value]) => [name, {
    purpose: value.purpose,
    requiredEnvironmentNames: ['CN_EXTERNAL_EXECUTION', ...value.required],
  }]));
  process.stdout.write(`${JSON.stringify({ mode: 'offline', profiles: output }, null, 2)}\n`);
  process.exit(profile && profile !== '--offline' && !profiles[profile] ? 2 : 0);
}

const output = validate(profile);
process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
process.exit(output.ready ? 0 : 2);

export { validate };
