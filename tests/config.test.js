import assert from 'node:assert/strict';
import test from 'node:test';

test('Firebase Admin Auth loads with the CommonJS-compatible jose override', async () => {
  const authModule = await import('firebase-admin/auth');
  assert.equal(typeof authModule.getAuth, 'function');
});
import { resolveAdminConfig } from '../server/firebaseAdmin.js';

const env = {
  VITE_FIREBASE_PROJECT_ID: 'demo-project',
  FIREBASE_PROJECT_ID: 'demo-project',
  FIREBASE_CLIENT_EMAIL: 'sdk@demo-project.iam.gserviceaccount.com',
  FIREBASE_PRIVATE_KEY: 'fixture',
};

test('server config must match the client project and service account', () => {
  assert.equal(resolveAdminConfig(env).projectId, 'demo-project');
  assert.throws(() => resolveAdminConfig({ ...env, FIREBASE_PROJECT_ID: 'other-project' }), /"other-project".*"demo-project"/);
  assert.throws(() => resolveAdminConfig({ ...env, FIREBASE_CLIENT_EMAIL: 'sdk@other.iam.gserviceaccount.com' }), /service account/);
  assert.throws(() => resolveAdminConfig({ ...env, FIREBASE_PROJECT_ID: 'SECRET value' }), error => !error.message.includes('SECRET'));
});
