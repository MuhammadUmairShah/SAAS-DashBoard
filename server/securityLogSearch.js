import { ApiError, mapFirebaseError } from './apiError.js';
import { normalizeSearchTokens } from './securityLogIndex.js';

const severities = new Set(['All', 'Critical', 'High', 'Medium', 'Low']);
const statuses = new Set(['All', 'Active', 'Investigating', 'Resolved']);
const eventTypes = new Set([
  'All',
  'Login Attempt',
  'Suspicious Activity',
  'Malware Detection',
  'Firewall Alert',
  'Unauthorized Access',
  'Network Anomaly',
  'System Scan',
  'PROFILE_NAME_UPDATED',
  'PROFILE_EMAIL_UPDATED',
  'PROFILE_UPDATED',
  'LOGIN_SUCCESS',
  'LOGOUT',
]);
const requestKeys = new Set(['search', 'pageSize', 'cursor', 'filters', 'startDate', 'endDate', 'tzOffset']);

function parseDate(value, label) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError(400, 'invalid-argument', `${label} must be a valid YYYY-MM-DD date.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, 'invalid-argument', `${label} must be a valid calendar date.`);
  }
  return value;
}

export function parseSearchInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid-argument', 'The request body must be a JSON object.');
  }
  for (const key of Object.keys(body)) {
    if (!requestKeys.has(key)) throw new ApiError(400, 'invalid-argument', `Unsupported search option: ${key}.`);
  }

  const search = body.search ?? '';
  if (typeof search !== 'string' || search.length > 100) {
    throw new ApiError(400, 'invalid-argument', 'Search text must be 100 characters or fewer.');
  }
  const pageSize = body.pageSize ?? 10;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new ApiError(400, 'invalid-argument', 'Page size must be an integer from 1 to 50.');
  }

  const filters = body.filters ?? {};
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
    throw new ApiError(400, 'invalid-argument', 'Filters must be a JSON object.');
  }
  for (const key of Object.keys(filters)) {
    if (!['severity', 'status', 'eventType'].includes(key) || typeof filters[key] !== 'string') {
      throw new ApiError(400, 'invalid-argument', 'One or more filters are invalid.');
    }
  }
  const normalizedFilters = {
    severity: filters.severity ?? 'All',
    status: filters.status ?? 'All',
    eventType: filters.eventType ?? 'All',
  };
  if (!severities.has(normalizedFilters.severity)
    || !statuses.has(normalizedFilters.status)
    || !eventTypes.has(normalizedFilters.eventType)) {
    throw new ApiError(400, 'invalid-argument', 'One or more filter values are not supported.');
  }

  const startDate = parseDate(body.startDate, 'Start date');
  const endDate = parseDate(body.endDate, 'End date');
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(400, 'invalid-argument', 'Start date must be on or before end date.');
  }

  const cursor = body.cursor ?? null;
  if (cursor !== null && (typeof cursor !== 'string' || !cursor.length || cursor.length > 1500 || cursor.includes('/'))) {
    throw new ApiError(400, 'invalid-argument', 'The page cursor is invalid.');
  }

  const tzOffset = body.tzOffset ?? 0;
  if (!Number.isInteger(tzOffset) || Math.abs(tzOffset) > 840) {
    throw new ApiError(400, 'invalid-argument', 'Time zone offset is invalid.');
  }

  return { search: search.trim(), pageSize, cursor, filters: normalizedFilters, startDate, endDate, ...(tzOffset && { tzOffset }) };
}

function dateToIso(value) {
  if (!value) return null;
  const date = typeof value.toDate === 'function' ? value.toDate() : value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toSecurityLogRecord(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    timestamp: dateToIso(data.timestamp),
    createdAt: dateToIso(data.createdAt),
    sourceIP: typeof data.sourceIP === 'string' ? data.sourceIP : '',
    severity: typeof data.severity === 'string' ? data.severity : '',
    eventType: typeof data.eventType === 'string' ? data.eventType : '',
    status: typeof data.status === 'string' ? data.status : '',
    description: typeof data.description === 'string' ? data.description : '',
  };
}

function recordMatchesTerms(record, terms) {
  if (!terms.length) return true;
  const searchable = [record.id, record.sourceIP, record.eventType, record.severity, record.status]
    .map(value => String(value || '').toLowerCase());
  return terms.every(term => searchable.some(value => value.includes(term)));
}

export async function searchSecurityLogs(db, input) {
  const terms = normalizeSearchTokens(input.search);
  if (input.search && !terms.length) return { records: [], nextCursor: null, hasMore: false };

  const collection = db.collection('security_logs');
  let query = collection;
  const { severity, status, eventType } = input.filters;
  if (severity !== 'All') query = query.where('severity', '==', severity);
  if (status !== 'All') query = query.where('status', '==', status);
  if (eventType !== 'All') query = query.where('eventType', '==', eventType);
  if (input.startDate) query = query.where('createdAt', '>=', new Date(Date.parse(`${input.startDate}T00:00:00.000Z`) + (input.tzOffset || 0) * 60000));
  if (input.endDate) query = query.where('createdAt', '<=', new Date(Date.parse(`${input.endDate}T23:59:59.999Z`) + (input.tzOffset || 0) * 60000));
  if (input.search) query = query.where('searchTokens', 'array-contains', terms[0]);
  query = query.orderBy('createdAt', 'desc');

  if (input.cursor) {
    const cursor = await collection.doc(input.cursor).get();
    if (!cursor.exists) throw new ApiError(400, 'invalid-argument', 'The page cursor does not exist.');
    query = query.startAfter(cursor);
  }

  const candidateLimit = Math.min(input.pageSize * 5, 250);
  let snapshot;
  try {
    snapshot = await query.limit(candidateLimit + 1).get();
  } catch (error) {
    const mapped = mapFirebaseError(error);
    if (mapped !== error) throw mapped;
    throw error;
  }

  const candidateDocs = snapshot.docs.slice(0, candidateLimit);
  const matches = candidateDocs
    .map(toSecurityLogRecord)
    .filter(record => recordMatchesTerms(record, terms));
  const records = matches.slice(0, input.pageSize);
  const hasMore = matches.length > input.pageSize || snapshot.docs.length > candidateLimit;
  const nextCursor = hasMore
    ? (matches.length > input.pageSize ? records.at(-1)?.id : candidateDocs.at(-1)?.id) || null
    : null;

  return { records, nextCursor, hasMore };
}
