export const STUDIO_KINDS = ["coa", "tds", "purchase_order", "purchase_contract", "documentary_instructions", "packing_list"] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];

export const STUDIO_KIND_LABEL: Record<StudioKind, string> = {
  coa: "COA",
  tds: "TDS",
  purchase_order: "Purchase order",
  purchase_contract: "Purchase contract",
  documentary_instructions: "Documentary instructions",
  packing_list: "Packing list",
};

export type StudioMessage = { role: "user" | "studio"; text: string; at: string };

export type StudioVersion = {
  n: number;
  at: string;
  note: string;
  fields: { label: string; value: string }[];
  body: string;
  issues: string[];
  suggestions: string[];
};

export type StudioSession = {
  id: string;
  kind: StudioKind;
  filename: string;
  contentType: string;
  sourceFileId: string;
  dealId?: string;
  offerId?: string;
  slot?: "coa" | "tds";
  messages: StudioMessage[];
  versions: StudioVersion[];
  savedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudioBook = { sessions: StudioSession[] };
