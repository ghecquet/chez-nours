import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signedSmoobuRead, signedSmoobuRequest } from '../services/smoobu/src/signed-read.mjs';
import { webhookSiteOrigin } from '../server/site-origins.mjs';

const settings = parseEnv(await readFile(
  process.env.SMOOBU_READ_ONLY_ENV_FILE ?? homedir() + '/.config/chez-nours/smoobu-test.env', 'utf8',
));
const credentials = { key: settings.SMOOBU_API_KEY, secret: settings.SMOOBU_API_SECRET };
if (!credentials.key || !credentials.secret) throw new Error('SMOOBU_HMAC_CREDENTIALS_REQUIRED');
const kind = process.argv[2] ?? 'cancellation';
if (kind !== 'cancellation' && kind !== 'airbnb') throw new Error('INVALID_WEBHOOK_KIND');
const stateDirectory = process.env.SMOOBU_STATE_DIRECTORY ?? fileURLToPath(new URL('../server/.tmp/', import.meta.url));
const token = (await readFile(resolve(stateDirectory, `smoobu-${kind}-webhook-token`), 'utf8')).trim();
if (!/^[\w-]{32,100}$/.test(token)) throw new Error('INVALID_WEBHOOK_TOKEN');

const path = '/api/users/webhooks';
const url = new URL(`/api/v1/webhooks/smoobu-${kind}`, webhookSiteOrigin(process.env.PUBLIC_ORIGIN));
url.searchParams.set('token', token);
const webhookUrl = url.href;
if (kind === 'airbnb') {
  const probe = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!probe.ok || (await probe.json()).received !== true) throw new Error('SMOOBU_AIRBNB_RECEIVER_UNAVAILABLE');
}

async function list() {
  const response = await signedSmoobuRead({ ...credentials, path });
  if (!response.ok) throw new Error('SMOOBU_WEBHOOK_LIST_HTTP_' + response.status);
  const { webhooks } = await response.json();
  if (!Array.isArray(webhooks)) throw new Error('SMOOBU_WEBHOOK_LIST_INVALID');
  return webhooks;
}

const existing = (await list()).find(webhook => webhook.webhookUrl === webhookUrl);
if (existing) {
  console.log(`Smoobu ${kind} webhook is already registered.`);
} else {
  const response = await signedSmoobuRequest({
    ...credentials, method: 'POST', path, body: { webhookUrl },
  });
  const status = response.status;
  await response.body?.cancel();
  if (!(await list()).some(webhook => webhook.webhookUrl === webhookUrl)) {
    throw new Error('SMOOBU_WEBHOOK_REGISTRATION_NOT_VERIFIED_HTTP_' + status);
  }
  console.log(`Smoobu ${kind} webhook registered and verified.`);
}
