import { DocumentStudioStart } from "@/components/admin/document-studio/start";
import { listStudioSessions } from "@/lib/document-studio/store";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function DocumentStudioPage() {
  const user = await getSession();
  const first = user?.firstName || user?.name.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const recent = (await listStudioSessions()).filter((session) => session.versions.length).slice(0, 6);
  return <DocumentStudioStart greeting={`${hello}, ${first}`} recent={recent.map((session) => ({ id: session.id, filename: session.filename, kind: session.kind, updatedAt: session.updatedAt }))} />;
}
