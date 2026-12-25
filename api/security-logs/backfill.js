import { authorizeRequest } from '../../server/authorization.js';
import { getAdminServices } from '../../server/firebaseAdmin.js';
import { createSecurityLogBackfillApi } from '../../server/apiRoutes.js';
import { backfillSecurityLogTokens } from '../../server/securityLogBackfill.js';

export default createSecurityLogBackfillApi({
  authorize: authorizeRequest,
  backfill: body => backfillSecurityLogTokens(getAdminServices().db, body),
});
