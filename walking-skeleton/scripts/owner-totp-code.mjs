import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { totp } from '../../spikes/m0/identity-local/src/security.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let secret;
try {
  secret = (await readFile(resolve(root, 'server/.tmp/owner-totp-secret'), 'utf8')).trim();
} catch {
  console.error('Start the loopback walking skeleton once to initialize its disposable owner fixture.');
  process.exitCode = 1;
}

if (secret) {
  const { code } = totp(secret);
  const secondsRemaining = 30 - Math.floor(Date.now() / 1000) % 30;
  console.log(`Local owner demo code: ${code} (valid for about ${secondsRemaining}s; local fixture only).`);
}
