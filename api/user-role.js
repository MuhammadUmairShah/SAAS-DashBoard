import { FieldValue } from 'firebase-admin/firestore';
import { authorizeRequest } from '../server/authorization.js';
import { getAdminServices } from '../server/firebaseAdmin.js';
import { createUserRoleApi } from '../server/apiRoutes.js';

export default createUserRoleApi({
  authorize: authorizeRequest,
  setRole: (uid, role) => getAdminServices().db.collection('users').doc(uid).update({
    role,
    updatedAt: FieldValue.serverTimestamp(),
  }),
});
