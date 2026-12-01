import { Check } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Card } from '@/components/aq-zero-design/ui/card';
import { ProgressBar } from '@/components/aq-zero-design/ui/segment-bar';
import { FIRM_OFFER_STATE_META, FIRM_OFFER_STEPS } from '@/components/aq-zero-design/data/firm-offers';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { FirmOfferRequest } from '@/components/aq-zero-design/types';

interface FirmOfferDetailProps {
  request: FirmOfferRequest;
  onAccept?: () => void;
  onDecline?: () => void;
  actions?: ReactNode;
}

/** Selected request: offer price and time left, terms, 5-step tracking and actions. */
export function FirmOfferDetail({ request: r, onAccept, onDecline, actions }: FirmOfferDetailProps) {
  const meta = FIRM_OFFER_STATE_META[r.state];
  const expired = r.state === 'expired';
  return (
    <Card className="overflow-hidden lg:sticky lg:top-6">
      <div className="flex items-center gap-3 border-b border-line-soft p-5">
        {r.image ? <img src={r.image} alt="" className="size-14 rounded-xl object-cover" /> : <span className="size-14 rounded-xl bg-slate-chip" aria-hidden="true" />}
        <div>
          <p className="flex items-center gap-2"><span className="font-mono text-xs font-bold text-blue">{r.id}</span><Badge tone={meta.tone}>{meta.label}</Badge></p>
          <h2 className="mt-0.5 text-lg font-bold">{r.product} · {r.quantity}</h2>
        </div>
      </div>
      <div className="flex flex-col gap-5 p-5">
        {r.offerPrice ? (
          <div className={cn('rounded-tile p-4', expired ? 'bg-slate-soft' : 'bg-orange-tint')}>
            <p className="text-eyebrow uppercase text-ink-muted">Firm offer</p>
            <p className="mt-1 font-mono text-3xl font-bold">{r.offerPrice}</p>
            <p className="mt-2 text-xs text-ink-muted">Valid until <b className="text-ink">{r.validUntil}</b></p>
            <ProgressBar value={r.validPct ?? 0} className="mt-2 w-full" barClassName="bg-orange" label="Time left on the offer" />
            <p className={cn('mt-1 text-xs font-semibold', expired ? 'text-ink-muted' : 'text-orange-text')}>{r.validLeft}</p>
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {r.terms.map((t) => (
            <div key={t.label}><dt className="text-xs text-ink-muted">{t.label}</dt><dd className="text-sm font-bold">{t.value}</dd></div>
          ))}
        </dl>
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">Tracking</p>
          <ol className="ml-3 mt-3 border-l-2 border-line">
            {FIRM_OFFER_STEPS.map((label, i) => {
              const done = (i < r.stage || r.state === 'accepted') && !(expired && i === 4);
              const now = i === r.stage && r.state !== 'accepted';
              return (
                <li key={label} className="relative pb-3.5 pl-5 last:pb-0">
                  <span className={cn('absolute -left-[9px] top-0.5 flex size-4 items-center justify-center rounded-full border-2', done && 'border-green bg-green text-white', now && (expired ? 'border-ink-faint bg-ink-faint' : 'border-blue bg-blue ring-[5px] ring-blue/15'), !done && !now && 'border-line-strong bg-white')} aria-hidden="true">
                    {done ? <Check className="size-2.5" /> : null}
                  </span>
                  <p className={cn('text-sm font-bold', !done && !now && 'text-ink-subtle')}>{expired && i === 4 ? 'Offer expired' : label}</p>
                  <p className="text-xs text-ink-muted">{r.stepDates[i]}</p>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="flex flex-col gap-2">
          {actions}
          {r.state === 'offer' && onAccept && onDecline ? (
            <>
              <Button variant="success" size="lg" onClick={onAccept}>Accept offer</Button>
              <Button variant="danger" onClick={onDecline}>Decline</Button>
            </>
          ) : null}
          {r.tradeId ? <Button asChild><Link href="/hub/trade">Track this trade →</Link></Button> : null}
          <Button asChild variant="secondary"><Link href="/hub/contact">Ask the desk about this request</Link></Button>
        </div>
      </div>
    </Card>
  );
}
