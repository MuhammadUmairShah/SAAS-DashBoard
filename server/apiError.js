export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function mapFirebaseError(error) {
  const code = String(error?.code || '').toLowerCase();
  const message = String(error?.message || '');
  if ((code === '9' || code === 'failed-precondition') && /index/i.test(message)) {
    return new ApiError(503, 'missing-index', 'A required Firestore index is not deployed.');
  }
  if (code === '7' || code === 'permission-denied') {
    return new ApiError(503, 'server-misconfigured', 'The server service account is not authorized to access Firestore.');
  }
  if (code === '14' || code === 'unavailable') {
    return new ApiError(503, 'unavailable', 'Firestore is temporarily unavailable.');
  }
  return error;
}
