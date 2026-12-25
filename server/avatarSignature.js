import { createHash } from 'node:crypto';
import { ApiError } from './apiError.js';

export function createAvatarSignature(uid, env = process.env, now = Date.now()) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(503, 'server-misconfigured', 'Cloudinary server credentials are not configured.');
  }

  const params = {
    allowed_formats: 'jpg,png,webp',
    max_file_size: '5242880',
    invalidate: 'true',
    overwrite: 'true',
    public_id: `sentinelops/avatars/${uid}`,
    timestamp: String(Math.floor(now / 1000)),
    transformation: 'c_fill,g_auto,w_512,h_512',
  };
  const toSign = Object.keys(params).sort().map(key => `${key}=${params[key]}`).join('&');
  const signature = createHash('sha1').update(toSign + apiSecret).digest('hex');
  return { cloudName, apiKey, params, signature };
}
