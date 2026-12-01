import { StatCard } from '@/components/trade-design/ui/stat-card';
import { formatMT } from '@/components/trade-design/lib/format';
import type { BuyerTrade } from '@/components/trade-design/types';

/** Four KPI cards on Your Trades, computed from the buyer's trades. */
export function BuyerKpis({ trades }: { trades: BuyerTrade[] }) {
  // Quantity is parsed from the label for the mocks. TODO: use quantityMT from the API.
  const totalMT = trades.reduce((n, t) => n + Number(t.quantityLabel.split(' ')[0]?.replace(/,/g, '') ?? 0), 0);
  const waiting = trades.filter((t) => t.todos.some((x) => !x.done)).length;
  const inExecution = trades.filter((t) => t.stage === 'trade_execution');
  const docs = trades.reduce((n, t) => n + t.documents.length, 0);
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <StatCard label="Active trades" value={String(trades.length)} sub={`${formatMT(totalMT)} on your account`} />
      <StatCard label="Waiting on you" value={String(waiting)} sub="Contract to sign, offer to review" valueClassName="text-orange-text" />
      <StatCard label="In execution" value={String(inExecution.length)} sub={inExecution[0] ? `${inExecution[0].reference} at step ${inExecution[0].trackerStep} of 10` : 'None yet'} valueClassName="text-blue" />
      <StatCard label="Documents shared" value={String(docs)} sub="Across all trades" valueClassName="text-green-text" />
    </div>
  );
}
