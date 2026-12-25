export function normalizeSearchTokens(value) {
  return String(value || '').toLowerCase().split(/[^a-z0-9.:-]+/).filter(Boolean).slice(0, 40);
}

// Prefixes let partial input such as "192.168" or "malw" match.
function prefixes(token) {
  return token.length < 3 ? [token] : Array.from({ length: token.length - 1 }, (_, i) => token.slice(0, i + 2));
}

export function buildSecurityLogTokens(id, data) {
  return [...new Set([
    id,
    data.sourceIP,
    data.eventType,
    data.severity,
    data.status,
  ].flatMap(normalizeSearchTokens).flatMap(prefixes))];
}

export function sameTokens(left, right) {
  return Array.isArray(left) && left.length === right.length && left.every((token, index) => token === right[index]);
}
