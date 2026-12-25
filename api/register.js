import { createApiHandler } from '../server/apiHandler.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { registerAccount } from '../server/registration.js';
export default createApiHandler({ name: 'registration', allowedRoles: [], authorize: async () => null, execute: ({ body, request }) => registerAccount({ body, request, services: getAdminServices() }) });
