import Link from 'next/link';
import { DASHBOARD_MODULES } from '@/components/aq-zero-design/data/preferences';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';
import type { ProductOption } from '@/components/aq-zero-design/types';

const join = (a: string[]) => (a.length ? a.join(', ') : 'none yet');

/** Right-hand preview of the This week page, updating as answers change. */
export function LivePreview({ products }: { products: ProductOption[] }) {
  const { selection } = usePreferences();
  const mods = DASHBOARD_MODULES.filter((m) => selection.mod.includes(m.id));
  const prods = products.filter((p) => selection.prod.includes(p.id) || selection.prod.includes(p.label));
  return (
    <aside aria-label="Live preview" className="rounded-card bg-navy p-5 text-white lg:sticky lg:top-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-brand-mint">LIVE PREVIEW</p>
          <p className="mt-0.5 text-lg font-bold">Your This week page</p>
        </div>
        <Link href="/hub/aq-zero" className="rounded-md text-sm font-bold text-brand-mint hover:underline">Open →</Link>
      </div>
      <ul className="mt-4 flex flex-col gap-2">
        {mods.map((m) => (
          <li key={m.id} className="rounded-tile bg-white/10 px-3.5 py-3">
            <p className="flex items-center gap-2.5 text-sm font-bold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-white/15 text-xs" aria-hidden="true">{m.glyph}</span>{m.label}
            </p>
            {m.id === 'prices' && prods.length ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {prods.map((p) => (
                  <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-white/10 py-0.5 pl-0.5 pr-2.5 text-xs">
                    <img src={p.image} alt="" className="size-5 rounded-full object-cover" />{p.label}
                  </span>
                ))}
              </div>
            ) : null}
          </li>
        ))}
        {mods.length === 0 ? <li className="rounded-tile border border-dashed border-white/30 px-3.5 py-5 text-center text-sm text-rail-muted">Turn on at least one section to fill your page.</li> : null}
      </ul>
      <dl className="mt-4 grid gap-2 border-t border-white/15 pt-4 text-sm">
        <div><dt className="text-[10px] font-extrabold tracking-[0.14em] text-rail-muted">ROUTES</dt><dd>{join(selection.orig)} → {join([...selection.reg, ...selection.port])}</dd></div>
        <div><dt className="text-[10px] font-extrabold tracking-[0.14em] text-rail-muted">UPDATES</dt><dd>{join(selection.chan)}</dd></div>
      </dl>
    </aside>
  );
}
