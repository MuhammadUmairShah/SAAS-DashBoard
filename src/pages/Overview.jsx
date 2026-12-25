import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useRecords } from '../hooks/useRecords';
import { State, Card, Button } from '../components/ui';
import StatCard from '../components/StatCard';
import { countBy, lastDays, COLORS } from '../utils';

const tooltip = { background: 'var(--color-card)', border: '1px solid var(--color-line)', borderRadius: 10 };

const Spark = ({ days, field, color }) => {
  const max = Math.max(1, ...days.map(day => day[field]));
  return (
    <div className="hidden h-12 items-end gap-1 xl:flex" aria-hidden="true">
      {days.map(day => <i key={day.day} className={`w-1.5 rounded-sm ${color}`} style={{ height: `${8 + (92 * day[field]) / max}%` }} />)}
    </div>
  );
};

const summaryRow = 'flex w-full cursor-pointer items-center gap-4 rounded-xl bg-soft p-4 text-left hover:ring-1 hover:ring-emerald-500';

export default function Overview({ go, user }) {
  const logs = useRecords('security_logs', user);
  const alerts = useRecords('alerts', user);

  if (logs.loading || alerts.loading) return <State text="Loading overview…" />;
  if (logs.error || alerts.error) return <State text={logs.error || alerts.error} />;

  const count = status => alerts.data.filter(alert => alert.status === status).length;
  const open = alerts.data.filter(alert => alert.status !== 'Resolved');
  const total = alerts.data.length;
  const level = total ? Math.round((100 * open.length) / total) : 0;
  const days = lastDays(logs.data, 7);
  const types = countBy(logs.data, 'eventType').sort((a, b) => b.value - a.value);
  const top = types.slice(0, 4);
  const rest = types.slice(4).reduce((sum, type) => sum + type.value, 0);
  if (rest) top.push({ name: 'Other', value: rest });

  return (
    <>
      <section className="grid gap-2" aria-label="Summary">
      <div className="grid grid-cols-3 gap-2 sm:gap-5">
        <StatCard label="Active threats" value={count('Active')}><Spark days={days} field="threats" color="bg-chart-3" /></StatCard>
        <StatCard label="Security events" value={logs.data.length}><Spark days={days} field="events" color="bg-chart-2" /></StatCard>
        <StatCard label="Total scans" value={logs.data.filter(log => log.eventType === 'System Scan').length}><Spark days={days} field="scans" color="bg-chart-5" /></StatCard>
      </div>
        <p className="text-xs text-muted">Based on the latest 100 records.</p>
      </section>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Security threat level" subtitle="Share of alerts still unresolved" bodyClassName="grid content-center justify-items-center gap-2">
            <p className="text-5xl font-semibold tabular-nums">{total ? `${level}%` : '—'}</p>
            <svg viewBox="0 0 200 110" className="w-full max-w-52 fill-none stroke-28" aria-hidden="true">
              <path pathLength="100" d="M16 100A84 84 0 01184 100" className="stroke-soft" />
              <path pathLength="100" d="M16 100A84 84 0 01184 100" className="stroke-chart-2" strokeDasharray={`${level} 100`} />
            </svg>
        </Card>

        <Card title="Security health" subtitle="Alert resolution rate" bodyClassName="flex flex-col gap-2">
          <p className="text-5xl font-semibold tabular-nums">{total ? `${100 - level}%` : '—'}</p>
          {['Active', 'Investigating', 'Resolved'].map(status => (
            <div key={status} className="flex justify-between border-t border-line pt-2"><span>{status}</span><b>{count(status)}</b></div>
          ))}
          <Button className="mt-auto" onClick={() => go('Analytics')}>View details</Button>
        </Card>

        <Card title="Security events distribution" subtitle="By event type" className="md:col-span-2">
          {!top.length ? <p className="text-muted">No events yet.</p> : (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie isAnimationActive={false} data={top} dataKey="value" innerRadius={55} outerRadius={90} stroke="none">
                    {top.map((type, i) => <Cell key={type.name} fill={COLORS[i]} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltip} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="grid gap-3">
                {top.map((type, i) => (
                  <li className="flex items-center gap-2" key={type.name}>
                    <i className="size-2.5 flex-none rounded-full" style={{ background: COLORS[i] }} />
                    <span className="min-w-0 truncate">{type.name}</span>
                    <b className="ml-auto">{type.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
        <Card title="Security activity overview" bodyClassName="grid content-start gap-3">
          <button type="button" className={summaryRow} onClick={() => go('Security Logs')}>
            <b className="min-w-10 text-2xl text-brand">{days.reduce((sum, day) => sum + day.events, 0)}</b>
            <span>Events in the last 7 days<small className="block text-xs text-muted">Open security logs</small></span>
          </button>
          <button type="button" className={summaryRow} onClick={() => go('Alerts')}>
            <b className="min-w-10 text-2xl text-brand">{open.length}</b>
            <span>Unresolved alerts<small className="block text-xs text-muted">Open alert management</small></span>
          </button>
        </Card>

        <Card title="Recent security alerts" bodyClassName="grid content-start gap-2">
          {!total && <p className="text-muted">No alerts yet.</p>}
          {alerts.data.slice(0, 4).map(alert => (
            <button type="button" key={alert.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-soft" onClick={() => go('Alerts')}>
              <span className="min-w-0 break-words">{alert.title}</span>
              <b className="flex-none text-xs">{alert.severity}</b>
            </button>
          ))}
        </Card>
      </div>
    </>
  );
}
