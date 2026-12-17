import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stateDirectory = process.env.AUTH_STATE_DIRECTORY ?? resolve(root, 'server/.tmp');
try {
  const password = (await readFile(resolve(stateDirectory, 'owner-password'), 'utf8')).trim();
  console.log(`Local owner demo password: ${password}`);
} catch {
  console.error('Start the local booking server once to initialize its disposable owner fixture.');
  process.exitCode = 1;
}
