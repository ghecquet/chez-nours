import { createHash, createHmac, randomUUID } from 'node:crypto';

function encode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character =>
    '%' + character.charCodeAt(0).toString(16).toUpperCase());
}

export function signedSmoobuRead({ path, query = {}, body, key, secret, fetchImpl = globalThis.fetch }) {
  // Availability uses POST for a read. No other path can receive a body.
  const method = path === '/booking/checkApartmentAvailability' ? 'POST' : 'GET';
  if ((body !== undefined) !== (method === 'POST')) throw new Error('INVALID_SMOOBU_READ');
  return signedSmoobuRequest({ method, path, query, body, key, secret, fetchImpl });
}

export function signedSmoobuRequest({ method, path, query = {}, body, key, secret, fetchImpl = globalThis.fetch }) {
  const url = new URL(path, 'https://login.smoobu.com');
  if (url.origin !== 'https://login.smoobu.com' || url.pathname !== path || url.search || url.hash) {
    throw new Error('INVALID_SMOOBU_READ_PATH');
  }
  const payload = body === undefined ? '' : JSON.stringify(body);
  const queryString = Object.keys(query).sort().map(key => encode(key) + '=' + encode(query[key])).join('&');
  url.search = queryString;
  const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const nonce = randomUUID();
  const bodyHash = createHash('sha256').update(payload).digest('hex');
  const canonical = [method, path, queryString, timestamp, nonce, bodyHash, key].join('\n');
  const signature = createHmac('sha256', secret).update(canonical).digest('base64');
  return fetchImpl(url, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'X-API-Key': key,
      'X-Timestamp': timestamp,
      'X-Nonce': nonce,
      'X-Signature': signature,
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: payload } : {}),
  });
}
