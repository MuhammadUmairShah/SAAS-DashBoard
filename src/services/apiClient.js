import { auth } from './firebase.js';

export class ApiClientError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
  }
}

export function createAuthenticatedApiClient({ getUser, fetcher, baseUrl = '' }) {
  return async function apiRequest(path, { method = 'POST', body, headers = {} } = {}) {
    const user = getUser();
    if (!user) throw new ApiClientError('unauthenticated', 'Sign in to continue.', 401);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let token;
      try {
        token = await user.getIdToken(attempt > 0);
      } catch (error) {
        if (error?.code === 'auth/network-request-failed') {
          throw new ApiClientError('network-error', 'Your session could not be refreshed because the network is unavailable.');
        }
        throw new ApiClientError('unauthenticated', 'Your session could not be refreshed. Sign in again.', 401);
      }

      let response;
      try {
        response = await fetcher(`${baseUrl}${path}`, {
          method,
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...headers,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        throw new ApiClientError('network-error', 'The API could not be reached. Check your connection and try again.');
      }

      const payload = await response.json().catch(() => null);
      if (response.status === 401 && attempt === 0) continue;
      if (!response.ok) {
        const statusCode = response.status === 404
          ? 'not-found'
          : response.status === 401
            ? 'unauthenticated'
            : response.status >= 500
              ? 'unavailable'
              : 'api-error';
        throw new ApiClientError(
          payload?.error?.code || statusCode,
          payload?.error?.message || (response.status >= 500
            ? 'The API is temporarily unavailable.'
            : 'The API request failed.'),
          response.status,
        );
      }
      return payload;
    }

    throw new ApiClientError('unauthenticated', 'Your session has expired. Sign in again.', 401);
  };
}

export const apiRequest = createAuthenticatedApiClient({
  getUser: () => auth?.currentUser || null,
  fetcher: (...args) => window.fetch(...args),
});
