import { AdminAqZeroNav } from "@/components/aq-zero/portal/admin-nav";
import "@/components/aq-zero/portal/aqz.css";
import { isAdminUser } from "@/lib/admin-access";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { listCatalogueProducts, listLivePrices, listWeeklyQuotes, loadSettings } from "@/lib/aq-zero/store";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AqZeroAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/admin/aq-zero");
  if (!isAdminUser(user)) redirect("/hub");
  if (!canPreviewAqZero(user.email)) redirect("/admin");
  const [quotes, prices, products, settings] = await Promise.all([
    listWeeklyQuotes().catch(() => []),
    listLivePrices().catch(() => []),
    listCatalogueProducts().catch(() => []),
    loadSettings().catch(() => null),
  ]);
  const needs = quotes.filter((quote) => !["firm", "rejected", "superseded", "no_offer"].includes(quote.status)).length;
  const catalogue = products.filter((product) => product.aqz_visible !== true).length;
  return (
    <div className="aqz" style={{ display: "flex", alignItems: "stretch" }}>
      <AdminAqZeroNav counts={{ needs, live: prices.length, catalogue, settings: settings?.settings.firmOfferTerms ? 0 : 1 }} />
      <div style={{ flex: 1, minWidth: 0, padding: 24 }}>{children}</div>
    </div>
  );
}
