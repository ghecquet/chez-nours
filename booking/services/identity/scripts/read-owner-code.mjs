import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { totp } from '../src/security.mjs';

const secret = readFileSync(resolve(import.meta.dirname, '..', '.tmp', 'owner-totp-secret'), 'utf8').trim();
console.log(totp(secret).code);
