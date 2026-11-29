import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function ZeroPortalPage() {
  redirect("/hub/aq-zero");
}
