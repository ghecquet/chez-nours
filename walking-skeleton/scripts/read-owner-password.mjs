import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try {
  const password = (await readFile(resolve(root, 'server/.tmp/owner-password'), 'utf8')).trim();
  console.log(`Local owner demo password: ${password}`);
} catch {
  console.error('Start the loopback walking skeleton once to initialize its disposable owner fixture.');
  process.exitCode = 1;
}
