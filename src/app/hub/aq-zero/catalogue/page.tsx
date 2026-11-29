import Link from "next/link";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { formatTonnePrice } from "@/lib/aq-zero/money";
import { listCatalogueProducts, listLivePrices } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await aqZeroGate("/hub/aq-zero/catalogue");
  const { q } = await searchParams;
  const term = (q ?? "").trim().toLowerCase();
  const [products, prices] = await Promise.all([listCatalogueProducts(), listLivePrices()]);
  const visible = products.filter((product) => product.aqz_visible === true);
  const rows = (visible.length ? visible : []).filter((product) => !term || String(product.name).toLowerCase().includes(term));
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header>
        <h1 className="text-[26px] font-semibold text-ink">Catalogue</h1>
        <p className="mt-1 text-[14.5px] text-mid">Products the desk has marked visible for AQ Zero, with this week’s published price.</p>
      </header>
      <form className="flex gap-2" method="get">
        <label className="sr-only" htmlFor="catalogue-search">Search</label>
        <input id="catalogue-search" className="h-11 flex-1 rounded-xl border border-border bg-white px-3 text-[15px] text-ink" name="q" defaultValue={q ?? ""} placeholder="Search by name" />
        <button className="h-11 rounded-full bg-blue px-4 text-[14px] font-semibold text-white" type="submit">Search</button>
      </form>
      {rows.length === 0 ? (
        <p className="aq-card p-5 text-[15px] text-mid">No AQ Zero product is visible yet. The desk marks products from Admin, AQ Zero, Product catalogue.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((product) => {
            const price = prices.find((row) => String(row.product_id) === String(product.id));
            return (
              <article key={String(product.id)} className="aq-card p-4">
                <h2 className="text-[16px] font-semibold text-ink">{String(product.name)}</h2>
                <p className="text-[13.5px] text-mid">{String(product.grade || product.category || "")}</p>
                {price ? (
                  <p className="mt-2 text-[14.5px] text-ink">{formatTonnePrice(Number(price.price_minor) || 0, String(price.currency || "USD"))} {String(price.basis || "")} {String(price.location || "")}</p>
                ) : (
                  <p className="mt-2 text-[14.5px] text-mid">No price this week</p>
                )}
                <p className="text-[12.5px] text-dim">{price?.valid_until ? `Valid until ${formatDeadline(String(price.valid_until))}` : ""}</p>
                <Link className="mt-3 inline-flex text-[14px] font-semibold text-ink" href="/hub/aq-zero">View on my week</Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
