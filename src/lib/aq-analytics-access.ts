import type { Plan } from "@/lib/session-shared";

/** The new AQ Analytics workspace. Everyone else keeps the subscription page. */
const AQ_ANALYTICS_PREVIEW_EMAILS = new Set(["ayodeji.ogunmola09@gmail.com", "kaytoba49@gmail.com"]);

export function canPreviewAqAnalytics(email: string | null | undefined) {
  return Boolean(email && AQ_ANALYTICS_PREVIEW_EMAILS.has(email.trim().toLowerCase()));
}

export type MockProductPlan = "growth" | "enterprise" | null;

/**
 * Active membership only. A past_due Stripe subscription is written back to AQ ONE,
 * so it does not grant access. BILLING_PAST_DUE_GRACE is reserved and defaults off.
 */
export function hasActiveSubscription(viewer: { plan: Plan } | null, product: "aq_analytics" | "aq_zero") {
  if (!viewer) return false;
  if (product === "aq_zero") return viewer.plan === "enterprise";
  return viewer.plan === "growth" || viewer.plan === "enterprise";
}

/** AQ Analytics tools: admins, AQ Analytics members (growth) and AQ ZERO (enterprise, which includes them). */
export function canSeeAqAnalytics(viewer: { plan: Plan; admin?: boolean } | null) {
  if (!viewer) return false;
  return Boolean(viewer.admin) || viewer.plan === "growth" || viewer.plan === "enterprise";
}

/** A paid plan, or an admin using the demo subscription. A member's saved demo flag does not open the product. */
export function hasAqAnalytics(viewer: { plan: Plan; admin?: boolean; mockPlan?: MockProductPlan }) {
  if (hasActiveSubscription(viewer, "aq_analytics")) return true;
  return Boolean(viewer.admin) && (viewer.mockPlan === "growth" || viewer.mockPlan === "enterprise");
}

/** AQ Zero opens once that membership is active. AQ Analytics alone does not include it. */
export function hasAqZero(viewer: { plan: Plan; mockPlan?: MockProductPlan }) {
  return hasActiveSubscription(viewer, "aq_zero");
}
