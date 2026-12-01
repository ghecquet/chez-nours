export function sessionCookie({ token, production = false, maxAgeSeconds = 604800 }) {
  const name = production ? '__Host-cn_session' : 'cn_session';
  const attributes = [`${name}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`];
  if (production) attributes.push('Secure');
  return attributes.join('; ');
}

export function clearSessionCookie({ production = false } = {}) {
  return sessionCookie({ token: '', production, maxAgeSeconds: 0 });
}

export function readSessionCookie(header = '') {
  const pairs = String(header).split(';').map((part) => part.trim().split('='));
  for (const name of ['__Host-cn_session', 'cn_session']) {
    const pair = pairs.find(([candidate]) => candidate === name);
    if (pair) return decodeURIComponent(pair.slice(1).join('='));
  }
  return null;
}
