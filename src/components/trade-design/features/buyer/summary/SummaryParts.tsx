import type { ReactNode } from 'react';
import { TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import { stepState } from '@/components/trade-design/lib/tracker';
import { cn } from '@/components/trade-design/cn';
import type { KeyValue, TrackerPosition, TrackerStepNumber, TradeSummaryData } from '@/components/trade-design/types';

export function SummaryHeading({ children }: { children: ReactNode }) {
  return <h2 className="mb-1.5 border-b-[1.5px] border-blue-line pb-1 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-blue">{children}</h2>;
}

export function SummaryKeyValues({ rows }: { rows: KeyValue[] }) {
  return (
    <dl>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[112px_1fr] gap-2 border-b border-[#F0F2F6] py-[3.5px]">
          <dt className="text-ink-muted">{r.label}</dt>
          <dd className="font-semibold">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const STATUS = {
  done: { label: 'Done', box: 'bg-green-soft border-t-green-text', text: 'text-green-text' },
  now: { label: 'In progress', box: 'bg-blue-soft border-t-blue', text: 'text-blue' },
  pending: { label: 'Pending', box: 'bg-page border-t-ink-subtle', text: 'text-ink-subtle' },
} as const;

/** Ten compact tiles: step, milestone, date and status. */
export function SummaryTimeline({ current, dates }: { current: TrackerPosition; dates: TradeSummaryData['timelineDates'] }) {
  const steps = Object.keys(TRACKER_STEPS).map(Number) as TrackerStepNumber[];
  return (
    <ol className="grid grid-cols-10 gap-1">
      {steps.map((n) => {
        const s = STATUS[stepState(n, current)];
        return (
          <li key={n} className={cn('flex min-h-[74px] flex-col gap-0.5 rounded-[5px] border-t-[3px] px-[5px] py-1.5', s.box)}>
            <span className={cn('text-[8px] font-extrabold', s.text)}>STEP {n}</span>
            <span className="text-[9px] font-bold leading-tight">{TRACKER_STEPS[n]}</span>
            <span className="mt-auto text-[8px] text-ink-muted">{dates[n] ?? '—'}</span>
            <span className={cn('text-[8px] font-bold', s.text)}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function SummaryDocuments({ rows }: { rows: TradeSummaryData['documents'] }) {
  const th = 'bg-surface-subtle px-1.5 py-1 text-left text-[8px] font-bold uppercase tracking-[0.08em] text-ink-muted';
  const td = 'border-b border-[#F0F2F6] px-1.5 py-[3.5px]';
  return (
    <table className="w-full border-collapse text-[10px]">
      <thead>
        <tr><th scope="col" className={th}>Document</th><th scope="col" className={th}>Reference</th><th scope="col" className={th}>Date</th><th scope="col" className={th}>Status</th></tr>
      </thead>
      <tbody>
        {rows.map((d) => (
          <tr key={d.name}>
            <td className={cn(td, 'font-semibold')}>{d.name}</td>
            <td className={cn(td, 'font-mono text-[9px]')}>{d.reference}</td>
            <td className={td}>{d.date}</td>
            <td className={td}>{d.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
