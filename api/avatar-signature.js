import { authorizeRequest } from '../server/authorization.js';
import { createAvatarSignature } from '../server/avatarSignature.js';
import { createAvatarSignatureApi } from '../server/apiRoutes.js';

export default createAvatarSignatureApi({
  authorize: authorizeRequest,
  sign: uid => createAvatarSignature(uid),
});
