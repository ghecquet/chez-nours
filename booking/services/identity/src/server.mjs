import { createServer } from 'node:http';
import { AuthError, GENERIC_VERIFY_FAILURE } from './service.mjs';
import { clearSessionCookie, readSessionCookie, sessionCookie } from './cookies.mjs';
import { normalizeEmail, safeEqualHex, sha256 } from './security.mjs';

const MAX_BODY = 16 * 1024;
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function bodyJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY) throw new AuthError('BODY_TOO_LARGE', 413);
    chunks.push(chunk);
  }
  if (!length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new AuthError('INVALID_JSON', 400); }
}

function send(response, status, value, extra = {}) {
  const body = JSON.stringify(value);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...extra });
  response.end(body);
}

function assertBrowserRequest(request, expectedOrigin) {
  if (!UNSAFE.has(request.method)) return;
  if (request.headers.origin !== expectedOrigin) throw new AuthError('ORIGIN_REJECTED', 403);
  const fetchSite = request.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin') throw new AuthError('FETCH_METADATA_REJECTED', 403);
}

export function createAuthServer({ service, mailSink, expectedOrigin, sinkKey, enableTestSink = false }) {
  return createServer(async (request, response) => {
    try {
      const origin = typeof expectedOrigin === 'function' ? expectedOrigin() : expectedOrigin;
      const url = new URL(request.url, origin);
      assertBrowserRequest(request, origin);
      const ipAddress = request.socket.remoteAddress ?? 'unknown';
      if (request.method === 'GET' && url.pathname === '/health') return send(response, 200, { ok: true, mode: 'local-evidence' });
      if (request.method === 'POST' && url.pathname === '/auth/otp/start') {
        const body = await bodyJson(request);
        return send(response, 202, service.startOtp(body.email, ipAddress));
      }
      if (request.method === 'POST' && url.pathname === '/auth/otp/verify') {
        const body = await bodyJson(request);
        const session = service.verifyOtp(body.email, body.code, { ipAddress, deviceLabel: body.deviceLabel });
        if (!session) return send(response, 401, GENERIC_VERIFY_FAILURE);
        return send(response, 200, { ok: true, csrfToken: session.csrfToken }, { 'Set-Cookie': sessionCookie({ token: session.token }) });
      }
      if (request.method === 'GET' && url.pathname === '/__test/mail/latest' && enableTestSink) {
        if (!sinkKey || !safeEqualHex(sha256(request.headers['x-test-sink-key'] ?? ''), sha256(sinkKey))) throw new AuthError('NOT_FOUND', 404);
        const email = normalizeEmail(url.searchParams.get('email'));
        if (!email?.endsWith('@example.com')) throw new AuthError('NOT_FOUND', 404);
        const message = mailSink.latestFor(email);
        if (!message) throw new AuthError('NOT_FOUND', 404);
        return send(response, 200, message);
      }
      const token = readSessionCookie(request.headers.cookie);
      const session = service.authenticate(token);
      if (UNSAFE.has(request.method)) service.assertCsrf(session, request.headers['x-csrf-token']);
      if (request.method === 'GET' && url.pathname === '/account/sessions') return send(response, 200, { sessions: service.listSessions(session) });
      if (request.method === 'POST' && url.pathname === '/auth/session/rotate') {
        const rotated = service.rotateSession(session);
        return send(response, 200, { ok: true, csrfToken: rotated.csrfToken }, { 'Set-Cookie': sessionCookie({ token: rotated.token }) });
      }
      if (request.method === 'POST' && url.pathname === '/auth/logout') {
        service.logout(session);
        return send(response, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
      }
      const revoke = url.pathname.match(/^\/account\/sessions\/([^/]+)\/revoke$/);
      if (request.method === 'POST' && revoke) {
        service.revokeSession(session, decodeURIComponent(revoke[1]));
        return send(response, 200, { ok: true });
      }
      const reservation = url.pathname.match(/^\/reservations\/([^/]+)$/);
      if (request.method === 'GET' && reservation) return send(response, 200, service.reservationProjection(session, decodeURIComponent(reservation[1])));
      if (request.method === 'POST' && url.pathname === '/owner/mfa/verify') {
        const body = await bodyJson(request);
        const elevated = service.verifyOwnerMfa(session, body.code);
        return send(response, 200, { ok: true, csrfToken: elevated.csrfToken }, { 'Set-Cookie': sessionCookie({ token: elevated.token }) });
      }
      if (request.method === 'POST' && url.pathname === '/owner/high-impact') {
        const body = await bodyJson(request);
        return send(response, 200, service.ownerHighImpactAction(session, body.action, body.targetId));
      }
      if (request.method === 'POST' && url.pathname === '/maintenance/cleanup') {
        service.ownerHighImpactAction(session, 'cleanup', 'local-auth');
        return send(response, 200, service.cleanup());
      }
      throw new AuthError('NOT_FOUND', 404);
    } catch (error) {
      const status = error instanceof AuthError ? error.status : 500;
      const code = error instanceof AuthError ? error.code : 'INTERNAL_ERROR';
      send(response, status, { code });
    }
  });
}
