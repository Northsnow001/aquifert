import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { SegmentBar } from '@/components/trade-design/ui/segment-bar';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import { pluralise } from '@/components/trade-design/lib/format';
import { cn } from '@/components/trade-design/cn';
import type { BuyerTrade } from '@/components/trade-design/types';
import { tradeHref, tradeTone } from './buyerTone';

interface StageSectionProps {
  stage: 1 | 2;
  trades: BuyerTrade[];
}

const META = {
  1: {
    title: 'Trade Negotiation', accent: 'bg-orange', border: 'border-t-orange', text: 'text-orange', col: 'Shipment window',
    desc: 'From your enquiry to an agreed firm offer. The desk finds suppliers and prices; you review the firm offer and accept it.',
    steps: ['Enquiry', 'Quotes', 'Firm offer', 'You accept'], empty: 'No trades are in negotiation right now.',
  },
  2: {
    title: 'Trade execution', accent: 'bg-green', border: 'border-t-green', text: 'text-green', col: 'Shipment',
    desc: 'After you accept: contract and payment, production, inspection, loading, sailing, arrival, settlement. Documents appear here as the desk shares them.',
    steps: Object.entries(TRACKER_STEPS).map(([n, label]) => `${n} ${label}`), empty: 'No trades in execution yet. Accept a firm offer to start.',
  },
} as const;

/** One of the two stage sections on Your Trades. */
export function StageSection({ stage, trades }: StageSectionProps) {
  const meta = META[stage];
  return (
    <section aria-labelledby={`stage-${stage}`} className={cn('overflow-hidden rounded-card border border-line border-t-4 bg-white', meta.border)}>
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 pb-4 pt-5">
        <div className="flex max-w-2xl gap-3.5">
          <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-[13px] text-lg font-extrabold text-white', meta.accent)} aria-hidden="true">{stage}</span>
          <div>
            <p className={cn('text-[11px] font-extrabold uppercase tracking-[0.14em]', meta.text)}>Stage {stage} of 2</p>
            <h2 id={`stage-${stage}`} className="mt-0.5 flex items-center gap-2.5 text-[21px] font-bold">
              {meta.title} <Badge tone="slate">{pluralise(trades.length, 'trade')}</Badge>
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{meta.desc}</p>
          </div>
        </div>
        <ol className="flex max-w-xl flex-wrap items-center gap-1.5" aria-label={`${meta.title} steps`}>
          {meta.steps.map((s, i) => (
            <li key={s} className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
              <span className="rounded-full bg-page px-2.5 py-1.5">{s}</span>
              {i < meta.steps.length - 1 ? <span className="text-ink-faint" aria-hidden="true">→</span> : null}
            </li>
          ))}
        </ol>
      </div>
      {trades.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-ink-muted">{meta.empty}</p>
      ) : (
        <TableScroll>
          <Table className="min-w-[1100px]">
            <thead>
              <tr>
                <Th className="font-mono">Trade</Th><Th className="font-mono">Route</Th><Th className="font-mono">Where it is</Th>
                <Th className="font-mono">{meta.col}</Th><Th className="font-mono">Payment</Th><Th className="font-mono">Documents</Th><Th className="font-mono">Your next step</Th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => {
                const total = stage === 1 ? 4 : 10;
                const done = stage === 1 ? (t.offer ? 2 : 1) : Math.max(0, t.trackerStep - 1);
                return (
                  <tr key={t.id} className="align-top">
                    <Td className="align-top">
                      <Link href={tradeHref(t)} className="block hover:underline">
                        <span className="block font-mono text-sm font-bold text-blue">{t.reference}</span>
                        <span className="mt-0.5 block text-[15px] font-semibold">{t.product}</span>
                        <span className="block text-[13px] text-ink-muted">Specification: {t.specification || "to confirm"}</span>
                        <span className="block text-[13px] text-ink-muted">{t.quantityLabel}</span>
                      </Link>
                      {t.sample ? <Badge className="mt-1.5">Sample</Badge> : null}
                    </Td>
                    <Td className="align-top">{t.route}</Td>
                    <Td className="align-top">
                      <Badge tone={tradeTone(t)}>{t.statusLabel}</Badge>
                      <SegmentBar total={total} done={done} className="mt-2 w-[150px]" label={`${done} of ${total} done`} />
                      <p className="mt-1 text-xs text-ink-muted">{stage === 2 ? `Step ${t.trackerStep} of 10` : t.facts[2]?.sub}</p>
                    </Td>
                    <Td className="align-top text-[13px]">{t.shipmentNote}</Td>
                    <Td className="align-top text-[13px]">{t.paymentNote}</Td>
                    <Td className="align-top">
                      <b>{t.documents.length === 0 ? 'None yet' : pluralise(t.documents.length, 'document')}</b>
                      <span className="block text-xs text-ink-muted">{t.comingNext[0] ? `+ ${t.comingNext[0].name} coming` : ''}</span>
                    </Td>
                    <Td className="align-top">
                      <Button asChild size="sm" variant={t.todos.some((x) => !x.done) ? 'portal' : 'secondary'}>
                        <Link href={tradeHref(t)}>{t.nextStepLabel}</Link>
                      </Button>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableScroll>
      )}
    </section>
  );
}
