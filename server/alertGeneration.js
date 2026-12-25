import { FieldValue } from 'firebase-admin/firestore';

const alertable = new Set(['Critical', 'High']);
export async function ensureAlertForSecurityEvent(db, event) {
  if (!alertable.has(event.severity)) return null;
  const alerts = db.collection('alerts');
  const ref = alerts.doc(`security-${event.id}`);
  if (typeof ref.get !== 'function' || typeof ref.create !== 'function') return null;
  if ((await ref.get()).exists) return ref.id;
  await ref.create({
    sourceEventId: event.id,
    title: `${event.severity} security event: ${event.eventType}`,
    description: event.description || `${event.severity} security event detected.`,
    severity: event.severity,
    status: 'Active',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
