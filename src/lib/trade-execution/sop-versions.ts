import "server-only";

import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { sopOf } from "@/lib/trade-execution/sop";

/** Keep the previous upload before a row is replaced. Sent files stay in storage. */
export async function keepManualVersion(deal: DeskDeal, docId: string): Promise<DeskDeal> {
  const previous = deal.manualFiles?.find((item) => item.docId === docId);
  if (!previous) return deal;
  const bytes = await readLibraryFile({ id: previous.fileId, storedName: previous.filename });
  if (!bytes?.byteLength) return deal;
  const fileId = `${previous.fileId}-v-${Date.now().toString(36)}`;
  await putLibraryFile(fileId, previous.filename, bytes, previous.contentType || "application/pdf");
  const sop = sopOf(deal);
  const versions = { ...sop.versions, [docId]: [...(sop.versions[docId] ?? []), { fileId, filename: previous.filename, at: previous.uploadedAt }] };
  return { ...deal, executionSop: { ...sop, versions } };
}

export async function keepCopyVersion(deal: DeskDeal, docId: string): Promise<DeskDeal> {
  const previous = deal.aquifertCopies?.find((item) => item.docId === docId);
  if (!previous) return deal;
  const bytes = await readLibraryFile({ id: previous.fileId, storedName: previous.filename });
  if (!bytes?.byteLength) return deal;
  const fileId = `${previous.fileId}-v-${Date.now().toString(36)}`;
  await putLibraryFile(fileId, previous.filename, bytes, previous.contentType || "application/pdf");
  const sop = sopOf(deal);
  const key = `${docId}:aquifert`;
  const versions = { ...sop.versions, [key]: [...(sop.versions[key] ?? []), { fileId, filename: previous.filename, at: previous.convertedAt }] };
  return { ...deal, executionSop: { ...sop, versions } };
}
