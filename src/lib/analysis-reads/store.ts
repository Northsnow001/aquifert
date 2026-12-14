import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import type { AnalysisRead } from "@/lib/analysis-reads/stats";

function bookOf(raw: unknown): AnalysisRead[] {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { reads?: unknown }).reads)) return [];
  const reads: AnalysisRead[] = [];
  for (const row of (raw as { reads: unknown[] }).reads) {
    if (!row || typeof row !== "object") continue;
    const item = row as Partial<AnalysisRead>;
    if (typeof item.userId !== "string" || typeof item.noteId !== "string" || typeof item.at !== "string") continue;
    reads.push({ userId: item.userId, noteId: item.noteId, at: item.at, admin: item.admin === true });
  }
  return reads;
}

export async function listAnalysisReads() {
  return bookOf(await readDocument("analysis-reads"));
}

/** Records that this account opened the note. A repeat open stays as the same person. */
export async function recordAnalysisRead(input: { userId: string; noteId: string; admin: boolean }) {
  const at = new Date().toISOString();
  await updateDocument("analysis-reads", (current) => {
    const reads = bookOf(current);
    if (reads.some((row) => row.userId === input.userId && row.noteId === input.noteId)) return { reads };
    return { reads: [...reads, { userId: input.userId, noteId: input.noteId, at, admin: input.admin }] };
  });
}

export async function forgetAnalysisReads(userId: string) {
  if (!userId) return;
  await updateDocument("analysis-reads", (current) => ({ reads: bookOf(current).filter((row) => row.userId !== userId) }));
}
