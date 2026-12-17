import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const port = 4391;
const origin = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['src/main.mjs'], {
  cwd: root,
  env: { ...process.env, AUTH_PORT: String(port), AUTH_HOST: '127.0.0.1', NODE_ENV: 'development' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const childExit = new Promise((resolveExit) => child.once('exit', resolveExit));

async function waitForHealth() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      if ((await fetch(`${origin}/health`)).ok) return;
    } catch {}
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  throw new Error('local server did not become ready');
}

async function post(path, body, { cookie, csrf } = {}) {
  const headers = { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return fetch(`${origin}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

try {
  await waitForHealth();
  const email = 'camille.chez-nours@example.com';
  const start = await post('/auth/otp/start', { email });
  if (start.status !== 202) throw new Error(`OTP start failed: ${start.status}`);
  const sinkKey = readFileSync(resolve(root, '.tmp', 'test-sink-key'), 'utf8').trim();
  const mail = await fetch(`${origin}/__test/mail/latest?email=${encodeURIComponent(email)}`, { headers: { 'X-Test-Sink-Key': sinkKey } });
  const { code } = await mail.json();
  const verify = await post('/auth/otp/verify', { email, code, deviceLabel: 'Local demo' });
  if (!verify.ok) throw new Error(`OTP verify failed: ${verify.status}`);
  const cookie = verify.headers.get('set-cookie').split(';')[0];
  const { csrfToken } = await verify.json();
  const reservation = await fetch(`${origin}/reservations/reservation-cn-m0-001`, { headers: { Cookie: cookie } });
  if (!reservation.ok) throw new Error(`reservation authorization failed: ${reservation.status}`);
  const logout = await post('/auth/logout', {}, { cookie, csrf: csrfToken });
  if (!logout.ok) throw new Error(`logout failed: ${logout.status}`);
  console.log('PASS generic OTP -> protected reservation -> CSRF-protected logout (no credential material printed)');
} finally {
  if (child.exitCode === null) child.kill('SIGTERM');
  await childExit;
}
