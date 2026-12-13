import { redirect } from "next/navigation";
import { hasActiveSubscription } from "@/lib/aq-analytics-access";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ZeroPortalPage() {
  const user = await getSession();
  if (!user || !hasActiveSubscription(user, "aq_zero")) redirect("/hub/plans/aq-zero");
  redirect("/hub/aq-zero");
}
