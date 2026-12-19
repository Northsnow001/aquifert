import { notFound } from "next/navigation";
import { DocumentStudioWorkspace } from "@/components/admin/document-studio/workspace";
import { getStudioSession } from "@/lib/document-studio/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function DocumentStudioSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getStudioSession(id);
  if (!session) notFound();
  return <DocumentStudioWorkspace key={`${session.id}-${session.updatedAt}`} session={session} />;
}
