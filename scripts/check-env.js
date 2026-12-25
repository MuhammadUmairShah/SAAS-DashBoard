// Usage: npm run check:env [-- expected-project-id]. Prints project IDs only, never keys.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolveAdminConfig } from '../server/firebaseAdmin.js';

const file = {};
for (const name of ['.env', '.env.local', '.env.development', '.env.development.local']) {
  if (existsSync(name)) Object.assign(file, parseEnv(readFileSync(name, 'utf8')));
}
const env = { ...file, ...process.env };
let ok = true;
for (const key of ['VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID', 'GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT']) {
  if (env[key] === undefined) continue;
  console.log(`${key} = ${/^[a-z0-9-]{4,30}$/.test(env[key]) ? env[key] : '(invalid format)'}`);
  if (process.env[key] !== undefined && file[key] !== undefined && process.env[key] !== file[key]) {
    console.log(`  WARNING: a system environment variable ${key} overrides your .env file.`);
    ok = false;
  }
}
const expected = process.argv[2];
try {
  const { projectId } = resolveAdminConfig(env);
  if (expected && projectId !== expected) throw new Error(`Expected project ${expected}, server uses ${projectId}.`);
  if (!env.VITE_FIREBASE_PROJECT_ID) throw new Error('VITE_FIREBASE_PROJECT_ID is missing.');
} catch (error) {
  console.log(`PROBLEM: ${error.message}`);
  ok = false;
}
console.log(ok ? 'Project configuration is consistent.' : 'Fix the items above, then restart the server.');
process.exitCode = ok ? 0 : 1;
