import { ApiError } from './apiError.js';
import { FieldValue } from 'firebase-admin/firestore';
import { buildSecurityLogTokens } from './securityLogIndex.js';
import { ensureAlertForSecurityEvent } from './alertGeneration.js';

const severities = new Set(['Critical', 'High', 'Medium', 'Low']);
const statuses = new Set(['Active', 'Investigating', 'Resolved']);
const eventTypes = new Set([
  'Login Attempt',
  'Suspicious Activity',
  'Malware Detection',
  'Firewall Alert',
  'Unauthorized Access',
  'Network Anomaly',
  'System Scan',
]);
const fields = new Set(['id', 'sourceIP', 'severity', 'eventType', 'status', 'description', 'timestamp']);

function validId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 1500 && !id.includes('/') && id !== '.' && id !== '..';
}

export async function ingestSecurityLog(db, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid-argument', 'The log body must be a JSON object.');
  }
  for (const key of Object.keys(body)) {
    if (!fields.has(key)) throw new ApiError(400, 'invalid-argument', `Unsupported log field: ${key}.`);
  }
  if (body.id !== undefined && !validId(body.id)) throw new ApiError(400, 'invalid-argument', 'Log ID is invalid.');
  if (!severities.has(body.severity)) throw new ApiError(400, 'invalid-argument', 'Severity is invalid.');
  if (!statuses.has(body.status)) throw new ApiError(400, 'invalid-argument', 'Status is invalid.');
  if (!eventTypes.has(body.eventType)) throw new ApiError(400, 'invalid-argument', 'Event type is invalid.');
  if (body.sourceIP !== undefined && (typeof body.sourceIP !== 'string' || body.sourceIP.length > 128)) {
    throw new ApiError(400, 'invalid-argument', 'Source IP is invalid.');
  }
  if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 10000)) {
    throw new ApiError(400, 'invalid-argument', 'Description must be 10,000 characters or fewer.');
  }
  let timestamp;
  if (body.timestamp !== undefined) {
    timestamp = new Date(body.timestamp);
    if (typeof body.timestamp !== 'string' || Number.isNaN(timestamp.getTime())) {
      throw new ApiError(400, 'invalid-argument', 'Timestamp must be a valid ISO date.');
    }
  }

  const collection = db.collection('security_logs');
  const reference = body.id ? collection.doc(body.id) : collection.doc();
  const current = body.id ? await reference.get() : null;
  const fieldsToWrite = {
    sourceIP: body.sourceIP || '',
    severity: body.severity,
    eventType: body.eventType,
    status: body.status,
    description: body.description || '',
    searchTokens: buildSecurityLogTokens(reference.id, body),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (!current?.exists) fieldsToWrite.createdAt = FieldValue.serverTimestamp();
  if (timestamp) fieldsToWrite.timestamp = timestamp;

  const values = Object.fromEntries(Object.entries(fieldsToWrite).filter(([, value]) => value !== undefined));
  await reference.set(values, { merge: true });
  await ensureAlertForSecurityEvent(db, { id: reference.id, ...body });
  return { id: reference.id, updated: Boolean(current?.exists) };
}
