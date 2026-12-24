import { notFound } from "next/navigation";
import { DocumentStudioWorkspace } from "@/components/admin/document-studio/workspace";
import { getStudioSession } from "@/lib/document-studio/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function DocumentStudioSessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tradeRef?: string; documentId?: string; sourceVersionId?: string; returnTo?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const session = await getStudioSession(id);
  if (!session) notFound();
  const trade = query.tradeRef && query.documentId && query.sourceVersionId && query.returnTo?.startsWith("/admin/desk/execution/")
    ? { tradeRef: query.tradeRef, documentId: query.documentId, sourceVersionId: query.sourceVersionId, returnTo: query.returnTo }
    : null;
  return <DocumentStudioWorkspace key={`${session.id}-${session.updatedAt}`} session={session} trade={trade} />;
}
