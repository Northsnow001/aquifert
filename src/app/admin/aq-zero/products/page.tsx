import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { CatalogueBoard } from "@/components/aq-zero/admin/catalogue-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import type { AdminCatalogueProduct } from "@/components/aq-zero-design/types";
import { formatTonnePrice } from "@/lib/aq-zero/money";
import { listCatalogueProducts, listLivePrices } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

function suggest(name: string): string {
  const text = name.toLowerCase();
  if (text.includes("urea") || text.includes("nitrate") || text.includes("ammonia")) return "Nitrogen";
  if (text.includes("phosphate") || text.includes("dap") || text.includes("map")) return "Phosphate";
  if (text.includes("potash") || text.includes("mop") || text.includes("sop")) return "Potash";
  if (text.includes("sulphur") || text.includes("sulfur")) return "Sulphur";
  if (text.includes("npk") || text.includes("compound")) return "Compound NPK";
  return "";
}

export default async function AqZeroProductsPage() {
  const [products, prices] = await Promise.all([listCatalogueProducts(), listLivePrices()]);
  const live = new Map(prices.map((price) => [String(price.product_id), formatTonnePrice(Number(price.price_minor) || 0, String(price.currency || "USD")).replace(" / t", "")]));
  const rows: AdminCatalogueProduct[] = products.map((product) => ({
    key: String(product.id),
    code: String(product.code || product.grade || ""),
    name: String(product.name),
    suggestedCategory: suggest(String(product.name)),
    livePrice: live.get(String(product.id)) || "",
    category: String(product.category || ""),
    minimum: product.default_min_order_t == null ? "" : String(product.default_min_order_t),
    visible: product.aqz_visible === true,
  }));
  return (
    <>
      <AdminPageIntro title="Product catalogue" description="Tick the products subscribers can follow. Names and grades stay in the trade book." />
      <WeekCycle focus="live" />
      <CatalogueBoard products={rows} />
    </>
  );
}
