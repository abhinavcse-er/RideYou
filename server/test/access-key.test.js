import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAccessKey, normalizeAccessKey, hashAccessKey } from '../src/modules/auth/access-key.js';

test('generated RideYou keys are exactly six hexadecimal characters', () => {
  const key = generateAccessKey();
  assert.match(key, /^[0-9A-F]{6}$/);
  assert.equal(key.length, 6);
});

test('key normalization accepts lowercase hexadecimal characters', () => {
  const key = generateAccessKey();
  assert.equal(normalizeAccessKey(key.toLowerCase()), key);
});

test('key hashes are stable and invalid formats are rejected', () => {
  const key = generateAccessKey();
  assert.equal(hashAccessKey(key), hashAccessKey(key.toLowerCase()));
  assert.notEqual(hashAccessKey(key), hashAccessKey(generateAccessKey()));
  assert.equal(normalizeAccessKey('12345'), null);
  assert.equal(normalizeAccessKey('1234567'), null);
  assert.equal(normalizeAccessKey('12G45Z'), null);
  assert.equal(hashAccessKey('not-a-key'), null);
});
