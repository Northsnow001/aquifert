import "server-only";

import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { canPreviewAqAnalytics, hasActiveSubscription } from "@/lib/aq-analytics-access";
import { getSession } from "@/lib/session";

/** Admin-only gate for previews that are still closed. Trades is open to every member and shows that member's own records. */
export async function aqPreviewAccess() {
  const user = await getSession();
  return { user, allowed: isAdminUser(user) };
}

export async function requireAqPreview(fallback: string) {
  const access = await aqPreviewAccess();
  if (!access.allowed) redirect(fallback);
  return access.user;
}

/** The AQ Flow desk. Preview addresses, admins, and members on AQ Flow or AQ ZERO can open it. */
export async function requireAqAnalytics(fallback: string) {
  const user = await getSession();
  if (!user) redirect(fallback);
  if (canPreviewAqAnalytics(user.email) || isAdminUser(user) || hasActiveSubscription(user, "aq_analytics")) return user;
  redirect(fallback);
}
