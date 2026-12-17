import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { totp } from '../services/identity/src/security.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stateDirectory = process.env.AUTH_STATE_DIRECTORY ?? resolve(root, 'server/.tmp');
let secret;
try {
  secret = (await readFile(resolve(stateDirectory, 'owner-totp-secret'), 'utf8')).trim();
} catch {
  console.error('Start the local booking server once to initialize its disposable owner fixture.');
  process.exitCode = 1;
}

if (secret) {
  const { code } = totp(secret);
  const secondsRemaining = 30 - Math.floor(Date.now() / 1000) % 30;
  console.log(`Local owner demo code: ${code} (valid for about ${secondsRemaining}s; local fixture only).`);
}
