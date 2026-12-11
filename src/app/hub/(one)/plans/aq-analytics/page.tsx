import type { Metadata } from "next";
import { Fragment } from "react";
import { Activity, Bell, BookOpen, Check, LineChart, Newspaper, Scale, Ship, X } from "lucide-react";
import { SalesHero } from "@/components/hub/sales-hero";
import { ClosingCta, CrossSell, HeroTitle, PlanAction, PlanLink, heroGhost, heroPrimary } from "@/components/hub/plans/sales";
import { PlanWaitlistButton } from "@/components/hub/plans/plan-waitlist-button";
import { BillingNotice } from "@/components/hub/billing-notice";
import { MockSubscribe } from "@/components/hub/mock-subscribe";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getPrefs } from "@/lib/aq-modules/members";
import { MODULES, PLAN_RANK, type ModuleKey } from "@/lib/aq-modules/types";
import { splitLines } from "@/lib/site-content/normalize";
import { MODULE_CARD_FIELDS, isShown, sectionOrder } from "@/lib/site-content/schema";
import { getSiteContent } from "@/lib/site-content/store";

export const metadata: Metadata = { title: "AQ Analytics" };
export const dynamic = "force-dynamic";

const MODULE_CARD: Record<ModuleKey, { icon: typeof LineChart; field: keyof typeof MODULE_CARD_FIELDS }> = {
  "aq-telex": { icon: Newspaper, field: "telex" },
  "market-data": { icon: LineChart, field: "marketData" },
  "aq-signal-pro": { icon: Activity, field: "signal" },
  "freight-analytics": { icon: Ship, field: "freight" },
  "supply-demand": { icon: Scale, field: "supplyDemand" },
  briefing: { icon: BookOpen, field: "briefing" },
  alerts: { icon: Bell, field: "alerts" },
};

const REGISTER = "/hub/account/membership?plan=growth&from=aq-analytics";

