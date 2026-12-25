import { authorizeRequest } from '../server/authorization.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { createSecurityLogsApi } from '../server/apiRoutes.js';
import { searchSecurityLogs } from '../server/securityLogSearch.js';

export default createSecurityLogsApi({
  authorize: authorizeRequest,
  search: input => searchSecurityLogs(getAdminServices().db, input),
});
