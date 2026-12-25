import { useState } from 'react';
import { LineChart, Line, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { useRecords } from '../hooks/useRecords';
import { State, Card, Select } from '../components/ui';
import { countBy, lastDays, COLORS } from '../utils';

const tooltip = { background: 'var(--color-card)', border: '1px solid var(--color-line)', borderRadius: 10, color: 'var(--color-ink)' };
const tick = { fill: 'var(--color-muted)', fontSize: 12 };

const ChartCard = ({ title, empty, children, className = '' }) => (
  <Card title={title} className={className}>
    {empty
      ? <p className="text-muted">No data for this chart.</p>
      : <ResponsiveContainer width="100%" height={260}>{children}</ResponsiveContainer>}
  </Card>
);

// Recharts needs these as direct children, so this returns an array.
const axes = dataKey => [
  <CartesianGrid key="grid" stroke="var(--color-line)" vertical={false} />,
  <XAxis key="x" dataKey={dataKey} tick={tick} />,
  <YAxis key="y" allowDecimals={false} width={32} tick={tick} />,
  <Tooltip key="tip" contentStyle={tooltip} />,
];

const bars = data => (
  <BarChart data={data}>
    {axes('name')}
    <Bar isAnimationActive={false} dataKey="value" name="Count" fill={COLORS[1]} radius={[8, 8, 0, 0]} maxBarSize={56} />
  </BarChart>
);

export default function Charts({ user }) {
  const logs = useRecords('security_logs', user);
  const alerts = useRecords('alerts', user);
  const [range, setRange] = useState(7);

  if (logs.loading || alerts.loading) return <State text="Loading analytics…" />;
  if (logs.error || alerts.error) return <State text={logs.error || alerts.error} />;

  const days = lastDays(logs.data, range);
  const types = countBy(logs.data, 'eventType');
  const severity = ['Critical', 'High', 'Medium', 'Low'].map(name => ({ name, value: logs.data.filter(log => log.severity === name).length }));
  const compare = ['Active', 'Investigating', 'Resolved'].map(name => ({ name, value: alerts.data.filter(alert => alert.status === name).length }));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Select className="sm:w-44" aria-label="Date range" value={range} onChange={e => setRange(Number(e.target.value))}>
          {[7, 14, 30].map(n => <option key={n} value={n}>Last {n} days</option>)}
        </Select>
        <p className="text-xs text-muted">Latest 100 records per collection. The date range applies to trend charts.</p>
      </div>

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-2">
        <ChartCard title="Security activity over time" empty={!logs.data.length}>
          <LineChart data={days}>
            {axes('day')}
            <Legend />
            <Line isAnimationActive={false} dataKey="events" name="All events" stroke={COLORS[1]} strokeWidth={3} />
            <Line isAnimationActive={false} dataKey="scans" name="Scans" stroke={COLORS[4]} strokeWidth={2} />
          </LineChart>
        </ChartCard>

        <ChartCard title="Threat trend (critical and high)" empty={!logs.data.length}>
          <LineChart data={days}>
            {axes('day')}
            <Line isAnimationActive={false} dataKey="threats" name="Threats" stroke={COLORS[2]} strokeWidth={3} />
          </LineChart>
        </ChartCard>

        <ChartCard title="Threat distribution" empty={!types.length} className="xl:col-span-2">
          <PieChart>
            <Pie isAnimationActive={false} data={types} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} stroke="none">
              {types.map((type, i) => <Cell key={type.name} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltip} />
            <Legend />
          </PieChart>
        </ChartCard>

        <ChartCard title="Severity distribution" empty={!logs.data.length}>{bars(severity)}</ChartCard>
        <ChartCard title="Active vs resolved alerts" empty={!alerts.data.length}>{bars(compare)}</ChartCard>
      </div>
    </>
  );
}