export default async function AqAnalyticsPlanPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const { billing } = await searchParams;
  const access = await getHubAccess();
  const [content, prefs] = await Promise.all([getSiteContent(), getPrefs(access.user)]);
  const { modules, admin } = access;
  const copy = content.aqAnalytics;
  const { hero, plan, crossSell, closing } = copy;
  const waitlist = {
    programme: "analytics" as const,
    name: access.user.name,
    email: access.user.email,
    success: "You are on the waitlist. We will email you when it opens.",
    registered: null,
    copy: content.hubOrder.waitlist,
  };
  const subscribed = access.user.plan === "growth" || access.user.plan === "enterprise" || (admin && prefs.mockPlan === "growth" && prefs.onboardingDone);
  const included = MODULES.filter((item) => PLAN_RANK.growth >= PLAN_RANK[modules.access[item.key]]);

  const blocks: Record<string, React.ReactNode> = {
    plan: (
      <section className="grid gap-6 lg:grid-cols-5" aria-label={`${plan.name} plan`}>
        <div className="relative flex flex-col rounded-[22px] border border-[#d7e3ea] bg-white p-7 shadow-[0_16px_40px_-28px_rgb(16_38_59/0.45)] lg:col-span-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e4ebf0] bg-[#f7fafb] text-[#5d7384]">
            <LineChart className="h-5 w-5" aria-hidden />
          </span>
          <h2 className="mt-4 text-[20px] font-bold text-ink">{plan.name}</h2>
          {plan.tagline ? <p className="text-[14px] text-dim">{plan.tagline}</p> : null}
          <ul className="mt-6 flex-1 space-y-2.5 border-t border-border pt-6 text-[15px] leading-relaxed">
            {splitLines(plan.features).map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-ink">
                <Check className="mt-1 h-4 w-4 shrink-0 text-teal-600" aria-hidden /> {feature}
              </li>
            ))}
            {splitLines(plan.missing).map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-[#a3b0bd]">
                <X className="mt-1 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {feature} <span className="sr-only">(not included)</span>
                </span>
              </li>
            ))}
          </ul>
          {subscribed ? (
            <PlanLink href="/hub/analytics" label={plan.openLabel} className={`${heroPrimary} mt-6 justify-center`} />
          ) : (
            <PlanWaitlistButton {...waitlist} label={plan.registerLabel || "Join the waitlist"} className={`${heroPrimary} mt-6 justify-center`} />
          )}
        </div>

        <ul className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-3">
          {included.map((item) => {
            const { icon: Icon, field } = MODULE_CARD[item.key];
            const pitch = plan[`${field}Pitch`];
            return (
              <li key={item.key} className="rounded-[18px] border border-[#e6ebef] bg-white p-5 shadow-[0_12px_32px_-26px_rgb(16_38_59/0.5)]">
                <Icon className="h-5 w-5 text-[#7d8d9c]" aria-hidden />
                <p className="mt-3 text-[16px] font-semibold text-ink">{plan[`${field}Name`]}</p>
                {pitch ? <p className="mt-1.5 text-[14px] leading-relaxed text-mid">{pitch}</p> : null}
              </li>
            );
          })}
        </ul>
      </section>
    ),
    flow: (
      <section className="rounded-[22px] border border-[#d7e3ea] bg-white p-7 shadow-[0_16px_40px_-28px_rgb(16_38_59/0.45)]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e4ebf0] bg-[#f7fafb] text-[#5d7384]">
          <Ship className="h-5 w-5" aria-hidden />
        </div>
        <h2 className="mt-4 text-[20px] font-bold text-ink">{copy.flow.title}</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-mid">{copy.flow.body}</p>
        <div className="mt-6 max-w-xs">
          <PlanWaitlistButton {...waitlist} programme="flow" label={copy.flow.button || "Join the waitlist"} className={`${heroPrimary} justify-center`} />
        </div>
      </section>
    ),
    crossSell: <CrossSell eyebrow={crossSell.eyebrow} line={crossSell.line} href={crossSell.buttonLink} cta={crossSell.buttonLabel} waitlist={{ ...waitlist, programme: "sprout" }} />,
    closing: (
      <ClosingCta title={closing.title} body={closing.body} gradient="linear-gradient(115deg, #16304D 0%, #254F76 55%, #2F6FB3 100%)" glow="-right-20 -top-24 bg-[#3AB0FF]/20">
        <PlanAction href={closing.primaryLink} label={closing.primaryLabel} className={heroPrimary} arrow waitlist={waitlist} />
        {!subscribed && closing.registerLabel ? <PlanWaitlistButton {...waitlist} label={closing.registerLabel} className={heroGhost} /> : null}
      </ClosingCta>
    ),
  };

  return (
    <div className="aq-plan -mx-3 flex w-[calc(100%+1.5rem)] flex-col gap-6 bg-[#eef1f4] px-3 py-2 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 lg:-mx-8 lg:w-[calc(100%+4rem)] lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <BillingNotice code={billing} />
      {admin ? <MockSubscribe subscribed={prefs.mockPlan === "growth" && prefs.onboardingDone} /> : null}
      <SalesHero src={hero.video} poster={hero.image} videoLabel={hero.label} eyebrow={hero.eyebrow} badge={hero.badge || undefined} title={<HeroTitle title={hero.title} highlight={hero.highlight} />} sub={hero.sub}>
        {subscribed ? (
          <PlanLink href="/hub/analytics" label={hero.openLabel} className={heroPrimary} arrow />
        ) : (
          <PlanWaitlistButton {...waitlist} label={hero.registerLabel || "Join the waitlist"} className={heroPrimary} />
        )}
        {!subscribed && /waitlist/i.test(hero.secondaryLabel) ? (
          <PlanWaitlistButton {...waitlist} label={hero.secondaryLabel} className={heroGhost} />
        ) : (
          <PlanAction href={hero.secondaryLink || REGISTER} label={hero.secondaryLabel} className={heroGhost} waitlist={waitlist} />
        )}
      </SalesHero>

      {sectionOrder("aqAnalytics", copy._order)
        .filter((key) => key in blocks && isShown(copy[key as keyof typeof copy] as { hidden?: true }))
        .map((key) => (
          <Fragment key={key}>{blocks[key]}</Fragment>
        ))}
      </div>
    </div>
  );
}
