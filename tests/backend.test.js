import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { ApiError, mapFirebaseError } from '../server/apiError.js';
import { createAuthorizer } from '../server/authorization.js';
import { createAvatarSignature } from '../server/avatarSignature.js';
import { backfillSecurityLogTokens } from '../server/securityLogBackfill.js';
import { buildSecurityLogTokens } from '../server/securityLogIndex.js';
import { parseSearchInput, searchSecurityLogs } from '../server/securityLogSearch.js';
import { ingestSecurityLog } from '../server/securityLogIngest.js';
import { createSecurityLogsApi, createUserRoleApi } from '../server/apiRoutes.js';
import { createAuthenticatedApiClient } from '../src/services/apiClient.js';
import { createSecurityLogsCsv } from '../src/services/securityLogsCsv.js';

process.env.APP_ORIGINS = 'http://localhost:3000,https://sentinelops.example';

class MockResponse {
  constructor() {
    this.headers = {};
    this.statusCode = 200;
    this.headersSent = false;
    this.body = '';
  }

  setHeader(name, value) {
    this.headers[name.toLowerCase()] = value;
  }

  end(value = '') {
    this.body = value;
    this.headersSent = true;
  }

  json() {
    return this.body ? JSON.parse(this.body) : null;
  }
}

function request({ method = 'POST', origin = 'http://localhost:3000', authorization = 'Bearer test-token', body = {} } = {}) {
  return {
    method,
    headers: {
      origin,
      authorization,
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(JSON.stringify(body))),
    },
    body,
  };
}

function snapshot(id, data) {
  return {
    id,
    exists: true,
    data: () => data,
    ref: { id },
  };
}

function fakeSearchDb(records) {
  const calls = [];
  const collection = {
    where(field, operator, value) {
      calls.push(['where', field, operator, value]);
      return this;
    },
    orderBy(field, direction) {
      calls.push(['orderBy', field, direction]);
      return this;
    },
    limit(value) {
      this.pageLimit = value;
      calls.push(['limit', value]);
      return this;
    },
    startAfter(cursor) {
      this.cursor = cursor.id;
      calls.push(['startAfter', cursor.id]);
      return this;
    },
    doc(id) {
      const record = records.find(item => item.id === id);
      return { get: async () => record ? snapshot(id, record.data) : { exists: false } };
    },
    async get() {
      let selected = [...records];
      for (const [, field, operator, value] of calls.filter(call => call[0] === 'where')) {
        selected = selected.filter(record => {
          const current = record.data[field];
          if (operator === 'array-contains') return current?.includes(value);
          if (operator === '==') return current === value;
          if (operator === '>=') return current >= value;
          if (operator === '<=') return current <= value;
          return false;
        });
      }
      selected.sort((left, right) => right.data.createdAt - left.data.createdAt);
      if (this.cursor) {
        const index = selected.findIndex(record => record.id === this.cursor);
        selected = selected.slice(index + 1);
      }
      return { docs: selected.slice(0, this.pageLimit).map(record => snapshot(record.id, record.data)), size: Math.min(selected.length, this.pageLimit) };
    },
  };
  return { db: { collection: () => collection }, calls, collection };
}

test('security log input validates filters, dates, page size and cursor', () => {
  const parsed = parseSearchInput({
    search: '  suspicious activity ',
    pageSize: 10,
    cursor: 'doc-1',
    filters: { severity: 'High', status: 'Active', eventType: 'Login Attempt' },
    startDate: '2026-01-01',
    endDate: '2026-01-31',
  });
  assert.equal(parsed.search, 'suspicious activity');
  assert.equal(parsed.pageSize, 10);
  assert.equal(parsed.filters.severity, 'High');
  assert.throws(() => parseSearchInput({ startDate: '2026-02-30' }), /calendar date/);
  assert.throws(() => parseSearchInput({ startDate: '2026-02-02', endDate: '2026-02-01' }), /on or before/);
  assert.throws(() => parseSearchInput({ pageSize: 51 }), /Page size/);
  assert.throws(() => parseSearchInput({ filters: { role: 'admin' } }), /filters are invalid/);
  assert.throws(() => parseSearchInput({ cursor: 'bad/path' }), /cursor is invalid/);
});

