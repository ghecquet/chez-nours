import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { webhookSiteOrigin } from '../server/site-origins.mjs';

const settings = parseEnv(await readFile(process.argv[2] ?? resolve(import.meta.dirname, '../.env.local'), 'utf8'));
if (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(settings.STRIPE_SECRET_KEY ?? '')
  || settings.STRIPE_ACCOUNT_MODE !== 'test' || settings.STRIPE_TEST_ACCOUNT_CONFIRMED !== 'true') {
  throw new Error('Stripe sandbox credentials are required');
}

const webhookFile = process.env.SMOOBU_STRIPE_WEBHOOK_SECRET_FILE
  ?? resolve(process.env.SMOOBU_STATE_DIRECTORY ?? resolve(import.meta.dirname, '../server/.tmp'), 'smoobu-stripe-whsec');
const stripeEndpoint = new URL('/api/v1/webhooks/stripe-smoobu-test', webhookSiteOrigin(process.env.PUBLIC_ORIGIN));
await mkdir(dirname(webhookFile), { recursive: true, mode: 0o700 });
const listener = spawn('stripe', [
  '--color', 'off', 'listen', '--events=checkout.session.completed,checkout.session.expired',
  '--forward-to', stripeEndpoint.href,
], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, STRIPE_API_KEY: settings.STRIPE_SECRET_KEY } });

let savedSecret;
for (const stream of [listener.stdout, listener.stderr]) {
  let pending = '';
  stream.setEncoding('utf8');
  stream.on('data', chunk => {
    pending += chunk;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) {
      const secret = line.match(/\bwhsec_[A-Za-z0-9]+\b/)?.[0];
      if (secret && !savedSecret) {
        savedSecret = writeFile(webhookFile + '.new', secret + '\n', { mode: 0o600 })
          .then(() => rename(webhookFile + '.new', webhookFile))
          .then(() => console.log('Smoobu Stripe test webhook is ready.'))
          .catch(() => { console.error('Could not store the webhook signing secret.'); listener.kill('SIGTERM'); });
      }
      console.log(line.replace(/whsec_[A-Za-z0-9]+/g, '[stored locally]').replace(/(?:sk|rk)_test_[A-Za-z0-9]+/g, '[test key]'));
    }
  });
}
listener.on('error', () => { console.error('Could not start Stripe CLI.'); process.exitCode = 1; });
listener.on('close', code => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => listener.kill(signal));
