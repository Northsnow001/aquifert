import Link from "next/link";
import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import { NextSteps } from "@/components/aq-zero-design/features/admin/overview/NextSteps";
import { OverviewKpis } from "@/components/aq-zero-design/features/admin/overview/OverviewKpis";
import { FirmOfferEmptyCard, LatestReplies, LiveThisWeek } from "@/components/aq-zero-design/features/admin/overview/OverviewSideCards";
import { Button } from "@/components/aq-zero-design/ui/button";
import type { OverviewTask } from "@/components/aq-zero-design/types";
import { openWeekAction } from "@/app/admin/aq-zero/actions";
import { replyChecks } from "@/lib/aq-zero/admin-path";
import { formatWhen } from "@/lib/aq-zero/dates";
import { quoteStatusLabel, weekStatusLabel } from "@/lib/aq-zero/labels";
import { formatTonnePrice, toMinor } from "@/lib/aq-zero/money";
import { adminRequests } from "@/lib/aq-zero/members";
import { currentWeek, listCatalogueProducts, listLivePrices, listWeeklyQuotes, loadSettings, weekLabel, weekWhen } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function AqZeroOverviewPage() {
  const [{ settings, ready }, week, quotes, prices, products, requests] = await Promise.all([
    loadSettings(),
    currentWeek(),
    listWeeklyQuotes(),
    listLivePrices(),
    listCatalogueProducts(),
    adminRequests().catch(() => []),
  ]);
  const when = week ? weekWhen(week) : null;
  const needsCheck = quotes.filter((quote) => quote.status === "received").length;
  const visible = products.filter((product) => product.aqz_visible === true).length;
  const hidden = products.filter((product) => product.aqz_visible !== true).length;
  const locationIssues = quotes.filter((quote) => {
    const checks = replyChecks(quote, quotes, settings.priceAlertPercent);
    return checks.includes("location_differs") || checks.includes("location_missing");
  }).length;
  const openRequests = requests.filter((request) => !["withdrawn", "cancelled", "completed", "not_filled"].includes(String(request.status))).length;
  const tasks: OverviewTask[] = [];
  if (!week) tasks.push({ id: 1, title: "Open a price week", tag: "Set-up", tone: "blue", body: "No price week is open, so supplier replies have nowhere to land.", to: "/admin/aq-zero/weeks", cta: "Open week" });
  if (needsCheck) tasks.push({ id: 2, title: `Check ${needsCheck} supplier ${needsCheck === 1 ? "reply" : "replies"}`, tag: "Action", tone: "orange", body: "Match each reply to a supplier, then accept or reject it. Accepted prices move to Review and publish.", to: "/admin/aq-zero/supplier-prices", cta: "Check now" });
  if (prices.length > 0 && visible === 0) tasks.push({ id: 3, title: "Make products visible to subscribers", tag: "Subscribers see nothing", tone: "red", body: "Prices are live, and no catalogue product is marked visible, so the subscriber catalogue stays empty.", to: "/admin/aq-zero/products", cta: "Open catalogue" });
  if (locationIssues) tasks.push({ id: 4, title: `Fix the location on ${locationIssues} ${locationIssues === 1 ? "reply" : "replies"}`, tag: "Data check", tone: "orange", body: "A reply is missing a location, or its location does not match the other replies for that product.", to: "/admin/aq-zero/supplier-prices", cta: "Review" });
  if (!settings.firmOfferTerms) tasks.push({ id: 5, title: "Add the firm offer terms", tag: "Set-up", tone: "blue", body: "Subscribers have to accept the terms before they can request a firm offer. The terms text is still blank.", to: "/admin/aq-zero/settings", cta: "Settings" });
  if (prices.length) tasks.push({ id: 6, title: week ? `Publish ${weekLabel(week)}` : "Prices are live", tag: "Done", tone: "green", body: `${prices.length} ${prices.length === 1 ? "price is" : "prices are"} published for subscribers.`, to: "/admin/aq-zero/prices", cta: "View" });
  return (
    <>
      <AdminPageIntro
        title="AQ Zero"
        description="Suppliers send weekly prices on WeChat. You check them, then publish one at-cost price per product line. Subscribers see exactly that price. No margin is added."
        actions={
          <>
            <form action={openWeekAction}><Button type="submit" variant="secondary">Open price week</Button></form>
            <Button asChild><Link href="/admin/aq-zero/supplier-prices">Check supplier prices →</Link></Button>
          </>
        }
      />
      {!ready ? <p className="rounded-card border border-orange-line bg-orange-tint p-4 text-sm">Run the database migration supabase/migrations/021_aq_zero.sql before prices can be saved. Until then this menu is ready and existing trade quotes are unchanged.</p> : null}
      {!settings.enabled || process.env.AQ_ZERO_ENABLED === "false" ? <p className="rounded-card border border-orange-line bg-orange-tint p-4 text-sm">AQ Zero is switched off for members. Turn it on in Settings, or remove AQ_ZERO_ENABLED=false.</p> : null}
      <WeekCycle focus={needsCheck ? "check" : prices.length ? "live" : "open"} />
      <OverviewKpis items={[
        { label: "Weekly replies", chip: "WeChat", tone: "green", value: String(quotes.length), sub: week ? `${weekLabel(week)} · ${weekStatusLabel(String(week.status))}` : "No week open" },
        { label: "Needs check", chip: needsCheck ? "Action" : "Clear", tone: needsCheck ? "orange" : "green", value: String(needsCheck), sub: needsCheck ? "Start checking →" : "Nothing is waiting", to: "/admin/aq-zero/supplier-prices", valueClass: needsCheck ? "text-orange-text" : undefined },
        { label: "Live prices", chip: "Published", tone: "blue", value: String(prices.length), sub: when?.valid ? `Valid until ${when.valid}` : "Nothing is live", to: "/admin/aq-zero/prices" },
        { label: "Visible to subscribers", chip: visible ? "Catalogue" : "Empty", tone: visible ? "green" : "red", value: String(visible), sub: hidden ? `${hidden} catalogue products are still hidden` : "Every catalogue product is visible", to: "/admin/aq-zero/products", valueClass: visible ? undefined : "text-red-text" },
      ]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <NextSteps tasks={tasks} />
        <div className="flex flex-col gap-5">
          <LiveThisWeek rows={prices.slice(0, 6).map((price) => {
            const currency = String(price.currency || "USD");
            const minor = Number(price.price_minor);
            return {
              name: String(price.product_label || "Product"),
              meta: [price.basis, price.location].map((part) => String(part || "")).filter(Boolean).join(" · ") || "Location to confirm",
              price: formatTonnePrice(Number.isFinite(minor) ? minor : 0, currency),
            };
          })} />
          <LatestReplies rows={quotes.slice(0, 6).map((quote) => {
            const checks = replyChecks(quote, quotes, settings.priceAlertPercent);
            return {
              product: quote.productLabel || "Product",
              price: quote.unitPrice != null ? formatTonnePrice(toMinor(quote.unitPrice, quote.currency), quote.currency) : "No price",
              meta: `${quote.supplierName} · ${formatWhen(quote.receivedAt)} · ${quoteStatusLabel(quote.status)}`,
              tone: checks.includes("no_price") ? "bad" as const : checks.length ? "warn" as const : "muted" as const,
              href: `/admin/aq-zero/supplier-prices?quote=${quote.id}`,
            };
          })} />
          <FirmOfferEmptyCard count={openRequests} />
        </div>
      </div>
    </>
  );
}
