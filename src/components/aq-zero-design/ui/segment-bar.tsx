import { cn } from '@/components/aq-zero-design/lib/utils';

interface SegmentBarProps {
  total: number;
  /** Number of completed segments. */
  done: number;
  /** Highlight the segment after the completed ones as "current". */
  showCurrent?: boolean;
  doneClass?: string;
  className?: string;
  label?: string;
}

/** Thin multi-segment progress bar used for stages, certificate steps and trade progress. */
export function SegmentBar({ total, done, showCurrent = true, doneClass = 'bg-green', className, label }: SegmentBarProps) {
  return (
    <div className={cn('flex gap-[3px]', className)} role="img" aria-label={label ?? `${done} of ${total} complete`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-[5px] flex-1 rounded-full',
            i < done ? doneClass : showCurrent && i === done ? 'bg-blue-sky' : 'bg-line',
          )}
        />
      ))}
    </div>
  );
}

interface ProgressBarProps {
  value: number;
  className?: string;
  barClassName?: string;
  label: string;
}

/** Single continuous progress bar (0–100). */
export function ProgressBar({ value, className, barClassName = 'bg-blue', label }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn('h-1.5 w-28 overflow-hidden rounded-full bg-line', className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn('h-full rounded-full', barClassName)} style={{ width: `${clamped}%` }} />
    </div>
  );
}
