import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Info, Lock, LockOpen } from "lucide-react";
import { btnPrimary } from "@/components/app/form";
import { Tag } from "@/components/hub/kit";
import { ComparePlans } from "@/components/hub/plans/compare-plans";
import { planAllowances } from "@/components/hub/plans/load";
import { MembershipBoard } from "@/components/hub/plans/membership-board";
import { isPlan, longDay } from "@/components/hub/plans/shared";
import { BillingNotice } from "@/components/hub/billing-notice";
import { getHubAccess } from "@/lib/aq-modules/access";
import { isTier, TIER_LABEL, type MembershipOffer } from "@/lib/aq-modules/membership";
import { myMembershipRequests } from "@/lib/aq-modules/members";
import { MODULES, PLAN_LABEL } from "@/lib/aq-modules/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { isShown } from "@/lib/site-content/schema";
import { getSiteContent } from "@/lib/site-content/store";
import { findZeroRegistration } from "@/lib/zero-interest";
import { zeroSummary } from "@/lib/zero-types";

export const metadata: Metadata = { title: "Membership" };
export const dynamic = "force-dynamic";

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ plan?: string; tier?: string; from?: string; billing?: string }> }) {
  const [{ plan: planParam, tier: tierParam, from, billing }, { user, admin, modules, can }, site] = await Promise.all([searchParams, getHubAccess(), getSiteContent()]);
  const copy = site.accountMembership;
  const note = copy.messages;
  const statusCopy = {
    new: { label: note.receivedLabel, body: note.receivedBody },
    contacted: { label: note.progressLabel, body: note.progressBody },
    done: { label: note.doneLabel, body: note.doneBody },
  };
  const FAQ = copy.faq.items;
  const [allowances, requests, settings, registration] = await Promise.all([
    planAllowances(modules),
    myMembershipRequests(user),
    getDeskSettings(),
    findZeroRegistration(user),
  ]);
  const zero = settings.zero.showOnHub
    ? { name: user.name, email: user.email, success: settings.zero.success, last: registration ? zeroSummary(registration) : null }
    : null;

  const fromModule = MODULES.find((item) => item.key === from);
  const sorted = [...requests].sort((a, b) => b.at.localeCompare(a.at));
  const open = sorted.find((item) => item.status !== "done");
  const lastTier = sorted.find((item) => item.status === "done" && item.requestedPlan === "enterprise" && item.tier)?.tier ?? null;
  const currentTier = user.plan === "enterprise" ? lastTier : null;

  let initialOffer: MembershipOffer["id"] | null = null;
  if (isPlan(planParam) && !open) {
    // Waitlist sales surface: always open register interest for AQ Analytics / AQ Zero deep links.
    if (planParam === "growth") initialOffer = "analytics";
    if (planParam === "enterprise") initialOffer = isTier(tierParam) ? tierParam : "harvest";
  }

  return (
    <div className="flex flex-col gap-6 pb-2">
      <BillingNotice code={billing} />
      <div className="flex flex-col gap-4">
        <MembershipBoard plan={user.plan} admin={admin} zero={zero} currentTier={currentTier} initialOffer={initialOffer} source={from ?? ""} copy={{ intro: copy.intro, sprout: copy.sprout, harvest: copy.harvest, scale: copy.scale, analytics: copy.analytics, badges: copy.badges }} />
      </div>

      {fromModule ? (
        <div className="aq-rise flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-4">
          <span className="aq-chip flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white">
            {can(fromModule.key) ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </span>
          <div className="text-[15px] leading-relaxed text-mid">
            <p className="font-semibold text-ink">
              {can(fromModule.key)
                ? fill(note.openedIncluded, { module: fromModule.label })
                : fill(note.openedFrom, { module: fromModule.label, plan: PLAN_LABEL[modules.access[fromModule.key]] })}
            </p>
            <p>{fromModule.pitch}</p>
            {can(fromModule.key) ? (
              <Link href={fromModule.href} className="mt-1 inline-flex items-center gap-1 font-semibold text-blue no-underline hover:underline">
                {fill(note.openModule, { module: fromModule.label })} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {open ? (
        <div className="aq-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
          <span className="aq-chip aq-chip-amber flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white">
            <Clock className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 text-[15px]">
            <p className="font-semibold text-ink">
              {note.request} {open.tier ? `${TIER_LABEL[open.tier]} (${PLAN_LABEL.enterprise})` : PLAN_LABEL[open.requestedPlan]}{" "}
              <Tag tone={open.status === "new" ? "amber" : "blue"} className="ml-1 align-middle">
                {statusCopy[open.status].label}
              </Tag>
            </p>
            <p className="text-mid">
              {note.sent} {longDay(open.at)}. {statusCopy[open.status].body}
            </p>
          </div>
        </div>
      ) : null}

      {admin ? (
        <p className="flex items-start gap-2 rounded-xl bg-blue-light px-4 py-3 text-[14.5px] text-blue">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          {note.admin}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <ComparePlans plan={user.plan} allowances={allowances} access={modules.access} className={isShown(copy.faq) ? "lg:col-span-3" : "lg:col-span-5"} title={copy.compare.title} sub={copy.compare.sub} rows={copy.compare} />

        {isShown(copy.faq) ? <section className="lg:col-span-2" aria-labelledby="faq-title">
          <h2 id="faq-title" className="mb-3 text-[17px] font-semibold text-ink">
            {copy.faq.title || "Questions"}
          </h2>
          <div className="flex flex-col gap-2">
            {FAQ.map((item) => (
              <details key={item.q} className="aq-card group p-0 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[15px] font-semibold text-ink">
                  {item.q}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-s3 text-mid transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="px-4 pb-4 text-[14.5px] leading-relaxed text-mid">{item.a}</p>
              </details>
            ))}
          </div>
          <Link href="/hub/contact?topic=Membership" className={`${btnPrimary} mt-4 w-full`}>
            {copy.intro.talk} <ArrowRight className="h-4 w-4" />
          </Link>
        </section> : null}
      </div>
    </div>
  );
}
