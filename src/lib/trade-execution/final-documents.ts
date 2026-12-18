import type { DeskOffer, SupplierAnswer, SupplierRequestLink } from "@/lib/desk-hitl/types";

export const FINAL_SLOTS = ["final_coa", "final_tds"] as const;
export type FinalSlot = (typeof FINAL_SLOTS)[number];

export const FINAL_CERT: Record<FinalSlot, "FINAL_COA" | "FINAL_TDS"> = {
  final_coa: "FINAL_COA",
  final_tds: "FINAL_TDS",
};

export const FINAL_DOC_ID: Record<FinalSlot, "final_coa" | "final_tds"> = {
  final_coa: "final_coa",
  final_tds: "final_tds",
};

export type FinalDocumentStatus =
  | "Not requested"
  | "Requested"
  | "Partially uploaded"
  | "Uploaded"
  | "Converted"
  | "Sent to buyer"
  | "Cancelled";

export function finalAnswer(offer: DeskOffer | null | undefined, slot: FinalSlot): SupplierAnswer | null {
  return offer?.finalQualityAnswers?.[slot] ?? null;
}

export function bothFinalUploaded(offer: DeskOffer | null | undefined) {
  return Boolean(finalAnswer(offer, "final_coa") && finalAnswer(offer, "final_tds"));
}

export function finalDocumentStatus(input: {
  request: SupplierRequestLink | null | undefined;
  cancelled?: boolean;
  coa: SupplierAnswer | null;
  tds: SupplierAnswer | null;
  converted: boolean;
  sent: boolean;
}): FinalDocumentStatus {
  if (input.cancelled && !input.request) return "Cancelled";
  if (!input.request) return "Not requested";
  if (input.sent) return "Sent to buyer";
  if (input.converted) return "Converted";
  const uploaded = Number(Boolean(input.coa)) + Number(Boolean(input.tds));
  if (uploaded === 2) return "Uploaded";
  if (uploaded === 1) return "Partially uploaded";
  return "Requested";
}

export function downloadFilename(reference: string, label: string) {
  const safe = (value: string) =>
    value
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 80);
  const ref = safe(reference) || "trade";
  const name = safe(label) || "document";
  return `${ref}_${name}.pdf`;
}
