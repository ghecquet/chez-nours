import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

export function assertLocalRuntime(env = process.env, { allowProduction = false } = {}) {
  const host = env.AUTH_HOST ?? '127.0.0.1';
  if (!allowProduction && (env.NODE_ENV === 'production' || env.AUTH_MODE === 'production')) {
    throw new Error('The local booking runtime refuses production mode');
  }
  if (host !== '127.0.0.1' && host !== '::1') throw new Error('The booking server must bind to loopback');
  return { host, port: Number(env.AUTH_PORT ?? 4387) };
}

export function loadOrCreateSecret(directory, name, bytes = 32) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const path = resolve(directory, name);
  try {
    return readFileSync(path, 'utf8').trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const secret = randomBytes(bytes).toString('base64url');
    writeFileSync(path, `${secret}\n`, { mode: 0o600, flag: 'wx' });
    return secret;
  }
}
