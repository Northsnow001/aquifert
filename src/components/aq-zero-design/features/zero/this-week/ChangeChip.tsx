import { changeTone, formatChange } from '@/components/aq-zero-design/lib/format';
import { cn } from '@/components/aq-zero-design/lib/utils';

const TONE = { up: 'bg-green-soft text-green-text', down: 'bg-red-soft text-red-text', flat: 'bg-slate-soft text-ink-2' } as const;

/** Week-on-week change: green up, red down, grey unchanged. */
export function ChangeChip({ change, short = false, className, unknown = false }: { change: number; short?: boolean; className?: string; unknown?: boolean }) {
  if (unknown) return <span className={cn('inline-flex whitespace-nowrap rounded-full bg-slate-soft px-2.5 py-0.5 text-xs font-bold text-ink-2', className)}>No earlier price</span>;
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold', TONE[changeTone(change)], className)}>{formatChange(change, short)}</span>;
}
