import type { Metadata } from "next";
import Link from "next/link";
import { SalesHero } from "@/components/hub/sales-hero";
import { PlanLink, heroGhost, heroPrimary } from "@/components/hub/plans/sales";
import { BillingNotice } from "@/components/hub/billing-notice";
import { ManageBillingForm, SubscribeForm } from "@/components/hub/subscribe-form";
import { AqZeroStream, tierButton, tierButtonFeatured, tierButtonQuiet } from "@/components/aq-zero/stream";
import { isAdminUser } from "@/lib/admin-access";
import { createClient } from "@/lib/supabase/server";
import { getHubAccess } from "@/lib/aq-modules/access";
import { type MembershipTier } from "@/lib/aq-modules/membership";
import { myMembershipRequests } from "@/lib/aq-modules/members";
import { getSiteContent } from "@/lib/site-content/store";

export const metadata: Metadata = { title: "AQ Zero" };
export const dynamic = "force-dynamic";

const CONTACT = "/hub/contact?topic=AQ%20Zero";

export default async function AqZeroPlanPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const { billing } = await searchParams;
  const { user } = await getHubAccess();
  const member = !isAdminUser(user);
  const supabase = await createClient();
  const profile = supabase ? await supabase.from("profiles").select("membership_tier").eq("id", user.id).maybeSingle() : { data: null };
  const paidTier = user.plan === "enterprise" && (profile.data?.membership_tier === "sprout" || profile.data?.membership_tier === "harvest" || profile.data?.membership_tier === "scale") ? profile.data.membership_tier : null;
  const [requests, content] = await Promise.all([myMembershipRequests(user).catch(() => []), getSiteContent()]);
  const currentTier =
    user.plan === "enterprise" ? ([...requests].sort((a, b) => b.at.localeCompare(a.at)).find((item) => item.status === "done" && item.requestedPlan === "enterprise" && item.tier)?.tier ?? null) : null;
  const active = (tier: MembershipTier) => paidTier === tier || currentTier === tier;
  const { hero } = content.aqZero;

  const deskLink = (featured = false) => (
    <Link href={CONTACT} className={featured ? tierButtonFeatured : tierButton}>
      Talk to the Desk
    </Link>
  );
  const action = (tier: MembershipTier, label: string, featured = false) =>
    active(tier) ? (
      <ManageBillingForm className={tierButtonQuiet}>Manage billing</ManageBillingForm>
    ) : member ? (
      deskLink(featured)
    ) : (
      <SubscribeForm offer={tier} className={featured ? tierButtonFeatured : tierButton}>
        {label}
      </SubscribeForm>
    );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-8">
      <BillingNotice code={billing} />
      <SalesHero
        src={hero.video}
        poster={hero.image}
        videoLabel={hero.label}
        eyebrow="AQ Zero"
        badge={hero.badge || undefined}
        title="AQ ZERO + AQ Analytics for the entire fertiliser stream"
        sub="Trader level market analysis for the fertiliser market, designed to let you make an informed decision. Physical fertiliser available."
      >
        <PlanLink href="#plans" label="See the programmes" className={heroPrimary} arrow />
        <PlanLink href={CONTACT} label="Talk to the trade desk" className={heroGhost} />
      </SalesHero>

      <AqZeroStream
        framed
        sprout={action("sprout", "Start with Sprout")}
        harvest={action("harvest", "Go with Harvest", true)}
        scale={
          active("scale") ? (
            <ManageBillingForm className={tierButtonQuiet}>Manage billing</ManageBillingForm>
          ) : member ? (
            deskLink()
          ) : (
            <Link href={CONTACT} className={tierButton}>
              Talk to us
            </Link>
          )
        }
        registerHref="#plans"
        talkHref={CONTACT}
        closingHref={member ? CONTACT : "#plans"}
        closingLabel={member ? "Talk to the trade desk" : "Start with Sprout"}
        badges={{
          sprout: active("sprout") ? "Current plan" : undefined,
          harvest: active("harvest") ? "Current plan" : "Most chosen",
          scale: active("scale") ? "Current plan" : undefined,
        }}
      />
    </div>
  );
}
