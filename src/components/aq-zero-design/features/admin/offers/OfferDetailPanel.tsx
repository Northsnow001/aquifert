import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Card } from '@/components/aq-zero-design/ui/card';
import { Field, Input } from '@/components/aq-zero-design/ui/input';
import { ProgressBar } from '@/components/aq-zero-design/ui/segment-bar';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { AdminFirmOffer } from '@/components/aq-zero-design/types';

interface OfferDetailPanelProps {
  offer: AdminFirmOffer;
  termsEmpty: boolean;
  onIssue?: (price: string) => void;
}

/** Selected request: SLA bar, terms, issue-offer form (while the desk can still issue), link to the trade, and timeline. */
export function OfferDetailPanel({ offer: d, termsEmpty, onIssue }: OfferDetailPanelProps) {
  const canIssue = d.column < 3;
  const priceId = `issue-price-${d.id}`;
  return (
    <Card className="flex flex-col gap-4 p-5 2xl:sticky 2xl:top-6">
      <div>
        <p className="flex items-center gap-2"><span className="font-mono text-xs font-bold text-blue">{d.id}</span><Badge tone={d.tone}>{d.status}</Badge></p>
        <h2 className="mt-1 text-lg font-bold">{d.product} · {d.quantity}</h2>
        <p className="text-[13px] text-ink-muted">{d.destination} · requested by {d.member}</p>
      </div>
      {d.sla ? (
        <div className={cn('rounded-tile p-3.5', d.sla.tone === 'orange' ? 'bg-orange-tint' : 'bg-blue-tint')}>
          <p className="flex justify-between text-sm"><span>{d.sla.label}</span><b className={d.sla.tone === 'orange' ? 'text-orange-text' : 'text-blue'}>{d.sla.left}</b></p>
          <ProgressBar value={d.sla.pct} className="mt-2 w-full" barClassName={d.sla.tone === 'orange' ? 'bg-orange' : 'bg-blue'} label="Time used" />
        </div>
      ) : null}
      <dl className="grid grid-cols-2 gap-3">
        {d.terms.map((t) => <div key={t.label}><dt className="text-xs text-ink-muted">{t.label}</dt><dd className="text-sm font-bold">{t.value}</dd></div>)}
      </dl>
      {canIssue && onIssue ? (
        <form className="flex flex-col gap-3 rounded-tile border border-line p-4" onSubmit={(e) => { e.preventDefault(); onIssue(String(new FormData(e.currentTarget).get('price') ?? '')); }}>
          <p className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">ISSUE A FIRM OFFER</p>
          <Field label="Price, USD / MT" htmlFor={priceId}><Input id={priceId} name="price" inputMode="decimal" required defaultValue={d.price} className="font-mono" /></Field>
          {termsEmpty ? <p className="rounded-lg bg-amber-soft px-3 py-2 text-xs text-amber-text">Firm offer terms are empty in Settings, so the offer goes out without terms.</p> : null}
          <Button type="submit" size="sm">Issue offer</Button>
        </form>
      ) : canIssue ? (
        <p className="rounded-tile bg-blue-tint p-3.5 text-sm text-ink-2">The desk reviews this request in supplier quotes. Issuing a firm offer from this card is not saved yet.</p>
      ) : null}
      {d.tradeId ? <Button asChild variant="secondary"><a href={`/admin/desk/${d.tradeId}`}>Open trade {d.tradeId}</a></Button> : null}
      <div>
        <p className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">TIMELINE</p>
        <ol className="ml-1.5 mt-3 border-l-2 border-line">
          {d.log.map((l) => (
            <li key={l.what} className="relative pb-3 pl-4 last:pb-0">
              <span className={cn('absolute -left-[7px] top-1 size-3 rounded-full border-2', l.done ? 'border-green bg-green' : 'border-blue bg-white')} aria-hidden="true" />
              <p className="text-sm font-bold">{l.what}</p><p className="text-xs text-ink-muted">{l.when}</p>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
