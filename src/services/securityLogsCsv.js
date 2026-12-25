function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function csvTimestamp(value) {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

export function createSecurityLogsCsv(rows) {
  const header = ['id', 'timestamp', 'sourceIP', 'severity', 'eventType', 'status'];
  return [
    header,
    ...rows.map(row => [
      row.id,
      csvTimestamp(row.timestamp || row.createdAt),
      row.sourceIP,
      row.severity,
      row.eventType,
      row.status,
    ]),
  ].map(row => row.map(csvCell).join(',')).join('\n');
}
