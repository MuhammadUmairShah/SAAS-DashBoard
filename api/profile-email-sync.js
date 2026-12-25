import { authorizeRequest } from '../server/authorization.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { createApiHandler } from '../server/apiHandler.js';
import { recordProfileEvent } from '../server/profileEvents.js';
export default createApiHandler({ name: 'profile-email-sync', allowedRoles: ['admin', 'analyst'], authorize: authorizeRequest, execute: async ({ user, body }) => { const services=getAdminServices(); const account=await services.auth.getUser(user.uid); await services.db.collection('users').doc(user.uid).update({email:account.email,updatedAt:new Date()}); await recordProfileEvent({db:services.db,user,eventType:'PROFILE_EMAIL_UPDATED',operationId:body?.operationId||`${account.email}:${account.tokensValidAfterTime||''}`}); return {ok:true,email:account.email}; } });
