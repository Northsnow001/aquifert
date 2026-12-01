import { COST_LINE_LABELS } from '@/components/aq-zero-design/types';
import { formatMoney2, parseAmount } from '@/components/aq-zero-design/lib/format';
import { lineTotalText } from '@/components/aq-zero-design/lib/pricing';

/** "How the price adds up": the non-zero lines, a count of zero lines, margin none, and the total. */
export function CostBreakdown({ costs, publishedTotal }: { costs: string[]; publishedTotal: string }) {
  const nonZero = costs.map((v, i) => ({ label: COST_LINE_LABELS[i] ?? 'Other', n: parseAmount(v) })).filter((x) => x.n !== 0);
  const zero = costs.filter((v) => parseAmount(v) === 0).length;
  const total = lineTotalText(costs);
  return (
    <div className="rounded-tile bg-surface-subtle p-4">
      <p className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">HOW THE PRICE ADDS UP</p>
      <dl className="mt-2 flex flex-col gap-1.5 text-sm">
        {nonZero.map((x) => <div key={x.label} className="flex justify-between"><dt>{x.label}</dt><dd className="font-mono">{formatMoney2(x.n)}</dd></div>)}
        <div className="flex justify-between text-ink-muted"><dt>{zero} lines at 0.00</dt><dd className="font-mono">0.00</dd></div>
        <div className="flex justify-between text-ink-muted"><dt>Margin</dt><dd>none</dd></div>
        <div className="mt-1 flex justify-between border-t border-line pt-2 font-bold"><dt>Subscribers see</dt><dd className="font-mono">USD {total}</dd></div>
      </dl>
      {total !== publishedTotal ? <p role="status" className="mt-3 rounded-lg bg-orange-soft px-3 py-2 text-xs font-bold text-orange-text">Changed from USD {publishedTotal}. Republish to update subscribers.</p> : null}
    </div>
  );
}
