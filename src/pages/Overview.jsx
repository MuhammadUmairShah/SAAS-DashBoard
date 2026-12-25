import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { ShieldAlert, Activity, ScanSearch, ChevronRight, ScrollText, BellRing, CircleCheck } from 'lucide-react';
import { useRecords } from '../hooks/useRecords';
import { State, Card, Button } from '../components/ui';
import { countBy, lastDays, COLORS } from '../utils';

const tooltip = { background: 'var(--color-card)', border: '1px solid var(--color-line)', borderRadius: 12, fontSize: 13, boxShadow: '0 10px 30px rgb(0 0 0 / 0.12)' };
const severityTone = {
  Critical: 'bg-red-500/10 text-red-600',
  High: 'bg-orange-500/10 text-orange-600',
  Medium: 'bg-amber-500/10 text-amber-600',
  Low: 'bg-emerald-500/10 text-emerald-600',
};
const statusDot = { Active: 'bg-red-500', Investigating: 'bg-amber-500', Resolved: 'bg-emerald-500' };
const rowButton = 'group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-emerald-600/50 hover:bg-soft focus-visible:outline-2';
const arrow = <ChevronRight size={18} className="ml-auto shrink-0 text-muted transition-transform group-hover:translate-x-1" />;

const Spark = ({ days, field, color }) => {
  const max = Math.max(1, ...days.map(day => day[field]));
  return (
    <div className="hidden h-12 items-end gap-1 sm:flex" aria-hidden="true">
      {days.map(day => <i key={day.day} className={`w-1.5 rounded-full ${color}`} style={{ height: `${8 + (92 * day[field]) / max}%` }} />)}
    </div>
  );
};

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
  const weekEvents = days.reduce((sum, day) => sum + day.events, 0);
  const types = countBy(logs.data, 'eventType').sort((a, b) => b.value - a.value);
  const top = types.slice(0, 4);
  const rest = types.slice(4).reduce((sum, type) => sum + type.value, 0);
  if (rest) top.push({ name: 'Other', value: rest });
  const typeTotal = top.reduce((sum, type) => sum + type.value, 0);

  const stats = [
    ['Active threats', count('Active'), ShieldAlert, 'bg-red-500/10 text-red-600', 'threats', 'bg-chart-3'],
    ['Security events', logs.data.length, Activity, 'bg-emerald-500/10 text-emerald-600', 'events', 'bg-chart-2'],
    ['Total scans', logs.data.filter(log => log.eventType === 'System Scan').length, ScanSearch, 'bg-sky-500/10 text-sky-600', 'scans', 'bg-chart-5'],
  ];

  return (
    <div className="grid gap-4 sm:gap-5">
      <section className="grid gap-2" aria-label="Summary">
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-5">
          {stats.map(([label, value, Icon, tone, field, color]) => (
            <div key={label} className="rounded-2xl border border-line bg-card p-4 transition-shadow hover:shadow-lg sm:p-5">
              <div className="flex items-center gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={20} /></span>
                <span className="text-sm font-medium text-muted">{label}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <p className="text-4xl font-semibold tabular-nums tracking-tight">{value}</p>
                <Spark days={days} field={field} color={color} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">Totals use the latest 100 records. Small bars show the last 7 days.</p>
      </section>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Security threat level" subtitle="Share of alerts still unresolved" bodyClassName="grid content-center justify-items-center">
          <svg viewBox="0 0 200 112" className="w-full max-w-60 fill-none" role="img" aria-label={total ? `${level}% of alerts unresolved` : 'No alerts yet'}>
            <path pathLength="100" d="M16 100A84 84 0 01184 100" strokeWidth="18" strokeLinecap="round" className="stroke-soft" />
            {level > 0 && (
              <path pathLength="100" d="M16 100A84 84 0 01184 100" strokeWidth="18" strokeLinecap="round" strokeDasharray={`${level} 100`}
                className={level > 60 ? 'stroke-red-500' : level > 30 ? 'stroke-amber-500' : 'stroke-emerald-500'} />
            )}
          </svg>
          <p className="-mt-10 text-4xl font-semibold tabular-nums">{total ? `${level}%` : '—'}</p>
          <p className="mt-3 text-sm text-muted">{open.length} of {total} alerts open</p>
        </Card>

        <Card title="Security health" subtitle="Alert resolution rate" bodyClassName="flex flex-col gap-3">
          <p className="text-4xl font-semibold tabular-nums">{total ? `${100 - level}%` : '—'}</p>
          {Object.keys(statusDot).map(status => (
            <div key={status} className="flex items-center gap-2 border-t border-line pt-3 text-sm">
              <i className={`size-2.5 rounded-full ${statusDot[status]}`} />{status}<b className="ml-auto tabular-nums">{count(status)}</b>
            </div>
          ))}
          <Button className="mt-auto" onClick={() => go('Analytics')}>View analytics</Button>
        </Card>

        <Card title="Security events distribution" subtitle="By event type" className="md:col-span-2">
          {!top.length ? <p className="text-muted">No events yet. New logs will appear here.</p> : (
            <div className="grid items-center gap-5 sm:grid-cols-2">
              <div className="relative">
                <ResponsiveContainer width="100%" height={210}>
                  <PieChart>
                    <Pie isAnimationActive={false} data={top} dataKey="value" innerRadius={66} outerRadius={94} paddingAngle={2} cornerRadius={4} stroke="none">
                      {top.map((type, i) => <Cell key={type.name} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltip} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                  <b className="text-3xl tabular-nums">{typeTotal}</b>
                  <span className="text-xs text-muted">events</span>
                </div>
              </div>
              <ul className="grid gap-3 text-sm">
                {top.map((type, i) => (
                  <li className="flex items-center gap-2" key={type.name}>
                    <i className="size-2.5 flex-none rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="min-w-0 truncate">{type.name}</span>
                    <b className="ml-auto tabular-nums">{type.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
        <Card title="Security activity overview" bodyClassName="grid content-start gap-3">
          {[
            [ScrollText, weekEvents, 'Events in the last 7 days', 'Open security logs', 'Security Logs'],
            [BellRing, open.length, 'Unresolved alerts', 'Open alert management', 'Alerts'],
          ].map(([Icon, value, label, hint, page]) => (
            <button type="button" key={page} className={rowButton} onClick={() => go(page)}>
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-brand"><Icon size={20} /></span>
              <b className="min-w-10 text-2xl tabular-nums">{value}</b>
              <span>{label}<small className="block text-xs text-muted">{hint}</small></span>
              {arrow}
            </button>
          ))}
        </Card>

        <Card title="Recent security alerts" bodyClassName="grid content-start gap-2">
          {!total && (
            <p className="flex items-center gap-2 text-muted"><CircleCheck size={18} className="text-emerald-600" /> No alerts yet.</p>
          )}
          {alerts.data.slice(0, 4).map(alert => (
            <button type="button" key={alert.id} className={rowButton} onClick={() => go('Alerts')}>
              <i className={`size-2.5 shrink-0 rounded-full ${statusDot[alert.status] || 'bg-slate-400'}`} title={alert.status} />
              <span className="min-w-0 break-words">{alert.title}</span>
              <span className={`ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${severityTone[alert.severity] || 'bg-slate-500/10 text-muted'}`}>{alert.severity}</span>
              <ChevronRight size={16} className="shrink-0 text-muted" />
            </button>
          ))}
        </Card>
      </div>
    </div>
  );
}