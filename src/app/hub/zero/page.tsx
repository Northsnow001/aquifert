import { redirect } from "next/navigation";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ZeroPortalPage() {
  const user = await getSession();
  if (!canPreviewAqZero(user?.email)) redirect("/hub/plans/aq-zero");
  redirect("/hub/aq-zero");
}
