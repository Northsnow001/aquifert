import { ringDash } from '@/components/aq-zero-design/lib/charts';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface ProgressRingProps {
  pct: number;
  size?: number;
  stroke?: number;
  className?: string;
  colorClass?: string;
  label: string;
}

/** Circular completion ring with the percentage in the middle. */
export function ProgressRing({ pct, size = 72, stroke = 7, className, colorClass = 'stroke-green', label }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }} role="img" aria-label={`${label}: ${pct}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-line" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={ringDash(r, pct)} className={colorClass} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">{pct}%</span>
    </div>
  );
}
