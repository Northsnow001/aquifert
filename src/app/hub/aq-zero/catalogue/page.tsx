import { Suspense } from "react";
import { CatalogueView } from "@/components/aq-zero/portal/catalogue-view";
import { requestOfferAction } from "@/app/hub/aq-zero/actions";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { fromMinor } from "@/lib/aq-zero/money";
import { lineCanBuy, memberProfile } from "@/lib/aq-zero/members";
import { listCatalogueProducts, listLivePrices, loadSettings } from "@/lib/aq-zero/store";
import { productImage, welcomeFromAnswers } from "@/lib/aq-zero/welcome";
import type { CatalogueProduct, Incoterm, ProductCategory } from "@/components/aq-zero-design/types";
import Link from "next/link";

export const dynamic = "force-dynamic";

function categoryOf(name: string, category: string): ProductCategory {
  const value = `${name} ${category}`.toLowerCase();
  if (value.includes("phosph") || value.includes("dap") || /\bmap\b/.test(value)) return "Phosphate";
  if (value.includes("potash") || value.includes("mop")) return "Potash";
  if (value.includes("sulph")) return "Sulphur";
  if (value.includes("npk") || value.includes("compound")) return "Compound";
  return "Nitrogen";
}

function termOf(value: string): Incoterm {
  const text = value.toUpperCase();
  if (text.startsWith("CFR") || text.startsWith("CIF") || text.startsWith("FCA") || text.startsWith("DAP") || text.startsWith("FOB")) return text.slice(0, 3) as Incoterm;
  return "FOB";
}

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ q?: string; request?: string }> }) {
  const { user, access } = await aqZeroGate("/hub/aq-zero/catalogue");
  const query = await searchParams;
  const [products, prices, profile, settings] = await Promise.all([listCatalogueProducts(), listLivePrices(), memberProfile(user.id), loadSettings()]);
  const answers = welcomeFromAnswers(profile?.answers);
  const visible = products.filter((product) => product.aqz_visible === true);
  const rows: CatalogueProduct[] = visible.map((product) => {
    const price = prices.find((row) => String(row.product_id) === String(product.id));
    const currency = String(price?.currency || "USD");
    const known = price?.change_minor != null;
    return {
      id: price ? String(price.id) : String(product.id),
      name: String(product.name || "Product"),
      category: categoryOf(String(product.name || ""), String(product.category || "")),
      spec: String(product.grade || product.category || ""),
      origin: String(price?.location || product.description || "Origin to confirm"),
      incoterm: termOf(String(price?.basis || "")),
      price: price ? fromMinor(Number(price.price_minor) || 0, currency) : 0,
      currency,
      change: known ? fromMinor(Number(price?.change_minor), currency) : 0,
      changeKnown: known,
      minimum: price?.min_order_t != null ? `${price.min_order_t} MT` : "To confirm",
      packing: "As published",
      image: productImage(String(product.name || ""), String(product.category || "")),
    };
  });
  const requested = prices.find((row) => String(row.id) === query.request);
  const until = prices.find((row) => row.valid_until)?.valid_until;
  const buy = requested ? lineCanBuy(access, requested) : false;
  return (
    <>
      <Suspense>
        <CatalogueView products={rows} mine={answers.prod} eyebrow={until ? `Prices valid until ${formatDeadline(String(until))}` : "This week"} initialQuery={query.q ?? ""} />
      </Suspense>
      {requested && buy ? (
        <form id="request" action={requestOfferAction} className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg font-bold">Request a firm offer · {String(requested.product_label)}</h2>
          <p className="mt-1 text-sm text-ink-muted">The desk replies at the published at-cost price. No margin is added.</p>
          <input type="hidden" name="priceId" value={String(requested.id)} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Quantity, MT
              <input name="quantity" type="number" min={Number(requested.min_order_t) || 1} required defaultValue={Number(requested.min_order_t) || 1} className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" />
            </label>
            <label className="text-sm font-semibold">Destination
              <input name="destination" required defaultValue={String(requested.location || "")} className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" />
            </label>
          </div>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" name="terms" required className="mt-1" />
            <span>I accept the firm offer terms. {settings.settings.firmOfferTerms || "The desk has not published the terms text yet."}</span>
          </label>
          <button type="submit" className="mt-4 inline-flex min-h-touch items-center rounded-btn bg-navy px-4 font-bold text-white">Send request</button>
        </form>
      ) : null}
      {requested && !buy ? (
        <p id="request" className="rounded-card border border-line bg-white p-5 text-sm">This price cannot be requested from the account just now. <Link href="/hub/contact" className="font-bold text-blue">Request a price on WhatsApp</Link></p>
      ) : null}
    </>
  );
}
