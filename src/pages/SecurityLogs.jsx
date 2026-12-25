import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, RefreshCw, SearchX, FilterX, ChevronLeft, ChevronRight, CircleAlert, Copy, Check } from 'lucide-react';
import { searchSecurityLogs, subscribeRecords } from '../services/dataService';
import { createSecurityLogsCsv } from '../services/securityLogsCsv';
import { Modal, Badge, Button, Card, Field, Input, Select, SearchInput, Skeleton, DataTable } from '../components/ui';
import { db } from '../services/firebase';

const severities = ['Critical', 'High', 'Medium', 'Low'];
const statuses = ['Active', 'Investigating', 'Resolved'];
const events = ['Login Attempt', 'Suspicious Activity', 'Malware Detection', 'Firewall Alert', 'Unauthorized Access', 'Network Anomaly', 'System Scan', 'LOGIN_SUCCESS', 'LOGOUT', 'PROFILE_NAME_UPDATED', 'PROFILE_EMAIL_UPDATED', 'PROFILE_UPDATED'];
const initialFilters = { severity: 'All', status: 'All', event: 'All', start: '', end: '' };
const dateValue = value => value?.toDate ? value.toDate() : value ? new Date(value) : null;
const display = value => {
  const date = dateValue(value);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : '—';
};
const loadErrorMessage = error => {
  const code = String(error?.code || '').replace(/^functions\//, '').toLowerCase();
  const detail = String(error?.message || '').toLowerCase();
  if (code === 'unauthenticated') return 'Your session has expired. Sign in again to view security logs.';
  if (code === 'permission-denied') return 'You do not have permission to view security logs.';
  if (code === 'failed-precondition') {
    return /index/.test(detail)
      ? 'A required Firestore index is missing for this query. Ask an administrator to deploy the indexes.'
      : 'The Firestore query could not run. Check the Vercel function logs for details.';
  }
  if (code === 'missing-index') return 'A required Firestore index is not deployed. Ask an administrator to deploy the Firestore indexes.';
  if (code === 'not-found') return 'The Security Logs API route is not available on this deployment.';
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'network-request-failed') {
    return 'The Security Logs service could not be reached. Check your connection and try again.';
  }
  if (code === 'network-error') return 'The API could not be reached. Check your connection and try again.';
  if (code === 'server-misconfigured') return 'The Security Logs API is not configured. Contact your administrator.';
  if (code === 'invalid-argument') return 'The search or date filter is invalid. Check the values and try again.';
  if (code === 'internal') return 'The Security Logs API failed. Check its Vercel function logs.';
  return 'Unable to load security logs. Please try again.';
};
const loadErrorDetails = error => [
  error?.code ? `Code: ${error.code}` : '',
  error?.message ? `Message: ${error.message}` : String(error),
].filter(Boolean).join('\n');

const firstPages = new Map();

