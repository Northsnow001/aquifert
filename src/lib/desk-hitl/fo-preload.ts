import type { DeskFoPack } from "@/lib/desk-hitl/types";

export type PreloadSource = { kind: "coa" | "tds"; filename: string; contentType: string; at: string };

export type PreloadAction = { id: string; source: PreloadSource; mode: "add" | "replace" };

export function preloadAttachmentId(offerId: string, kind: "coa" | "tds") {
  return `preload-${offerId}-${kind}`;
}

/** Which supplier COA and TDS files should join the firm-offer pack, and which old copies should leave. */
export function planQualityPreload(pack: DeskFoPack, offerId: string, sources: PreloadSource[]) {
  const seen = pack.seenQuality ?? {};
  const wanted = new Set(sources.map((source) => preloadAttachmentId(offerId, source.kind)));
  const dropIds = pack.attachments.filter((file) => file.id.startsWith("preload-") && !wanted.has(file.id)).map((file) => file.id);
  const actions: PreloadAction[] = [];
  for (const source of sources) {
    if (!source.filename || !source.at) continue;
    const id = preloadAttachmentId(offerId, source.kind);
    const current = pack.attachments.find((file) => file.id === id);
    if (current?.uploadedAt === source.at && current.filename === source.filename) continue;
    if (current) {
      actions.push({ id, source, mode: "replace" });
      continue;
    }
    if (seen[source.kind] === source.at) continue;
    const manual = pack.attachments.some((file) => file.kind === source.kind && file.id !== id && !dropIds.includes(file.id));
    if (manual) continue;
    actions.push({ id, source, mode: "add" });
  }
  return { actions, dropIds };
}
