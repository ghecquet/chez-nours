import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizeEmail } from '../src/security.mjs';

const email = normalizeEmail(process.argv[2]);
if (!email?.endsWith('@example.com')) throw new Error('provide one synthetic example.com email');
const port = Number(process.env.AUTH_PORT ?? 4387);
const key = readFileSync(resolve(import.meta.dirname, '..', '.tmp', 'test-sink-key'), 'utf8').trim();
const response = await fetch(`http://127.0.0.1:${port}/__test/mail/latest?email=${encodeURIComponent(email)}`, {
  headers: { 'X-Test-Sink-Key': key },
});
if (!response.ok) throw new Error(`sink returned ${response.status}`);
console.log(await response.text());
