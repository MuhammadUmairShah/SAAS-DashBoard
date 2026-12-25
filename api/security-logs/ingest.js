import { authorizeRequest } from '../../server/authorization.js';
import { getAdminServices } from '../../server/firebaseAdmin.js';
import { createSecurityLogIngestApi } from '../../server/apiRoutes.js';
import { ingestSecurityLog } from '../../server/securityLogIngest.js';

export default createSecurityLogIngestApi({
  authorize: authorizeRequest,
  ingest: body => ingestSecurityLog(getAdminServices().db, body),
});
