import { ApiError } from './apiError.js';

const MAX_BODY_BYTES = 16 * 1024;

function configuredOrigins() {
  const values = (process.env.APP_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
  const origins = new Set();
  for (const value of values) {
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new ApiError(500, 'server-misconfigured', 'APP_ORIGINS must contain valid origin URLs.');
    }
    if (url.origin !== value || (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1')) {
      throw new ApiError(500, 'server-misconfigured', 'APP_ORIGINS must contain exact HTTPS origins (or local development origins).');
    }
    origins.add(value);
  }
  if (!origins.size) throw new ApiError(500, 'server-misconfigured', 'APP_ORIGINS is not configured.');
  return origins;
}

function setCors(request, response) {
  const origin = request.headers.origin;
  const origins = configuredOrigins();
  response.setHeader('Vary', 'Origin');
  if (origin && !origins.has(origin)) {
    throw new ApiError(403, 'origin-not-allowed', 'This application origin is not allowed.');
  }
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    response.setHeader('Access-Control-Max-Age', '600');
  }
}

function readBody(request) {
  const length = Number(request.headers['content-length'] || 0);
  if (length > MAX_BODY_BYTES) throw new ApiError(413, 'request-too-large', 'The API request is too large.');
  const body = request.body;
  if (body === undefined || body === null || body === '') return {};
  if (!String(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
    throw new ApiError(415, 'unsupported-media-type', 'The API accepts JSON requests only.');
  }
  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new ApiError(413, 'request-too-large', 'The API request is too large.');
    try {
      return JSON.parse(body.toString());
    } catch {
      throw new ApiError(400, 'invalid-argument', 'The request body must be valid JSON.');
    }
  }
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid-argument', 'The request body must be a JSON object.');
  }
  return body;
}

function sendJson(response, status, value) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(value));
}

export function createApiHandler({ name, allowedRoles, authorize, execute, methods = ['POST'] }) {
  return async function apiHandler(request, response) {
    try {
      setCors(request, response);
      if (request.method === 'OPTIONS') {
        if (!request.headers.origin) throw new ApiError(403, 'origin-not-allowed', 'A configured application origin is required.');
        response.statusCode = 204;
        response.end();
        return;
      }
      if (!methods.includes(request.method)) {
        response.setHeader('Allow', [...methods, 'OPTIONS'].join(', '));
        throw new ApiError(405, 'method-not-allowed', 'This HTTP method is not supported.');
      }
      const body = readBody(request);
      const user = await authorize(request, allowedRoles);
      const result = await execute({ request, user, body });
      sendJson(response, 200, result ?? {});
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const code = error instanceof ApiError ? error.code : 'internal';
      const message = error instanceof ApiError ? error.message : 'The API request failed unexpectedly.';
      if (!(error instanceof ApiError)) {
        console.error(`[api:${name}]`, { code: error?.code || 'unknown', message: error?.message || 'Unknown server error' });
      }
      if (!response.headersSent) sendJson(response, status, { error: { code, message } });
      else response.end();
    }
  };
}