export default function SecurityLogs({ user }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState({ rows: [], cursor: null, hasMore: false });
  const [history, setHistory] = useState([null]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState('');
  const [selected, setSelected] = useState(null);
  const [copied, setCopied] = useState(false);
  const requestId = useRef(0);
  const realtimeReady = useRef(false);
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const invalid = Boolean(filters.start && filters.end && filters.start > filters.end);
  const activeCount = ['severity', 'status', 'event'].filter(key => filters[key] !== 'All').length + [filters.start, filters.end].filter(Boolean).length;
  const hasActiveCriteria = activeCount > 0 || Boolean(query.trim());

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);

  const criteria = useCallback(() => ({
    search: debouncedQuery,
    filters: { severity: filters.severity, status: filters.status, eventType: filters.event },
    startDate: filters.start || null,
    endDate: filters.end || null,
    tzOffset: new Date().getTimezoneOffset(),
  }), [filters, debouncedQuery]);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (cursor = null) => {
    const currentRequest = ++requestId.current;
    if (!db) {
      setLoading(false);
      setError('Firebase is not configured.');
      setErrorDetails('');
      return;
    }
    if (invalid) {
      setLoading(false);
      setError('Start date must be before end date.');
      setErrorDetails('');
      return;
    }

    const key = JSON.stringify([user?.uid, criteria()]);
    const cached = cursor ? null : firstPages.get(key);
    if (cached) setPage(cached);
    setLoading(!cached);
    setError('');
    setErrorDetails('');
    try {
      const result = await searchSecurityLogs({ ...criteria(), pageSize: 10, cursor });
      if (currentRequest !== requestId.current) return;
      const nextCursor = result.nextCursor || null;
      const fresh = {
        rows: result.records || [],
        cursor: nextCursor,
        hasMore: Boolean(result.hasMore && nextCursor),
      };
      if (!cursor) firstPages.set(key, fresh);
      setPage(fresh);
    } catch (requestError) {
      if (currentRequest !== requestId.current) return;
      setError(loadErrorMessage(requestError));
      setErrorDetails(import.meta.env.DEV ? loadErrorDetails(requestError) : '');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [invalid, criteria, user]);

  useEffect(() => {
    setHistory([null]);
    setPage({ rows: [], cursor: null, hasMore: false });
    load();
  }, [load]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    realtimeReady.current = false;
    return subscribeRecords('security_logs', () => {
      if (!realtimeReady.current) { realtimeReady.current = true; return; }
      firstPages.clear();
      load();
    }, () => {});
  }, [load, user?.uid]);

  const rows = useMemo(() => page.rows, [page.rows]);
  const clearFilters = () => setFilters(initialFilters);
  const updateFilter = (key, value) => setFilters(current => ({ ...current, [key]: value }));
  const next = () => {
    if (!page.cursor || !page.hasMore || loading) return;
    const cursor = page.cursor;
    setHistory(current => [...current, cursor]);
    load(cursor);
  };
  const previous = () => {
    if (history.length <= 1 || loading) return;
    const previousHistory = history.slice(0, -1);
    setHistory(previousHistory);
    load(previousHistory.at(-1) || null);
  };
  const exportCsv = async () => {
    setExporting(true);
    setNotice('');
    const all = [];
    let cursor = null;
    try {
      for (let i = 0; i < 40; i += 1) {
        const result = await searchSecurityLogs({ ...criteria(), pageSize: 50, cursor });
        all.push(...result.records);
        cursor = result.hasMore ? result.nextCursor : null;
        if (!cursor) break;
      }
    } catch (requestError) {
      setNotice(`Export failed. ${loadErrorMessage(requestError)}`);
      return;
    } finally {
      setExporting(false);
    }
    if (cursor) setNotice(`Export limit reached: the file holds the newest ${all.length} matches. Narrow the dates for the rest.`);
    if (!all.length) return;
    const blob = new Blob([createSecurityLogsCsv(all)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'security-logs.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const canPaginate = history.length > 1 || page.hasMore;

  const open = row => { setCopied(false); setSelected(row); };
  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(selected.id);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const columns = [
    { label: 'Event ID', render: row => <span className="block max-w-32 truncate font-mono text-xs text-muted" title={row.id}>{row.id}</span> },
    { label: 'Timestamp', render: row => <span className="whitespace-nowrap text-sm tabular-nums">{display(row.timestamp || row.createdAt)}</span> },
    { label: 'Source IP', render: row => <span className="rounded-md bg-soft px-2 py-1 font-mono text-xs">{row.sourceIP || '—'}</span> },
    { label: 'Severity', render: row => <Badge text={row.severity} /> },
    { label: 'Event type', render: row => <span className="font-medium">{row.eventType || '—'}</span> },
    { label: 'Status', render: row => <Badge text={row.status} /> },
    {
      label: 'Details',
      render: row => (
        <Button variant="ghost" icon aria-label={`View event ${row.id}`} onClick={() => open(row)}>
          <Eye size={16} />
        </Button>
      ),
    },
  ];

  const selects = [
    ['severity', 'Severity', 'All severities', severities],
    ['status', 'Status', 'All statuses', statuses],
    ['event', 'Event type', 'All event types', events],
  ];

  return (
    <div className="grid gap-4 sm:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">Search and investigate recorded security events.</p>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button className="flex-1 justify-center gap-2" onClick={exportCsv} disabled={loading || exporting || !rows.length}>
            <Download size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          <Button icon aria-label="Refresh security logs" onClick={() => load(history.at(-1) || null)} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {notice && (
        <p className="flex items-start gap-2 rounded-xl bg-orange-500/10 p-3 text-sm text-orange-700 dark:text-orange-400" role="status">
          <CircleAlert size={18} className="shrink-0" /> {notice}
        </p>
      )}

      <Card bodyClassName="grid content-start gap-4">
        <SearchInput label="Search security events" value={query} onChange={setQuery} />

        <div className="grid grid-cols-2 items-end gap-3 rounded-2xl bg-soft p-3 md:grid-cols-3 xl:grid-cols-5">
          {selects.map(([key, label, all, options]) => (
            <Field key={key} label={label}>
              <Select value={filters[key]} onChange={event => updateFilter(key, event.target.value)}>
                <option value="All">{all}</option>
                {options.map(value => <option key={value}>{value}</option>)}
              </Select>
            </Field>
          ))}
          <Field label="From">
            <Input type="date" value={filters.start} onChange={event => updateFilter('start', event.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={filters.end} onChange={event => updateFilter('end', event.target.value)} />
          </Field>
        </div>

        {activeCount > 0 && (
          <Button className="gap-2 justify-self-start" onClick={clearFilters}>
            <FilterX size={16} /> Clear filters ({activeCount})
          </Button>
        )}

        {loading ? (
          <Skeleton label="Loading security logs" />
        ) : error ? (
          <div className="rounded-xl bg-orange-500/10 p-4">
            <p className="flex items-start gap-2 text-orange-700 dark:text-orange-400" role="alert">
              <CircleAlert size={18} className="mt-0.5 shrink-0" /> {error}
            </p>
            {import.meta.env.DEV && errorDetails && (
              <details className="mt-2 text-xs text-muted">
                <summary className="cursor-pointer">Developer error details</summary>
                <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-line bg-page p-3">{errorDetails}</pre>
              </details>
            )}
          </div>
        ) : !rows.length ? (
          <div className="grid min-h-60 place-content-center justify-items-center gap-2 rounded-xl border border-dashed border-line p-6 text-center text-muted" role="status">
            <span className="grid size-14 place-items-center rounded-2xl bg-emerald-500/10 text-brand"><SearchX size={26} /></span>
            <h2 className="text-base font-semibold text-ink">No security logs found</h2>
            <p className="max-w-md text-sm">
              {page.hasMore
                ? 'No matching events were found in this batch. Continue to search the next batch or adjust your criteria.'
                : hasActiveCriteria
                  ? 'Try adjusting your search or filters to find security events.'
                  : 'Security events will appear here when they are recorded.'}
            </p>
          </div>
        ) : (
          <DataTable columns={columns} rows={rows} />
        )}

        {!loading && !error && (rows.length > 0 || page.hasMore) && (
          canPaginate ? (
            <nav className="flex items-center justify-between gap-3 border-t border-line pt-4" aria-label="Security log pagination">
              <Button className="gap-1" disabled={history.length <= 1} onClick={previous}><ChevronLeft size={16} /> Previous</Button>
              <span className="text-center text-xs text-muted">Page {history.length}, {rows.length} results</span>
              <Button className="gap-1" disabled={!page.hasMore} onClick={next}>Next <ChevronRight size={16} /></Button>
            </nav>
          ) : (
            <p className="border-t border-line pt-3 text-xs text-muted">{rows.length} security {rows.length === 1 ? 'event' : 'events'}</p>
          )
        )}
      </Card>

      {selected && (
        <Modal title="Event details" onClose={() => setSelected(null)}>
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge text={selected.severity} />
            <Badge text={selected.status} />
          </div>
          <p className="mb-4 rounded-xl bg-soft p-3">{selected.description || selected.eventType || 'No additional details available.'}</p>
          <dl>
            {[
              ['Event ID', selected.id],
              ['Time', display(selected.timestamp || selected.createdAt)],
              ['Source IP', selected.sourceIP || '—'],
              ['Severity', selected.severity || '—'],
              ['Status', selected.status || '—'],
            ].map(([label, value]) => (
              <div className="flex justify-between gap-3 border-t border-line py-2.5" key={label}>
                <dt className="text-muted">{label}</dt>
                <dd className="min-w-0 break-all text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <Button className="mt-3 w-full justify-center gap-2" onClick={copyId}>
            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy event ID</>}
          </Button>
        </Modal>
      )}
    </div>
  );
}