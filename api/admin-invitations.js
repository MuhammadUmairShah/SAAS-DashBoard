import { authorizeRequest } from '../server/authorization.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { createInvitation } from '../server/registration.js';
import { createApiHandler } from '../server/apiHandler.js';
export default createApiHandler({ name: 'admin-invitations', allowedRoles: ['admin'], authorize: authorizeRequest, execute: ({ body, user }) => createInvitation({ services: getAdminServices(), uid: user.uid, expiresInHours: body?.expiresInHours }) });
