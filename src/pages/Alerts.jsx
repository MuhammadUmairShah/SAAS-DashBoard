import { useState } from 'react';
import { useRecords } from '../hooks/useRecords';
import { updateAlert } from '../services/dataService';
import { Modal, Badge, Button, Card, Select, SearchInput, Skeleton, DataTable } from '../components/ui';
import StatCard from '../components/StatCard';
import { displayDate } from '../utils';

const severities = ['Critical', 'High', 'Medium', 'Low'];
const statuses = ['Active', 'Investigating', 'Resolved'];

export default function Alerts({ user, onChanged }) {
  const alerts = useRecords('alerts', user);
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('All');
  const [status, setStatus] = useState('All');
  const [pending, setPending] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rows = alerts.data.filter(alert =>
    `${alert.title} ${alert.description}`.toLowerCase().includes(query.toLowerCase())
    && (severity === 'All' || alert.severity === severity)
    && (status === 'All' || alert.status === status));

  const closeConfirm = () => { setPending(null); setError(''); };

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await updateAlert(pending.alert.id, { status: pending.next }, user);
      setPending(null);
      await alerts.reload();
      onChanged?.();
    } catch (e) {
      setError(e.message || 'Unable to update alert.');
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      label: 'Alert',
      render: alert => (
        <div>
          <button type="button" className="cursor-pointer text-left font-semibold text-brand hover:underline" onClick={() => setDetail(alert)}>{alert.title}</button>
          <small className="block text-xs text-muted">{displayDate(alert.createdAt)}</small>
        </div>
      ),
    },
    { label: 'Severity', render: alert => <Badge text={alert.severity} /> },
    { label: 'Status', render: alert => <Badge text={alert.status} /> },
    {
      label: 'Actions',
      render: alert => alert.status === 'Resolved' ? '—' : (
        <div className="flex flex-wrap justify-end gap-2 xl:justify-start">
          {alert.status !== 'Investigating' && <Button onClick={() => setPending({ alert, next: 'Investigating' })}>Investigate</Button>}
          <Button variant="primary" onClick={() => setPending({ alert, next: 'Resolved' })}>Resolve</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:gap-5">
        {statuses.map(name => (
          <StatCard key={name} label={name} value={alerts.loading ? '…' : alerts.data.filter(alert => alert.status === name).length} />
        ))}
      </div>

      <Card bodyClassName="grid content-start gap-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
          <SearchInput label="Search alerts" value={query} onChange={setQuery} className="col-span-2 md:col-span-1" />
          <Select aria-label="Severity" value={severity} onChange={e => setSeverity(e.target.value)}>
            <option value="All">All severities</option>
            {severities.map(value => <option key={value}>{value}</option>)}
          </Select>
          <Select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="All">All statuses</option>
            {statuses.map(value => <option key={value}>{value}</option>)}
          </Select>
        </div>

        {alerts.loading ? <Skeleton label="Loading alerts" />
          : alerts.error ? <p className="text-orange-700 dark:text-orange-400">{alerts.error}</p>
          : !rows.length ? <p className="py-10 text-center text-muted">No alerts found.</p>
          : <DataTable columns={columns} rows={rows} />}
      </Card>

      {detail && (
        <Modal title={detail.title} onClose={() => setDetail(null)}>
          <p className="break-words">{detail.description}</p>
          <p className="mt-3 text-xs text-muted">{detail.severity}, {detail.status}, {displayDate(detail.createdAt)}</p>
        </Modal>
      )}

      {pending && (
        <Modal title={`Mark as ${pending.next.toLowerCase()}?`} onClose={closeConfirm}>
          <p>{pending.alert.title}</p>
          {error && <p className="mt-3 text-orange-700 dark:text-orange-400" role="alert">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={closeConfirm}>Cancel</Button>
            <Button variant="primary" disabled={busy} onClick={confirm}>{busy ? 'Saving…' : 'Confirm'}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
