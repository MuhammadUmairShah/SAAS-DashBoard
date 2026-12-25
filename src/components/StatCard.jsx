import { Card } from './ui';

export default function StatCard({ label, value, children }) {
  return (
    <Card className="max-sm:px-3" bodyClassName="flex items-end justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs text-muted sm:text-sm">{label}</p>
        <strong className="mt-1 block text-2xl font-semibold tabular-nums sm:text-3xl">{value}</strong>
      </div>
      {children}
    </Card>
  );
}
