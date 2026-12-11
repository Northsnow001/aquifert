import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';

/** Bottom of Close trade: explains the hand-off to Trade execution. */
export function HandOffCard({ tradeId, reference, buyerName }: { tradeId: string; reference: string; buyerName: string }) {
  const base = `/admin/desk/${tradeId}?stage=execution`;
  return (
    <section className="rounded-card border-2 border-dashed border-green/50 bg-green-tint p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-green text-base font-extrabold text-white" aria-hidden="true">2</span>
        <h2 className="text-lg font-bold">Trade execution</h2>
        <Badge tone="green">Starts when the buyer accepts</Badge>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild>
          <Link href={base}>Open in Trade execution <ArrowRight /></Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={`${base}&tab=docs`}>Trade documents <ArrowRight /></Link>
        </Button>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-2">
        Once {buyerName} accepts the firm offer, {reference} moves to Trade execution: every document for the buyer and the supplier,
        Aquifert-branded COA, COO and TDS, and the 10-step tracker with update emails.
      </p>
    </section>
  );
}
