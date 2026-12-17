import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');
export const keyedHash = (pepper, value) => createHmac('sha256', pepper).update(String(value)).digest('hex');

export function safeEqualHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  return timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

export function normalizeEmail(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
  return normalized;
}

function encryptionKey(pepper) {
  return createHash('sha256').update(pepper).update('owner-totp-encryption-v1').digest();
}

export function encryptLocalSecret(pepper, plaintext) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(pepper), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}

export function decryptLocalSecret(pepper, encoded) {
  const [iv, tag, encrypted] = String(encoded).split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(pepper), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function totp(secret, nowMs = Date.now(), stepSeconds = 30) {
  const step = Math.floor(nowMs / 1000 / stepSeconds);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(secret, 'base64url')).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return { code: String(value).padStart(6, '0'), step };
}

export function verifyTotp(secret, candidate, nowMs, lastStep = -1) {
  if (!/^\d{6}$/.test(String(candidate))) return null;
  for (const offset of [-1, 0, 1]) {
    const shifted = nowMs + offset * 30_000;
    const generated = totp(secret, shifted);
    if (generated.step > lastStep && timingSafeEqual(Buffer.from(generated.code), Buffer.from(String(candidate)))) {
      return generated.step;
    }
  }
  return null;
}
