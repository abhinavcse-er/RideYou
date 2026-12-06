import test from 'node:test';
import assert from 'node:assert/strict';
import { canDriverTransitionTrip, isVerifiedActiveDriver } from '../src/modules/driver/driver.policy.js';

test('driver can only start an assigned trip and complete a started trip', () => {
  assert.equal(canDriverTransitionTrip('assigned', 'started'), true);
  assert.equal(canDriverTransitionTrip('started', 'completed'), true);
  for (const [from, to] of [
    ['requested', 'started'], ['quoted', 'started'], ['accepted', 'started'],
    ['assigned', 'completed'], ['completed', 'started'], ['started', 'cancelled'],
    ['cancelled', 'completed'],
  ]) assert.equal(canDriverTransitionTrip(from, to), false, from + ' -> ' + to);
});

test('driver access requires a linked profile, active flag and verified status', () => {
  const valid = { profile_id: 'profile-1', active: true, verification_status: 'verified' };
  assert.equal(isVerifiedActiveDriver(valid), true);
  assert.equal(isVerifiedActiveDriver({ ...valid, active: false }), false);
  assert.equal(isVerifiedActiveDriver({ ...valid, verification_status: 'pending' }), false);
  assert.equal(isVerifiedActiveDriver({ ...valid, profile_id: null }), false);
  assert.equal(isVerifiedActiveDriver(null), false);
});
