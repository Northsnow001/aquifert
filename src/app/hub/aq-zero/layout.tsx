import { Suspense } from "react";
import { AqZeroShell } from "@/components/aq-zero/portal/shell";
import { WelcomeTour } from "@/components/aq-zero/portal/welcome";
import { isAdminUser } from "@/lib/admin-access";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { memberProfile, memberRequests } from "@/lib/aq-zero/members";
import { listCatalogueProducts, loadSettings } from "@/lib/aq-zero/store";
import { nextReleaseLabel, showWelcome, welcomeFromAnswers, welcomeLists } from "@/lib/aq-zero/welcome";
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
  const ticker = (content?.indicators ?? []).slice(0, 4).map((item) => ({ key: item.name, label: item.name }));
  const visible = products.filter((product) => product.aqz_visible === true);
  return (
    <AqZeroShell
      firstName={first}
      initial={(first[0] || "A").toUpperCase()}
      dateLabel={dateLabel}
      nextRelease={nextReleaseLabel(settings.settings.updateDays, settings.settings.timeZone)}
      offerCount={openOffers}
      ticker={ticker}
      showTrades={isAdminUser(user) || tradeFlags().buyerTrades}
    >
      {children}
      <Suspense>
        <WelcomeTour
          open={showWelcome(profile?.onboarding_completed_at ? String(profile.onboarding_completed_at) : null, false)}
          firstName={first}
          initial={answers}
          products={visible.map((product) => ({ id: String(product.id), name: String(product.name), grade: String(product.grade || product.category || "") }))}
          lists={welcomeLists(settings.settings.welcomeOptions)}
        />
      </Suspense>
    </AqZeroShell>
  );
}
