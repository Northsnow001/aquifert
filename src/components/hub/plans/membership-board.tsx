"use client";

import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Crown, X } from "lucide-react";
import { startCheckout, openBillingPortal } from "@/app/hub/(one)/billing/actions";
import { AccountIntro } from "@/components/hub/kit";
import { MEMBERSHIP_OFFERS, offerState, type MembershipOffer, type MembershipTier } from "@/lib/aq-modules/membership";
import { splitLines } from "@/lib/site-content/normalize";
import type { SiteContent } from "@/lib/site-content/schema";
import type { Plan } from "@/lib/session-shared";
import type { ZeroSummary } from "@/lib/zero-types";

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

type OfferId = MembershipOffer["id"];

export function MembershipBoard({
  plan,
  admin = false,
  currentTier,
  copy,
}: {
  plan: Plan;
  admin?: boolean;
  /** Kept so existing callers still compile. Checkout replaced the waitlist dialog. */
  zero?: { name: string; email: string; success: string; last: ZeroSummary | null } | null;
  currentTier: MembershipTier | null;
  initialOffer?: OfferId | null;
  source?: string;
  copy: Pick<SiteContent["accountMembership"], "intro" | "sprout" | "harvest" | "scale" | "analytics" | "badges">;
}) {
  const stateOf = (offer: MembershipOffer) => offerState(offer, { plan, currentTier });

  return (
    <>
      <AccountIntro description={copy.intro.subtitle} />

      {plan === "core" ? (
        <p className="-mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-navy-50 px-4 py-2.5 text-[14.5px] text-navy-700">
          <Crown className="h-4 w-4 shrink-0 text-[#d9951f]" aria-hidden />
          <span className="min-w-0 flex-1">{copy.intro.freeNote}</span>
          <Link href="/hub/contact?topic=Membership" className="font-semibold text-blue no-underline hover:underline">
            {copy.intro.talk}
          </Link>
        </p>
      ) : null}

      <div className="@container">
        <div className="aq-stagger grid gap-5 pt-3 @xl:grid-cols-2 @5xl:grid-cols-4">
          {MEMBERSHIP_OFFERS.map((offer) => {
            const state = stateOf(offer);
            const card = copy[offer.id];
            const name = card.name || offer.name;
            const shortName = offer.tier ? name.replace(/^AQ Zero /, "") : name;
            const features = splitLines(card.features);
            const missing = splitLines(card.missing);
            const frame = state !== "open" ? "ring-2 ring-[#2fa865]" : offer.popular ? "border-2 border-teal-500 shadow-[0_18px_40px_-22px_rgb(79_127_114/0.7)]" : offer.plan === "growth" ? "border-2 border-navy-400" : "";
            const badge = state === "current" ? copy.badges.current : state === "included" ? copy.badges.included : offer.popular ? copy.badges.popular : null;
            const action = fill(plan === "enterprise" && offer.tier ? copy.badges.switch : copy.badges.select, { name: shortName });
            const buttonBase = "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-center text-[15px] font-semibold leading-snug transition active:scale-[0.98]";
            return (
              <section key={offer.id} aria-label={name} className={`aq-card relative flex flex-col p-6 transition-transform duration-200 hover:-translate-y-0.5 ${frame}`}>
                {badge ? (
                  <span
                    className={`absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.08em] text-white shadow-sm ${
                      state === "open" ? "bg-teal-500" : "bg-[#2fa865]"
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
                <h2 className="text-[18px] font-bold text-ink">{name}</h2>
                {card.tagline ? <p className="mt-0.5 text-[13.5px] text-dim">{card.tagline}</p> : null}
                <ul className="mt-5 space-y-2 text-[15px]">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-ink">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" aria-hidden /> {feature}
                    </li>
                  ))}
                  {missing.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-[#a3b0bd]">
                      <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <span>
                        {feature} <span className="sr-only">(not included)</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-6">
                  {state === "open" && offer.id === "analytics" && !admin ? (
                    <Link href="/hub/contact?topic=AQ%20Analytics" className={`${buttonBase} bg-navy-600 text-white no-underline shadow-[0_8px_18px_-10px_rgb(37_79_118/0.9)] hover:bg-navy-700`}>
                      {copy.intro.talk}
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                    </Link>
                  ) : state === "open" ? (
                    <form action={startCheckout}>
                      <input type="hidden" name="offer" value={offer.id} />
                      <button
                        type="submit"
                        aria-label={action}
                        className={`${buttonBase} text-white ${
                          offer.popular ? "bg-teal-500 shadow-[0_8px_18px_-10px_rgb(79_127_114/0.9)] hover:bg-teal-600" : "bg-navy-600 shadow-[0_8px_18px_-10px_rgb(37_79_118/0.9)] hover:bg-navy-700"
                        }`}
                      >
                        {action}
                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                      </button>
                    </form>
                  ) : (
                    <form action={openBillingPortal}>
                      <button type="submit" className={`${buttonBase} border border-[#2fa865] bg-[#f1faf4] text-[#1f7a45]`}>
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                        {copy.badges.current}
                      </button>
                    </form>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
