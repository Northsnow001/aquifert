import { Suspense } from "react";
import { InAppAlertPopup } from "@/components/hub/in-app-alert";
import { alertsForMember } from "@/lib/in-app-alerts/store";
import { ZeroShell } from "@/components/aq-zero-design/layout/ZeroShell";
import { WelcomeDesign } from "@/components/aq-zero/portal/welcome-design";
import "@/components/aq-zero/portal/aqz.css";
import { stanceOf, type TickerItem } from "@/components/hub/market-ticker";
import { isAdminUser } from "@/lib/admin-access";
import { publishedTelex } from "@/lib/aq-modules/telex";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { memberProfile, memberRequests } from "@/lib/aq-zero/members";
import { listCatalogueProducts, loadSettings } from "@/lib/aq-zero/store";
import { nextReleaseLabel, productImage, showWelcome, welcomeFromAnswers, welcomeLists } from "@/lib/aq-zero/welcome";
import { getHubContent } from "@/lib/hub-content";

export const dynamic = "force-dynamic";

export default async function AqZeroLayout({ children }: { children: React.ReactNode }) {
  const { user } = await aqZeroGate("/hub/aq-zero");
  const [profile, requests, settings, products, content] = await Promise.all([
    memberProfile(user.id),
    memberRequests(user.id),
    loadSettings(),
    listCatalogueProducts(),
    getHubContent().catch(() => null),
  ]);
  const answers = welcomeFromAnswers(profile?.answers);
  const first = user.firstName || user.name.split(" ")[0] || "there";
  const openOffers = requests.filter((request) => ["submitted", "sent", "offers"].includes(String(request.status))).length;
  const dateLabel = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(new Date());
  const ticker: TickerItem[] = content ? [
    ...content.indicators.map((item) => ({ kind: "gauge" as const, key: `g-${item.name}`, name: item.name, tone: stanceOf(item.value), blurb: item.summary.trim() || item.note.trim() })),
    ...publishedTelex(content.telex, isAdminUser(user) ? "all" : user.plan).filter((item) => item.readable).slice(0, 6).map((item) => ({ kind: "telex" as const, key: `t-${item.id}`, product: item.product, headline: item.headline, href: `/hub/telex/${item.id}` })),
  ] : [];
  const menu = [
    { href: "/hub", label: "Dashboard", exact: true },
    { href: "/hub/tools", label: "Client suite" },
    { href: "/hub/tools/analytics", label: "AQ Flow" },
    { href: "/hub/aq-zero", label: "AQ Zero" },
    { href: "/hub/nitrogen-report", label: "Nitrogen report" },
    { href: "/hub/aq-zero/catalogue", label: "Order fertiliser" },
    { href: "/hub/community-call", label: "Market call" },
    ...(isAdminUser(user) ? [{ href: "/hub/trade", label: "Trades" }] : []),
    { href: "/hub/order-desk", label: "Trade desk" },
  ];
  const visible = products.filter((product) => product.aqz_visible === true);
  const alerts = await alertsForMember(user.plan, { analytics: false, zero: true }).catch(() => []);
  const choices = welcomeLists(settings.settings.welcomeOptions);
  return (
    <ZeroShell
      dateLabel={dateLabel}
      initial={(first[0] || "A").toUpperCase()}
      name={user.name || first}
      menu={menu}
      ticker={ticker}
      offerCount={openOffers}
      nextRelease={nextReleaseLabel(settings.settings.updateDays, settings.settings.timeZone)}
    >
      {children}
      <InAppAlertPopup alerts={alerts} />
      <Suspense>
        <WelcomeDesign
          open={showWelcome(profile?.onboarding_completed_at ? String(profile.onboarding_completed_at) : null, false)}
          firstName={first}
          initial={answers}
          products={visible.map((product) => ({
            id: String(product.name),
            label: String(product.name),
            spec: String(product.grade || product.category || ""),
            image: productImage(String(product.name), String(product.category || "")),
          }))}
          lists={{ biz: [...choices.biz], ctry: [...choices.ctry], orig: [...choices.orig], reg: [...choices.reg], port: [...choices.port], top: [...choices.top], freq: [...choices.freq] }}
        />
      </Suspense>
    </ZeroShell>
  );
}
