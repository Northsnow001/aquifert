import { SCHEDULE_DAYS, SCHEDULE_LABELS } from '@/components/aq-zero-design/data/admin/settings';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { AqZeroSettings } from '@/components/aq-zero-design/types';

interface ScheduleTimelineProps {
  times: AqZeroSettings['times'];
  onChange: (times: AqZeroSettings['times']) => void;
}

/** The four weekly times (UK), in order, with a plain-English summary of next week. */
export function ScheduleTimeline({ times, onChange }: ScheduleTimelineProps) {
  const set = (i: number, v: string) => {
    const next = [...times] as AqZeroSettings['times'];
    next[i] = v;
    onChange(next);
  };
  return (
    <div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SCHEDULE_LABELS.map((label, i) => (
          <li key={label} className="flex flex-wrap items-center gap-3 rounded-tile border border-line p-3">
            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white', i === 2 ? 'bg-green' : 'bg-navy')} aria-hidden="true">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <label htmlFor={`sched-${i}`} className="block text-sm font-bold">{label}</label>
              <span className="text-xs text-ink-muted">{SCHEDULE_DAYS[i]}</span>
            </span>
            <input id={`sched-${i}`} type="time" value={times[i]} onChange={(e) => set(i, e.target.value)}
              className="h-10 w-full rounded-[10px] border-[1.5px] border-line-strong px-2 font-mono text-sm focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30 focus-visible:ring-offset-0" />
          </li>
        ))}
      </ol>
      <p className="mt-3 rounded-tile bg-blue-tint px-4 py-3 text-[13px] text-ink-2" aria-live="polite">
        Next week: WeChat request Thu 3 Dec, {times[0]}. Replies close Fri 4 Dec, {times[1]}. Prices publish Mon 7 Dec, {times[2]} and stay valid until Fri 11 Dec, {times[3]}.
      </p>
    </div>
  );
}
