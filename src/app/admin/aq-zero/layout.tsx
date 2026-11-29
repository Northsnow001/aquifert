import { redirect } from "next/navigation";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { getSession } from "@/lib/session";

export default async function AqZeroAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!canPreviewAqZero(user?.email)) redirect("/admin");
  return children;
}
