import { authorizeRequest } from '../server/authorization.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { createApiHandler } from '../server/apiHandler.js';
import { recordProfileEvent } from '../server/profileEvents.js';
export default createApiHandler({ name: 'profile-event', allowedRoles: ['admin', 'analyst'], authorize: authorizeRequest, execute: ({ body, user }) => recordProfileEvent({ db: getAdminServices().db, user, eventType: body?.eventType, operationId: body?.operationId }) });
