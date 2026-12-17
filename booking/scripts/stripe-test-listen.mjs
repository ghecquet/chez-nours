import { spawn } from 'node:child_process';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const envPath = resolve(import.meta.dirname, '../.env.local');
const forwardUrl = 'http://127.0.0.1:4396/api/v1/webhooks/stripe-test';
const eventList = [
  'checkout.session.completed',
  'checkout.session.expired',
  'payment_intent.payment_failed',
  'refund.created',
  'refund.updated',
  'refund.failed',
  'charge.dispute.created',
];

function envValues(content) {
  return Object.fromEntries(content.split(/\r?\n/).filter((line) => line.includes('='))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }));
}

const currentEnv = await readFile(envPath, 'utf8');
const values = envValues(currentEnv);
if (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(values.STRIPE_SECRET_KEY ?? '')
  || values.STRIPE_ACCOUNT_MODE !== 'test'
  || values.STRIPE_TEST_ACCOUNT_CONFIRMED !== 'true'
  || values.STRIPE_RETURN_BASE_URL !== 'http://127.0.0.1:4396') {
  throw new Error('Configure an explicitly confirmed Stripe test account and loopback return URL in ignored .env.local first.');
}

const stripe = spawn('stripe', [
  '--color', 'off', 'listen',
  `--events=${eventList.join(',')}`,
  '--forward-to', forwardUrl,
], { stdio: ['ignore', 'pipe', 'pipe'] });

const outputRemainder = { stdout: '', stderr: '' };
let secretStored = false;
let writeQueue = Promise.resolve();

async function persistWebhookSecret(secret) {
  if (secretStored) return;
  secretStored = true;
  writeQueue = writeQueue.then(async () => {
    const latest = await readFile(envPath, 'utf8');
    const replacement = `STRIPE_WEBHOOK_SECRET=${secret}`;
    const next = /^STRIPE_WEBHOOK_SECRET=.*$/m.test(latest)
      ? latest.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, replacement)
      : `${latest.trimEnd()}\n${replacement}\n`;
    await writeFile(envPath, next, { mode: 0o600 });
    await chmod(envPath, 0o600);
    process.stdout.write('Stripe CLI webhook signing secret stored in ignored .env.local (value hidden).\n');
  });
  await writeQueue;
}

function sanitize(line) {
  return line.replace(/whsec_[A-Za-z0-9]+/g, '[stored locally]');
}

function consume(source, chunk, stream) {
  outputRemainder[source] += chunk.toString('utf8');
  const lines = outputRemainder[source].split(/\r?\n/);
  outputRemainder[source] = lines.pop() ?? '';
  for (const line of lines) {
    const secret = line.match(/\bwhsec_[A-Za-z0-9]+\b/)?.[0];
    if (secret) void persistWebhookSecret(secret).catch((error) => {
      process.stderr.write(`Could not store Stripe webhook secret: ${error.message}\n`);
      stripe.kill('SIGTERM');
    });
    stream.write(`${sanitize(line)}\n`);
  }
}

stripe.stdout.on('data', (chunk) => consume('stdout', chunk, process.stdout));
stripe.stderr.on('data', (chunk) => consume('stderr', chunk, process.stderr));
stripe.on('error', (error) => {
  process.stderr.write(`Could not start Stripe CLI: ${error.message}\n`);
  process.exitCode = 1;
});
stripe.on('close', async (code, signal) => {
  for (const source of ['stdout', 'stderr']) {
    if (!outputRemainder[source]) continue;
    const secret = outputRemainder[source].match(/\bwhsec_[A-Za-z0-9]+\b/)?.[0];
    if (secret) await persistWebhookSecret(secret);
    process[source].write(`${sanitize(outputRemainder[source])}\n`);
  }
  await writeQueue;
  process.exitCode = code ?? (signal ? 1 : 0);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => stripe.kill(signal));
}
