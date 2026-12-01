import { cn } from '@/components/aq-zero-design/lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  valueClassName?: string;
  className?: string;
}

/** KPI card used on list pages. */
export function StatCard({ label, value, sub, valueClassName, className }: StatCardProps) {
  return (
    <div className={cn('rounded-card border border-line bg-white px-5 py-4', className)}>
      <p className="text-eyebrow uppercase text-ink-muted">{label}</p>
      <p className={cn('mt-1 text-[26px] font-extrabold leading-tight', valueClassName)}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-muted">{sub}</p> : null}
    </div>
  );
}
