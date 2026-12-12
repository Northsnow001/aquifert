import type { Metadata } from "next";
import { ZeroSalesPage } from "@/components/hub/plans/zero-sales";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { getSiteContent } from "@/lib/site-content/store";
import { findZeroRegistration } from "@/lib/zero-interest";
import { zeroSummary } from "@/lib/zero-types";

export const metadata: Metadata = { title: "AQ Zero" };
export const dynamic = "force-dynamic";

export default async function AqZeroPlanPage() {
  const { user } = await getHubAccess();
  const [registration, content, settings] = await Promise.all([
    findZeroRegistration(user).catch(() => null),
    getSiteContent(),
    getDeskSettings(),
  ]);

  return (
    <ZeroSalesPage
      waitlist={{
        programme: "sprout",
        name: user.name,
        email: user.email,
        success: settings.zero.success,
        registered: registration ? zeroSummary(registration) : null,
        copy: content.hubOrder.waitlist,
      }}
    />
  );
}
