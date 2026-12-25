import { useState } from 'react';
import { AreaChart, Area, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { Activity, ShieldAlert, BellRing, Flame } from 'lucide-react';
import { useRecords } from '../hooks/useRecords';
import { State, Card } from '../components/ui';
import { countBy, lastDays, COLORS } from '../utils';

const tooltip = { background: 'var(--color-card)', border: '1px solid var(--color-line)', borderRadius: 12, color: 'var(--color-ink)', boxShadow: '0 10px 30px rgb(0 0 0 / 0.12)', fontSize: 13 };
const tick = { fill: 'var(--color-muted)', fontSize: 12 };
const SEVERITY = { Critical: '#dc2626', High: '#ea580c', Medium: '#d97706', Low: '#059669' };
const STATUS = { Active: '#dc2626', Investigating: '#d97706', Resolved: '#059669' };

const ChartCard = ({ title, note, empty, children, className = '' }) => (
  <Card title={title} className={className}>
    <p className="mb-4 text-sm text-muted">{note}</p>
    {empty
      ? <div className="grid h-[260px] place-items-center rounded-xl border border-dashed border-line text-sm text-muted">No data yet. New records will appear here.</div>
      : <ResponsiveContainer width="100%" height={260}>{children}</ResponsiveContainer>}
  </Card>
);

// Recharts needs these as direct children, so this returns an array.
const axes = dataKey => [
  <CartesianGrid key="grid" stroke="var(--color-line)" strokeDasharray="4 4" vertical={false} />,
  <XAxis key="x" dataKey={dataKey} tick={tick} tickLine={false} axisLine={false} tickMargin={10} minTickGap={16} />,
  <YAxis key="y" allowDecimals={false} width={32} tick={tick} tickLine={false} axisLine={false} />,
];

const fade = (id, color) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={color} stopOpacity={0.3} />
    <stop offset="100%" stopColor={color} stopOpacity={0} />
  </linearGradient>
);

export default function Charts({ user }) {
  const logs = useRecords('security_logs', user);
  const alerts = useRecords('alerts', user);
  const [range, setRange] = useState(7);

  if (logs.loading || alerts.loading) return <State text="Loading analytics…" />;
  if (logs.error || alerts.error) return <State text={logs.error || alerts.error} />;

  const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = { isAnimationActive: animate, animationDuration: 600 };
  const days = lastDays(logs.data, range);
  const types = countBy(logs.data, 'eventType');
  const severity = Object.keys(SEVERITY).map(name => ({ name, value: logs.data.filter(log => log.severity === name).length }));
  const compare = Object.keys(STATUS).map(name => ({ name, value: alerts.data.filter(alert => alert.status === name).length }));
  const total = key => days.reduce((sum, day) => sum + (day[key] || 0), 0);
  const typeTotal = types.reduce((sum, type) => sum + type.value, 0);

  const stats = [
    ['Events', total('events'), `Last ${range} days`, Activity, 'bg-emerald-500/10 text-emerald-600'],
    ['Threats', total('threats'), `Last ${range} days`, ShieldAlert, 'bg-orange-500/10 text-orange-600'],
    ['Critical logs', severity[0].value, 'Latest 100 logs', Flame, 'bg-red-500/10 text-red-600'],
    ['Active alerts', compare[0].value, 'Latest 100 alerts', BellRing, 'bg-amber-500/10 text-amber-600'],
  ];

  const bars = (data, colors) => (
    <BarChart data={data}>
      {axes('name')}
      <Tooltip contentStyle={tooltip} cursor={{ fill: 'var(--color-line)', opacity: 0.35 }} />
      <Bar {...motion} dataKey="value" name="Count" radius={[8, 8, 0, 0]} maxBarSize={52}>
        {data.map(item => <Cell key={item.name} fill={colors[item.name]} />)}
      </Bar>
    </BarChart>
  );

  return (
    <div className="grid gap-4 sm:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Latest 100 records per collection. The date range applies to trends.</p>
        <div role="group" aria-label="Date range" className="inline-flex rounded-xl border border-line bg-card p-1">
          {[7, 14, 30].map(n => (
            <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${range === n ? 'bg-emerald-700 text-white' : 'text-muted hover:text-brand'}`}>
              {n} days
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {stats.map(([label, value, note, Icon, tone]) => (
          <div key={label} className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted">{label}</span>
              <span className={`grid size-9 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span>
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
            <p className="text-xs text-muted">{note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-2">
        <ChartCard title="Security activity" note="All events and scans per day" empty={!logs.data.length}>
          <AreaChart data={days}>
            <defs>{fade('events', COLORS[1])}{fade('scans', COLORS[4])}</defs>
            {axes('day')}
            <Tooltip contentStyle={tooltip} />
            <Legend iconType="circle" />
            <Area {...motion} type="monotone" dataKey="events" name="All events" stroke={COLORS[1]} strokeWidth={2.5} fill="url(#events)" />
            <Area {...motion} type="monotone" dataKey="scans" name="Scans" stroke={COLORS[4]} strokeWidth={2} fill="url(#scans)" />
          </AreaChart>
        </ChartCard>

        <ChartCard title="Threat trend" note="Critical and high severity per day" empty={!logs.data.length}>
          <AreaChart data={days}>
            <defs>{fade('threats', SEVERITY.Critical)}</defs>
            {axes('day')}
            <Tooltip contentStyle={tooltip} />
            <Area {...motion} type="monotone" dataKey="threats" name="Threats" stroke={SEVERITY.Critical} strokeWidth={2.5} fill="url(#threats)" />
          </AreaChart>
        </ChartCard>

        <ChartCard title="Threat distribution" note={`${typeTotal} logs grouped by event type`} empty={!types.length} className="xl:col-span-2">
          <PieChart>
            <Pie {...motion} data={types} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} paddingAngle={2} cornerRadius={4} stroke="none">
              {types.map((type, i) => <Cell key={type.name} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltip} />
            <Legend iconType="circle" />
          </PieChart>
        </ChartCard>

        <ChartCard title="Severity distribution" note="Logs by severity level" empty={!logs.data.length}>{bars(severity, SEVERITY)}</ChartCard>
        <ChartCard title="Alert status" note="Active, investigating and resolved" empty={!alerts.data.length}>{bars(compare, STATUS)}</ChartCard>
      </div>
    </div>
  );
}