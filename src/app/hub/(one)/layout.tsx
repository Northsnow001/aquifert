import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { I18nProvider } from "@/components/app/i18n";
import { HubChrome } from "@/components/hub/hub-chrome";
import { MarketTicker, stanceOf, type TickerItem } from "@/components/hub/market-ticker";
import { SuspendedNotice } from "@/components/hub/suspended-notice";
import { AddressRefusedNotice } from "@/components/hub/address-refused-notice";
import { InAppAlertPopup } from "@/components/hub/in-app-alert";
import { TwoFactorReminder } from "@/components/hub/two-factor-reminder";
import { alertsForMember } from "@/lib/in-app-alerts/store";
import { twoFactorReminderDue } from "@/lib/two-factor-reminder";
import { isAdminUser } from "@/lib/admin-access";
import { canPreviewAqAnalytics, hasActiveSubscription } from "@/lib/aq-analytics-access";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { getAqModules } from "@/lib/aq-modules/store";
import { publishedTelex } from "@/lib/aq-modules/telex";
import { unlockedModules } from "@/lib/aq-modules/types";
import { getHubContent } from "@/lib/hub-content";
import { isLang, LANG_COOKIE } from "@/lib/i18n/locales";
import { getSessionAccess } from "@/lib/session";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { tradeFlags } from "@/lib/trade-execution/flags";

export const metadata: Metadata = {
  title: "Aquifert ONE",
  robots: { index: false, follow: false },
};

/** Read member data and page wording on the request. A static pass here is what leaves the page on the failed-load screen. */
export const dynamic = "force-dynamic";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const sessionPromise = getSessionAccess();
  const modulesPromise = getAqModules();
  const contentPromise = getHubContent();
  const { user, ban, addressRefused } = await sessionPromise;
  if (!user) redirect("/login");
  if (ban) return <SuspendedNotice email={user.email} />;
  if (addressRefused) return <AddressRefusedNotice email={user.email} />;
  const admin = isAdminUser(user);
  const [modules, content] = await Promise.all([modulesPromise, contentPromise]);
  const alerts = await alertsForMember(user.plan, {
    analytics: canPreviewAqAnalytics(user.email) || admin || hasActiveSubscription(user, "aq_analytics"),
    zero: canPreviewAqZero(user) || hasActiveSubscription(user, "aq_zero"),
  }).catch(() => []);
  const access = {
    analytics: canPreviewAqAnalytics(user.email) || admin || hasActiveSubscription(user, "aq_analytics"),
    zero: canPreviewAqZero(user) || hasActiveSubscription(user, "aq_zero"),
  };
  const unlocked = unlockedModules(modules.access, { plan: user.plan, admin });
  const jar = await cookies();
  const saved = jar.get(LANG_COOKIE)?.value;
  const ticker: TickerItem[] = [
    ...content.indicators.map((item) => ({ kind: "gauge" as const, key: `g-${item.name}`, name: item.name, tone: stanceOf(item.value), blurb: item.summary.trim() || item.note.trim() })),
    ...publishedTelex(content.telex, admin ? "all" : user.plan)
      .filter((item) => item.readable)
      .slice(0, 6)
      .map((item) => ({ kind: "telex" as const, key: `t-${item.id}`, product: item.product, headline: item.headline, href: `/hub/telex/${item.id}` })),
  ];
  return (
    <I18nProvider initial={isLang(saved) ? saved : "en"}>
      <HubChrome user={user} admin={admin} unlocked={unlocked} theme={parseTheme(jar.get(THEME_COOKIE)?.value)} ticker={<MarketTicker items={ticker} />} access={access} buyerTrades={tradeFlags().buyerTrades}>
        {twoFactorReminderDue({ enabled: user.emailTwoFactor === true, remindedAt: user.twoFactorRemindedAt }) ? <TwoFactorReminder /> : null}
        {children}
        <InAppAlertPopup alerts={alerts} />
      </HubChrome>
    </I18nProvider>
  );
}
