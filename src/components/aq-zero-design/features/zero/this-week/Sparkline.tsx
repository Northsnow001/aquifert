import { sparkPoints } from '@/components/aq-zero-design/lib/charts';
import type { ChangeTone } from '@/components/aq-zero-design/lib/format';
import { cn } from '@/components/aq-zero-design/lib/utils';

const STROKE: Record<ChangeTone, string> = { up: 'stroke-green', down: 'stroke-[#D14343]', flat: 'stroke-ink-subtle' };

/** 8-week price trend. */
export function Sparkline({ values, tone, label }: { values: number[]; tone: ChangeTone; label: string }) {
  return (
    <svg viewBox="0 0 96 40" className="h-10 w-24" role="img" aria-label={label}>
      <polyline points={sparkPoints(values)} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={cn(STROKE[tone])} />
    </svg>
  );
}
