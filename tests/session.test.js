import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveUserProfile } from '../src/services/profileSession.js';

test('profile resolution waits for a UID and uses the authenticated UID', async () => {
  let requested;
  const profile = await resolveUserProfile({ uid: 'admin-1' }, async uid => {
    requested = uid;
    return { uid, role: 'admin' };
  });
  assert.equal(requested, 'admin-1');
  assert.equal(profile.role, 'admin');
});

test('profile resolution rejects missing UID and missing profile', async () => {
  await assert.rejects(() => resolveUserProfile({}, async () => null), /missing a user ID/);
  await assert.rejects(() => resolveUserProfile({ uid: 'analyst-1' }, async () => null), /profile could not be found/);
});

test('delayed profile responses remain associated with their requested account', async () => {
  const requests = [];
  const getProfile = uid => new Promise(resolve => {
    requests.push({ uid, resolve });
  });
  const adminRequest = resolveUserProfile({ uid: 'admin-1' }, getProfile);
  const analystRequest = resolveUserProfile({ uid: 'analyst-1' }, getProfile);
  requests[1].resolve({ uid: 'analyst-1', role: 'analyst' });
  requests[0].resolve({ uid: 'admin-1', role: 'admin' });
  const [admin, analyst] = await Promise.all([adminRequest, analystRequest]);
  assert.deepEqual(admin, { uid: 'admin-1', role: 'admin' });
  assert.deepEqual(analyst, { uid: 'analyst-1', role: 'analyst' });
});
