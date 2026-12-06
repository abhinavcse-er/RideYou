import { createHash, randomBytes } from 'node:crypto';

const KEY_PATTERN = /^RY[0-9A-F]{32}$/;

export function generateAccessKey() {
  const raw = randomBytes(16).toString('hex').toUpperCase();
  const groups = raw.match(/.{4}/g) || [];
  return 'RY-' + groups.join('-');
}

export function normalizeAccessKey(value) {
  const normalized = String(value || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  return KEY_PATTERN.test(normalized) ? normalized : null;
}

export function hashAccessKey(value) {
  const normalized = normalizeAccessKey(value);
  if (!normalized) return null;
  return createHash('sha256').update('rideyou-access-key-v1:' + normalized).digest('hex');
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}
