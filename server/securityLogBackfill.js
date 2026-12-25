import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { ApiError } from './apiError.js';
import { buildSecurityLogTokens, sameTokens } from './securityLogIndex.js';

const MAX_BATCH_SIZE = 100;
const CONFIRMATION = 'RUN_SECURITY_LOG_TOKEN_BACKFILL';

export async function backfillSecurityLogTokens(db, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid-argument', 'The backfill request must be a JSON object.');
  }
  if (Object.keys(body).some(key => !['dryRun', 'limit', 'cursor', 'confirmation'].includes(key))) {
    throw new ApiError(400, 'invalid-argument', 'The backfill request contains unsupported fields.');
  }
  if (typeof body.dryRun !== 'boolean') {
    throw new ApiError(400, 'invalid-argument', 'dryRun must be explicitly true or false.');
  }
  const limit = body.limit ?? MAX_BATCH_SIZE;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_BATCH_SIZE) {
    throw new ApiError(400, 'invalid-argument', 'Backfill limit must be from 1 to 100 documents.');
  }
  if (body.cursor !== undefined && body.cursor !== null
    && (typeof body.cursor !== 'string' || !body.cursor.length || body.cursor.includes('/'))) {
    throw new ApiError(400, 'invalid-argument', 'The backfill cursor is invalid.');
  }
  if (!body.dryRun && body.confirmation !== CONFIRMATION) {
    throw new ApiError(400, 'confirmation-required', `Set confirmation to ${CONFIRMATION} to write tokens.`);
  }

  const collection = db.collection('security_logs');
  let query = collection.orderBy(FieldPath.documentId()).limit(limit + 1);
  if (body.cursor) {
    const cursor = await collection.doc(body.cursor).get();
    if (!cursor.exists) throw new ApiError(400, 'invalid-argument', 'The backfill cursor does not exist.');
    query = query.startAfter(cursor);
  }
  const snapshot = await query.get();
  const documents = snapshot.docs.slice(0, limit);
  const changes = documents
    .map(document => ({ document, tokens: buildSecurityLogTokens(document.id, document.data()) }))
    .filter(({ document, tokens }) => !sameTokens(document.data().searchTokens, tokens));

  if (!body.dryRun && changes.length) {
    const batch = db.batch();
    for (const { document, tokens } of changes) {
      batch.update(document.ref, { searchTokens: tokens, updatedAt: FieldValue.serverTimestamp() });
    }
    await batch.commit();
  }

  const hasMore = snapshot.docs.length > limit;
  return {
    dryRun: body.dryRun,
    examined: documents.length,
    wouldUpdate: changes.length,
    updated: body.dryRun ? 0 : changes.length,
    nextCursor: hasMore ? documents.at(-1)?.id || null : null,
    hasMore,
  };
}
