import "server-only";

import { redirect } from "next/navigation";
import { hasActiveSubscription } from "@/lib/aq-analytics-access";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { memberAccess } from "@/lib/aq-zero/members";
import { aqZeroOn } from "@/lib/aq-zero/store";
import { getSession } from "@/lib/session";
import type { AqzAccess } from "@/lib/aq-zero/rules";
import type { SessionUser } from "@/lib/session-shared";

export async function aqZeroGate(path: string): Promise<{ user: SessionUser; access: AqzAccess }> {
  const user = await getSession();
  if (!user) redirect(`/login?redirect_to=${encodeURIComponent(path)}`);
  const preview = canPreviewAqZero(user);
  if (!preview && !hasActiveSubscription(user, "aq_zero")) redirect("/hub/plans/aq-zero");
  if (!(await aqZeroOn())) redirect("/hub/plans/aq-zero");
  const access = preview ? "active" : await memberAccess(user);
  if (access === "none") redirect("/hub/plans/aq-zero");
  return { user, access };
}