test('search applies server filters and advances bounded cursor pages without duplicates', async () => {
  const data = [
    { id: 'log-1', data: { createdAt: new Date('2026-02-03'), searchTokens: ['login', 'attempt'], severity: 'High', status: 'Active', eventType: 'Login Attempt', sourceIP: '192.0.2.1', description: 'First', timestamp: new Date('2026-02-03') } },
    { id: 'log-2', data: { createdAt: new Date('2026-02-02'), searchTokens: ['login', 'attempt'], severity: 'High', status: 'Active', eventType: 'Login Attempt', sourceIP: '192.0.2.2', description: 'Second' } },
    { id: 'log-3', data: { createdAt: new Date('2026-02-01'), searchTokens: ['login'], severity: 'Low', status: 'Resolved', eventType: 'Login Attempt' } },
  ];
  const { db, calls } = fakeSearchDb(data);
  const input = parseSearchInput({ search: 'login attempt', pageSize: 1, filters: { severity: 'High', status: 'Active', eventType: 'Login Attempt' } });

  const first = await searchSecurityLogs(db, input);
  assert.deepEqual(first.records.map(record => record.id), ['log-1']);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextCursor, 'log-1');
  assert.equal(first.records[0].createdAt, '2026-02-03T00:00:00.000Z');
  assert.deepEqual(calls.filter(call => call[0] === 'where').map(call => call[1]), ['severity', 'status', 'eventType', 'searchTokens']);

  const second = await searchSecurityLogs(db, { ...input, cursor: first.nextCursor });
  assert.deepEqual(second.records.map(record => record.id), ['log-2']);
  assert.equal(second.hasMore, false);
  assert.equal(second.nextCursor, null);
});

test('pagination does not show a false next page when the candidate batch is exhausted', async () => {
  const records = Array.from({ length: 250 }, (_, index) => ({
    id: index < 50 ? `needle-record-${index}` : `other-record-${index}`,
    data: {
      createdAt: new Date(2026, 0, 1, 0, 0, 250 - index),
      searchTokens: ['needle'],
    },
  }));
  const { db } = fakeSearchDb(records);
  const result = await searchSecurityLogs(db, parseSearchInput({ search: 'needle', pageSize: 50 }));
  assert.equal(result.records.length, 50);
  assert.equal(result.hasMore, false);
  assert.equal(result.nextCursor, null);
});

test('date filters become inclusive UTC Firestore constraints', async () => {
  const { db, calls } = fakeSearchDb([]);
  await searchSecurityLogs(db, parseSearchInput({
    startDate: '2026-02-01',
    endDate: '2026-02-28',
  }));
  const dateFilters = calls.filter(call => call[0] === 'where' && call[1] === 'createdAt');
  assert.equal(dateFilters[0][2], '>=');
  assert.equal(dateFilters[0][3].toISOString(), '2026-02-01T00:00:00.000Z');
  assert.equal(dateFilters[1][2], '<=');
  assert.equal(dateFilters[1][3].toISOString(), '2026-02-28T23:59:59.999Z');
});

test('Firestore infrastructure errors map to useful non-sensitive API codes', () => {
  assert.equal(mapFirebaseError({ code: 'permission-denied' }).code, 'server-misconfigured');
  assert.equal(mapFirebaseError({ code: 'unavailable' }).code, 'unavailable');
  assert.equal(mapFirebaseError({ code: 'failed-precondition', message: 'query requires an index' }).code, 'missing-index');
});

