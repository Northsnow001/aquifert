import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { PublishedBoard } from "@/components/aq-zero/admin/published-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import type { Incoterm, PublishedPrice } from "@/components/aq-zero-design/types";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { formatTonnePrice } from "@/lib/aq-zero/money";
import { listCatalogueProducts, listCostLines, listLivePrices } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

function termOf(value: string): Incoterm {
  const text = value.toUpperCase();
  if (text.startsWith("CFR") || text.startsWith("CIF") || text.startsWith("FCA") || text.startsWith("DAP") || text.startsWith("FOB")) return text.slice(0, 3) as Incoterm;
  return "FOB";
}

export default async function PublishedPricesPage() {
  const [prices, products] = await Promise.all([listLivePrices(), listCatalogueProducts()]);
  const visible = new Set(products.filter((product) => product.aqz_visible === true).map((product) => String(product.id)));
  const rows: PublishedPrice[] = [];
  for (const price of prices) {
    const costs = await listCostLines(String(price.id));
    const currency = String(price.currency || "USD");
    const name = String(price.product_label || "Product");
    rows.push({
      id: String(price.id),
      name,
      supplier: String(price.source) === "SUPPLIER" ? "Supplier quote" : "Entered by hand",
      basis: termOf(String(price.basis || "")),
      location: String(price.location || ""),
      price: formatTonnePrice(Number(price.price_minor) || 0, currency).replace(" / t", ""),
      rfq: String(price.quote_code || price.quote_id || ""),
      note: "",
      validLabel: formatDeadline(price.valid_until ? String(price.valid_until) : null),
      visibility: visible.has(String(price.product_id)) ? "Visible" : "Hidden",
      costs: costs.map((cost) => ({
        label: String(cost.label || "Cost"),
        amount: formatTonnePrice(Number(cost.amount_minor) || 0, String(cost.currency || currency)).replace(" / t", ""),
      })),
    });
  }
  return (
    <>
      <AdminPageIntro title="Published prices" description="These are the at-cost prices subscribers see. Each total is the sum of its cost lines. No margin is added." />
      <WeekCycle focus="live" />
      <PublishedBoard prices={rows} />
    </>
  );
}
