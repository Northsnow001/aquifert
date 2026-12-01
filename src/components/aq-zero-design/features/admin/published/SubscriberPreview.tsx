import { IMG } from '@/components/aq-zero-design/data/images';
import type { PublishedPrice } from '@/components/aq-zero-design/types';

/** What a subscriber sees for one live price. Never shows the supplier, cost lines or RFQ. */
export function SubscriberPreview({ price }: { price: PublishedPrice }) {
  return (
    <aside aria-label="What a subscriber sees" className="rounded-card border border-line bg-white p-5">
      <p className="text-eyebrow uppercase text-ink-muted">What a subscriber sees</p>
      <div className="mt-3 overflow-hidden rounded-tile border border-line">
        <img src={IMG.ureaGranular} alt="" className="h-28 w-full object-cover" />
        <div className="p-4">
          <p className="text-lg font-bold">{price.name}</p>
          <p className="text-xs text-ink-muted">{price.location || 'No location'} · {price.basis}</p>
          <p className="mt-3 text-[10px] font-bold tracking-[0.12em] text-ink-muted">THIS WEEK</p>
          <p className="font-mono text-xl font-bold">{price.price} <span className="text-xs text-ink-muted">USD/MT</span></p>
          <span className="mt-3 flex h-10 items-center justify-center rounded-btn bg-navy text-sm font-bold text-white" aria-hidden="true">Request firm offer</span>
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-muted">Shown on the subscriber Catalogue and This week pages once the product is marked visible.</p>
    </aside>
  );
}
