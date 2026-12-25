import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { ApiError } from './apiError.js';

let services;

// Only well-formed project IDs are echoed, so a secret pasted into the wrong variable is never shown.
const shown = value => (/^[a-z0-9-]{4,30}$/.test(value) ? `"${value}"` : '(not a valid project ID)');
const fail = message => new ApiError(500, 'server-misconfigured', message);

export function resolveAdminConfig(env) {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const missing = Object.entries({ FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: privateKey })
    .filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw fail(`Missing server variables: ${missing.join(', ')}.`);

  const webProjectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (webProjectId && webProjectId !== projectId) {
    throw fail(`FIREBASE_PROJECT_ID is ${shown(projectId)} but VITE_FIREBASE_PROJECT_ID is ${shown(webProjectId)}.`);
  }
  if (!clientEmail.endsWith(`@${projectId}.iam.gserviceaccount.com`)) {
    throw fail(`FIREBASE_CLIENT_EMAIL is not a service account of project ${shown(projectId)}. Generate a new key in that project.`);
  }
  return { projectId, clientEmail, privateKey };
}

export function getAdminServices() {
  if (services) return services;

  const { projectId, clientEmail, privateKey } = resolveAdminConfig(process.env);
  let app = getApps().find(existing => existing.name === 'sentinelops-api');
  if (!app) {
    let credential;
    try {
      credential = cert({ projectId, clientEmail, privateKey });
    } catch {
      throw fail('FIREBASE_PRIVATE_KEY is not a valid private key. Copy the complete private_key value.');
    }
    app = initializeApp({ credential, projectId }, 'sentinelops-api');
  }

  services = { auth: getAuth(app), db: getFirestore(app) };
  return services;
}
