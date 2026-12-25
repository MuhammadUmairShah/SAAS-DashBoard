import { ApiError, mapFirebaseError } from './apiError.js';
import { getAdminServices } from './firebaseAdmin.js';

export function createAuthorizer(getServices) {
  return async function authorizeRequest(request, allowedRoles) {
    const authorization = request.headers.authorization || '';
    const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
    if (!match) throw new ApiError(401, 'unauthenticated', 'A Firebase ID token is required.');

    const { auth, db } = getServices();
    let decoded;
    try {
      decoded = await auth.verifyIdToken(match[1], true);
    } catch (error) {
      if ([
        'auth/argument-error',
        'auth/id-token-expired',
        'auth/id-token-revoked',
        'auth/invalid-id-token',
      ].includes(String(error?.code || ''))) {
        throw new ApiError(401, 'unauthenticated', 'The Firebase ID token is invalid or expired.');
      }
      if (error?.code === 'auth/insufficient-permission') {
        throw new ApiError(503, 'server-misconfigured', 'The server service account cannot verify Firebase sessions.');
      }
      throw error;
    }

    let userSnapshot;
    try {
      userSnapshot = await db.collection('users').doc(decoded.uid).get();
    } catch (error) {
      const mapped = mapFirebaseError(error);
      if (mapped !== error) throw mapped;
      throw error;
    }
    const role = userSnapshot.exists ? userSnapshot.data()?.role : null;
    const status = userSnapshot.exists ? userSnapshot.data()?.status : null;
    if (!userSnapshot.exists || !['admin', 'analyst'].includes(role) || (status && status !== 'active')) {
      throw new ApiError(403, 'permission-denied', 'This account is not authorized to use the API.');
    }
    if (!allowedRoles.includes(role)) {
      throw new ApiError(403, 'permission-denied', 'Your account does not have permission for this action.');
    }

    return { uid: decoded.uid, role, email: decoded.email || null };
  };
}

export const authorizeRequest = createAuthorizer(getAdminServices);
