import { ApiError } from './apiError.js';
import { createApiHandler } from './apiHandler.js';
import { parseSearchInput } from './securityLogSearch.js';

export function createSecurityLogsApi({ authorize, search }) {
  return createApiHandler({
    name: 'security-logs',
    allowedRoles: ['admin', 'analyst'],
    authorize,
    execute: ({ body }) => search(parseSearchInput(body)),
  });
}

export function createAvatarSignatureApi({ authorize, sign }) {
  return createApiHandler({
    name: 'avatar-signature',
    allowedRoles: ['admin', 'analyst'],
    authorize,
    execute: ({ user }) => sign(user.uid),
  });
}

export function createUserRoleApi({ authorize, setRole }) {
  return createApiHandler({
    name: 'user-role',
    allowedRoles: ['admin'],
    authorize,
    execute: async ({ body, user }) => {
      if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).some(key => !['uid', 'role'].includes(key))) {
        throw new ApiError(400, 'invalid-argument', 'Provide only a target user ID and role.');
      }
      if (typeof body.uid !== 'string' || !body.uid.length || body.uid.length > 128 || body.uid.includes('/')) {
        throw new ApiError(400, 'invalid-argument', 'Target user ID is invalid.');
      }
      if (!['admin', 'analyst'].includes(body.role)) {
        throw new ApiError(400, 'invalid-argument', 'Role must be admin or analyst.');
      }
      if (body.uid === user.uid) {
        throw new ApiError(403, 'permission-denied', 'Administrators cannot change their own role.');
      }
      await setRole(body.uid, body.role);
      return { ok: true };
    },
  });
}

export function createRegistrationApi({ register }) {
  return createApiHandler({
    name: 'registration', allowedRoles: [], authorize: async () => null,
    execute: ({ body, request }) => register(body, request),
  });
}

export function createSecurityLogIngestApi({ authorize, ingest }) {
  return createApiHandler({
    name: 'security-log-ingest',
    allowedRoles: ['admin'],
    authorize,
    execute: ({ body }) => ingest(body),
  });
}

export function createSecurityLogBackfillApi({ authorize, backfill }) {
  return createApiHandler({
    name: 'security-log-backfill',
    allowedRoles: ['admin'],
    authorize,
    execute: ({ body }) => backfill(body),
  });
}