test('authenticated API rejects missing token and enforces database roles', async () => {
  let tokenCheck;
  const services = {
    auth: { verifyIdToken: async (token, revoked) => { tokenCheck = [token, revoked]; return { uid: 'user-1', role: 'admin' }; } },
    db: { collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ role: 'analyst', status: 'active' }) }) }) }) },
  };
  const authorize = createAuthorizer(() => services);
  await assert.rejects(() => authorize(request({ authorization: '' }), ['analyst']), { code: 'unauthenticated' });
  await assert.rejects(() => authorize(request(), ['admin']), { code: 'permission-denied' });
  assert.deepEqual(tokenCheck, ['test-token', true]);

  services.db.collection = () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ role: 'admin', status: 'active' }) }) }) });
  assert.deepEqual(await authorize(request(), ['admin']), { uid: 'user-1', role: 'admin', email: null });
});

test('API handler restricts origins and exposes only authorized JSON results', async () => {
  let executed = false;
  const handler = createSecurityLogsApi({
    authorize: async (_request, roles) => {
      assert.deepEqual(roles, ['admin', 'analyst']);
      return { uid: 'analyst-1', role: 'analyst' };
    },
    search: async input => {
      executed = true;
      assert.equal(input.filters.severity, 'High');
      return { records: [{ id: 'fixture-1' }], nextCursor: null, hasMore: false };
    },
  });

  const deniedResponse = new MockResponse();
  await handler(request({ origin: 'https://attacker.example' }), deniedResponse);
  assert.equal(deniedResponse.statusCode, 403);
  assert.equal(executed, false);

  const response = new MockResponse();
  await handler(request({ body: { filters: { severity: 'High' } } }), response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:3000');
  assert.deepEqual(response.json(), { records: [{ id: 'fixture-1' }], nextCursor: null, hasMore: false });
});

test('role changes require an administrator resolved by the server, not a posted role', async () => {
  let updated = false;
  const handler = createUserRoleApi({
    authorize: async (_request, roles) => {
      assert.deepEqual(roles, ['admin']);
      throw new ApiError(403, 'permission-denied', 'role denied');
    },
    setRole: async () => { updated = true; },
  });
  const response = new MockResponse();
  await handler(request({ body: { uid: 'other-user', role: 'admin', callerRole: 'admin' } }), response);
  assert.equal(response.statusCode, 403);
  assert.equal(updated, false);
  assert.equal(response.json().error.code, 'permission-denied');
});

test('administrators cannot change their own role through the role API', async () => {
  let updated = false;
  const handler = createUserRoleApi({
    authorize: async () => ({ uid: 'admin-1', role: 'admin' }),
    setRole: async () => { updated = true; },
  });
  const response = new MockResponse();
  await handler(request({ body: { uid: 'admin-1', role: 'analyst' } }), response);
  assert.equal(response.statusCode, 403);
  assert.equal(updated, false);
  assert.equal(response.json().error.code, 'permission-denied');
});

test('search returns a real empty response shape when the queried collection is empty', async () => {
  const { db } = fakeSearchDb([]);
  const result = await searchSecurityLogs(db, parseSearchInput({}));
  assert.deepEqual(result, { records: [], nextCursor: null, hasMore: false });
});

test('API client refreshes an expired Firebase token once and sends it as a bearer token', async () => {
  const tokenCalls = [];
  const requests = [];
  const client = createAuthenticatedApiClient({
    getUser: () => ({ getIdToken: async force => { tokenCalls.push(force); return `token-${tokenCalls.length}`; } }),
    fetcher: async (_url, options) => {
      requests.push(options);
      if (requests.length === 1) return { status: 401, ok: false, json: async () => ({ error: { code: 'unauthenticated' } }) };
      return { status: 200, ok: true, json: async () => ({ records: [] }) };
    },
  });

  assert.deepEqual(await client('/api/security-logs', { body: { search: 'login' } }), { records: [] });
  assert.deepEqual(tokenCalls, [false, true]);
  assert.equal(requests[0].headers.Authorization, 'Bearer token-1');
  assert.equal(requests[1].headers.Authorization, 'Bearer token-2');
  assert.equal(requests[1].credentials, undefined);
});

test('API client maps non-JSON server failures to a service-unavailable error', async () => {
  const client = createAuthenticatedApiClient({
    getUser: () => ({ getIdToken: async () => 'token' }),
    fetcher: async () => ({ status: 503, ok: false, json: async () => { throw new Error('not JSON'); } }),
  });
  await assert.rejects(() => client('/api/security-logs'), { code: 'unavailable', status: 503 });
});

test('search token normalization is shared by indexing and write-through ingest', async () => {
  const tokens = buildSecurityLogTokens('Log-1', {
    sourceIP: '192.0.2.1', eventType: 'Login Attempt', severity: 'High', status: 'Active',
  });
  for (const token of ['log-1', '192.0.2.1', '192.0', 'log', 'atte', 'high']) assert.ok(tokens.includes(token), token);

  let written;
  const db = {
    collection: () => ({
      doc: id => ({
        id: id || 'auto-id',
        set: async (value, options) => { written = { value, options }; },
      }),
    }),
  };
  const result = await ingestSecurityLog(db, {
    severity: 'High',
    eventType: 'Login Attempt',
    status: 'Active',
    sourceIP: '192.0.2.1',
  });
  assert.equal(result.id, 'auto-id');
  assert.deepEqual(written.value.searchTokens, buildSecurityLogTokens('auto-id', { severity: 'High', eventType: 'Login Attempt', status: 'Active', sourceIP: '192.0.2.1' }));
  assert.equal(written.options.merge, true);
  await assert.rejects(() => ingestSecurityLog(db, { severity: 'High', eventType: 'Login Attempt', status: 'Active', role: 'admin' }), /Unsupported log field/);
});

test('backfill requires explicit admin request confirmation and supports dry-run batches', async () => {
  let committed = false;
  const record = {
    id: 'log-1',
    data: () => ({ sourceIP: '192.0.2.1', eventType: 'Login Attempt', severity: 'High', status: 'Active' }),
    ref: { id: 'log-1' },
  };
  const collection = {
    orderBy: () => collection,
    limit: () => collection,
    get: async () => ({ docs: [record] }),
    doc: () => ({ get: async () => ({ exists: false }) }),
  };
  const db = {
    collection: () => collection,
    batch: () => ({
      update: () => {},
      commit: async () => { committed = true; },
    }),
  };

  const preview = await backfillSecurityLogTokens(db, { dryRun: true, limit: 1 });
  assert.deepEqual(preview, { dryRun: true, examined: 1, wouldUpdate: 1, updated: 0, nextCursor: null, hasMore: false });
  assert.equal(committed, false);
  await assert.rejects(() => backfillSecurityLogTokens(db, { dryRun: false, limit: 1 }), /confirmation/);
});

test('avatar signature is scoped to the verified user ID', () => {
  const env = { CLOUDINARY_CLOUD_NAME: 'cloud', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' };
  const result = createAvatarSignature('verified-uid', env, 1700000000000);
  assert.equal(result.params.public_id, 'sentinelops/avatars/verified-uid');
  assert.equal(result.params.max_file_size, '5242880');
  const payload = Object.keys(result.params).filter(key => key !== 'max_file_size').sort().map(key => `${key}=${result.params[key]}`).join('&');
  assert.equal(payload, 'allowed_formats=jpg,png,webp&invalidate=true&overwrite=true&public_id=sentinelops/avatars/verified-uid&timestamp=1700000000&transformation=c_fill,g_auto,w_512,h_512');
  assert.equal(result.signature, createHash('sha1').update(payload + env.CLOUDINARY_API_SECRET).digest('hex'));
});

test('CSV export quotes fields and neutralizes spreadsheet formulas', () => {
  const csv = createSecurityLogsCsv([{
    id: '=1+1',
    timestamp: '2026-02-03T00:00:00.000Z',
    sourceIP: '192.0.2.1',
    severity: 'High',
    eventType: 'Login "Attempt"',
    status: 'Active',
  }]);
  assert.match(csv, /"'=1\+1"/);
  assert.match(csv, /"Login ""Attempt"""/);
});

test('date filters follow the viewer time zone', () => {
  assert.equal(parseSearchInput({ tzOffset: -300 }).tzOffset, -300);
  assert.throws(() => parseSearchInput({ tzOffset: 5000 }));
});
