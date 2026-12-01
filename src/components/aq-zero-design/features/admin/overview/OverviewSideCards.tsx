import Link from 'next/link';
import { cn } from '@/components/aq-zero-design/lib/utils';

function CardHead({ title, to, cta }: { title: string; to: string; cta: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-eyebrow uppercase text-ink-muted">{title}</h2>
      <Link href={to} className="text-sm font-bold text-blue hover:underline">{cta}</Link>
    </div>
  );
}

export function LiveThisWeek({ rows }: { rows: { name: string; meta: string; price: string }[] }) {
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <CardHead title="Live this week" to="/admin/aq-zero/prices" cta="All prices →" />
      {rows.length === 0 ? <p className="mt-3 text-sm text-ink-muted">No price is live yet.</p> : (
        <ul className="mt-3 divide-y divide-line-soft">
          {rows.map((row) => (
            <li key={`${row.name}-${row.meta}`} className="flex items-center justify-between gap-3 py-2.5">
              <span><b className="block text-sm">{row.name}</b><span className="text-xs text-ink-muted">{row.meta}</span></span>
              <span className="font-mono text-sm font-bold">{row.price}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const META_TONE = { muted: 'text-ink-muted', warn: 'text-orange-text', bad: 'text-red-text' } as const;

export function LatestReplies({ rows }: { rows: { product: string; price: string; meta: string; tone: keyof typeof META_TONE; href: string }[] }) {
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <CardHead title="Latest replies" to="/admin/aq-zero/supplier-prices" cta="Check all →" />
      {rows.length === 0 ? <p className="mt-3 text-sm text-ink-muted">No weekly supplier quote has arrived yet.</p> : (
        <ul className="mt-3 flex flex-col gap-1">
          {rows.map((row) => (
            <li key={`${row.product}-${row.meta}`}>
              <Link href={row.href} className="flex items-center gap-3 rounded-lg px-1 py-2 hover:bg-surface-subtle">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-wechat text-[11px] font-extrabold text-wechat-text" aria-hidden="true">WC</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm">{row.product} · {row.price}</b>
                  <span className={cn('block truncate text-xs', META_TONE[row.tone])}>{row.meta}</span>
                </span>
                <span className="rounded-full bg-orange-soft px-2 py-0.5 text-[11px] font-bold text-orange-text">Check</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FirmOfferEmptyCard({ count }: { count: number }) {
  return (
    <section className="rounded-card border border-dashed border-line-strong bg-white p-5">
      <h2 className="text-eyebrow uppercase text-ink-muted">Firm offer requests</h2>
      <p className="mt-2 font-bold">{count === 0 ? 'No request yet' : `${count} open ${count === 1 ? 'request' : 'requests'}`}</p>
      <p className="mt-1 text-[13px] text-ink-muted">When a subscriber asks for a firm offer you have 48 hours to reply. They’ll show here first.</p>
      <Link href="/admin/aq-zero/requests" className="mt-3 inline-block text-sm font-bold text-blue hover:underline">Open firm offer requests →</Link>
    </section>
  );
}
