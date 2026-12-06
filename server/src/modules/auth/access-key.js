import { createHash, randomBytes } from 'node:crypto';

const KEY_PATTERN = /^[0-9A-F]{6}$/;

export function generateAccessKey() {
  return randomBytes(3).toString('hex').toUpperCase();
}

export function normalizeAccessKey(value) {
  const normalized = String(value || '').trim().toUpperCase();
  return KEY_PATTERN.test(normalized) ? normalized : null;
}

export function hashAccessKey(value) {
  const normalized = normalizeAccessKey(value);
  if (!normalized) return null;
  return createHash('sha256').update('rideyou-access-key-v2:' + normalized).digest('hex');
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}
