import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAccessKey, normalizeAccessKey, hashAccessKey } from '../src/modules/auth/access-key.js';

test('generated RideYou keys use the readable grouped format', () => {
  const key = generateAccessKey();
  assert.match(key, /^RY(?:-[0-9A-F]{4}){8}$/);
  assert.equal(key.length, 42);
});

test('key normalization accepts lowercase and missing separators', () => {
  const key = generateAccessKey();
  assert.equal(normalizeAccessKey(key.toLowerCase().replaceAll('-', ' ')), normalizeAccessKey(key));
});

test('key hashes are stable and invalid keys are rejected', () => {
  const key = generateAccessKey();
  assert.equal(hashAccessKey(key), hashAccessKey(key.toLowerCase()));
  assert.notEqual(hashAccessKey(key), hashAccessKey(generateAccessKey()));
  assert.equal(hashAccessKey('not-a-key'), null);
});
