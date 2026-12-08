import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { AppHeading } from "@/components/hub/app-heading";
import { Tag } from "@/components/hub/kit";
import { getHubAccess } from "@/lib/aq-modules/access";
import { MODULES, PLAN_LABEL } from "@/lib/aq-modules/types";
import { getSiteContent } from "@/lib/site-content/store";

export const metadata: Metadata = { title: "AQ Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsHome() {
  const [{ modules, can }, site] = await Promise.all([getHubAccess(), getSiteContent()]);
  const cards = site.hubAnalytics.cards;
  return (
    <div className="flex flex-col gap-5 pb-2">
      <AppHeading page="hubAnalytics" />
      <div className="aq-stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {MODULES.map((item) => {
          const open = can(item.key);
          return (
            <Link key={item.key} href={item.href} className="aq-card aq-lift flex flex-col p-5 no-underline">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[16.5px] font-semibold text-ink">{item.label}</p>
                {open ? <Tag tone="green">{cards.included}</Tag> : <Tag tone="blue"><Lock className="h-3 w-3" aria-hidden /> {PLAN_LABEL[modules.access[item.key]]}</Tag>}
              </div>
              <p className="mt-1.5 flex-1 text-[14.5px] leading-relaxed text-mid">{item.pitch}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-blue">
                {open ? cards.open : cards.locked} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
