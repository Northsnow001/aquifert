import "server-only";

import { redirect } from "next/navigation";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { memberAccess } from "@/lib/aq-zero/members";
import { aqZeroOn } from "@/lib/aq-zero/store";
import { getSession } from "@/lib/session";
import type { AqzAccess } from "@/lib/aq-zero/rules";
import type { SessionUser } from "@/lib/session-shared";

export async function aqZeroGate(path: string): Promise<{ user: SessionUser; access: AqzAccess }> {
  const user = await getSession();
  if (!user) redirect(`/login?redirect_to=${encodeURIComponent(path)}`);
  if (!canPreviewAqZero(user.email)) redirect("/hub/plans/aq-zero");
  if (!(await aqZeroOn())) redirect("/hub/plans/aq-zero");
  const access = await memberAccess(user);
  return { user, access: access === "none" ? "active" : access };
}
