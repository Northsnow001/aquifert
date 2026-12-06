import { isAdminUser } from "@/lib/admin-access";
import { ProductOnboarding } from "@/components/hub/product-onboarding";
import { getPrefs } from "@/lib/aq-modules/members";
import { needsProductOnboarding, productPlan } from "@/lib/onboarding/gate";
import { requireAqAnalytics } from "@/lib/aq-preview";

export const dynamic = "force-dynamic";

export default async function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAqAnalytics("/hub/plans/aq-analytics");
  const prefs = await getPrefs(user);
  const demo = isAdminUser(user) && prefs.mockPlan === "growth" && user.plan !== "growth" && user.plan !== "enterprise";
  const plan = productPlan(user, prefs) ?? (demo ? "growth" : null);
  if (plan && (demo ? !prefs.onboardingDone : needsProductOnboarding(user, prefs))) {
    const gate = await ProductOnboarding({ plan });
    if (gate) return gate;
  }
  return children;
}
