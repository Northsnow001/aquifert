import "server-only";

import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { canPreviewAqAnalytics } from "@/lib/aq-analytics-access";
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

/** The AQ Analytics desk. Only the two preview addresses can open it. Everyone else stays on the subscription page. */
export async function requireAqAnalytics(fallback: string) {
  const user = await getSession();
  if (!user || !canPreviewAqAnalytics(user.email)) redirect(fallback);
  return user;
}
