import crypto from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { ApiError } from './apiError.js';
import { buildSecurityLogTokens } from './securityLogIndex.js';

const types = new Set(['PROFILE_NAME_UPDATED', 'PROFILE_EMAIL_UPDATED', 'PROFILE_UPDATED', 'LOGIN_SUCCESS', 'LOGOUT']);
export async function recordProfileEvent({ db, user, eventType, operationId }) {
  if (!types.has(eventType) || typeof operationId !== 'string' || operationId.length < 8 || operationId.length > 128) throw new ApiError(400, 'invalid-argument', 'Invalid profile event.');
  const id = crypto.createHash('sha256').update(`${user.uid}:${eventType}:${operationId}`).digest('hex');
  const ref = db.collection('security_logs').doc(`profile-${id}`);
  const existing = await ref.get();
  if (existing.exists) return { id: ref.id, duplicate: true };
  const description = eventType === 'PROFILE_NAME_UPDATED' ? 'User updated their profile name.' : eventType === 'PROFILE_EMAIL_UPDATED' ? 'User verified a new profile email address.' : eventType === 'LOGIN_SUCCESS' ? 'User successfully signed in.' : eventType === 'LOGOUT' ? 'User signed out.' : 'User updated their profile.';
  const value = { actorUid: user.uid, actorEmail: user.email || '', eventType, severity: 'Low', status: 'Resolved', description, sourceIP: '', timestamp: FieldValue.serverTimestamp(), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
  value.searchTokens = buildSecurityLogTokens(ref.id, value);
  await ref.create(value);
  return { id: ref.id, duplicate: false };
}
