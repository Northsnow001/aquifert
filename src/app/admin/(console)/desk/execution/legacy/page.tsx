import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default function LegacyExecutionPage() {
  redirect("/admin/desk/execution");
}
