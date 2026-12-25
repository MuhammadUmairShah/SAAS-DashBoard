import crypto from 'node:crypto';
import { ApiError } from './apiError.js';

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const clean = value => typeof value === 'string' ? value.trim() : '';

export async function registerAccount({ body, request, services }) {
  const authorization = request.headers.authorization || '';
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
  if (!match) throw new ApiError(401, 'unauthenticated', 'A Firebase ID token is required.');
  let token;
  try { token = await services.auth.verifyIdToken(match[1]); }
  catch { throw new ApiError(401, 'unauthenticated', 'The Firebase session is invalid.'); }
  const fullName = clean(body?.fullName);
  const role = clean(body?.role).toLowerCase();
  const invitation = clean(body?.invitation);
  if (!fullName || fullName.length > 120 || !['analyst', 'admin'].includes(role)) {
    throw new ApiError(400, 'invalid-argument', 'A valid name and role are required.');
  }
  if (token.email && body?.email && token.email.toLowerCase() !== clean(body.email).toLowerCase()) {
    throw new ApiError(400, 'invalid-argument', 'Registration email does not match the signed-in account.');
  }
  const ref = services.db.collection('users').doc(token.uid);
  if ((await ref.get()).exists) throw new ApiError(409, 'already-registered', 'This account already has a profile.');
  let inviteRef;
  if (role === 'admin') {
    if (!invitation) throw new ApiError(403, 'invitation-required', 'An Admin invitation is required.');
    inviteRef = services.db.collection('admin_invites').doc(hash(invitation));
    const invite = await inviteRef.get();
    const data = invite.data();
    if (!invite.exists || data.revoked || data.usedAt || !data.expiresAt || data.expiresAt.toMillis() <= Date.now()) {
      throw new ApiError(403, 'invalid-invitation', 'This Admin invitation is invalid, expired, or already used.');
    }
  }
  const now = new Date();
  const batch = services.db.batch();
  batch.set(ref, { uid: token.uid, fullName, email: token.email || clean(body.email), role, status: 'active', createdAt: now, updatedAt: now });
  if (inviteRef) batch.update(inviteRef, { usedAt: now, usedBy: token.uid });
  await batch.commit();
  return { ok: true, role };
}

export async function createInvitation({ services, uid, expiresInHours = 72 }) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + Math.min(Math.max(Number(expiresInHours) || 72, 1), 720) * 3600000);
  await services.db.collection('admin_invites').doc(hash(token)).set({ createdBy: uid, createdAt: new Date(), expiresAt, revoked: false });
  return { code: token, expiresAt: expiresAt.toISOString() };
}
