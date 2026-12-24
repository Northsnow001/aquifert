export const STUDIO_KINDS = ["coa", "tds", "final_coa", "final_tds", "purchase_order", "purchase_contract", "documentary_instructions", "packing_list", "other"] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];

export const STUDIO_KIND_LABEL: Record<StudioKind, string> = {
  coa: "COA",
  tds: "TDS",
  final_coa: "Final COA",
  final_tds: "Final TDS",
  purchase_order: "Purchase order",
  purchase_contract: "Purchase contract",
  documentary_instructions: "Documentary instructions",
  packing_list: "Packing list",
  other: "Other",
};

export const STUDIO_SECTIONS = ["negotiation", "execution"] as const;
export type StudioSection = (typeof STUDIO_SECTIONS)[number];

export type StudioMessage = { role: "user" | "studio"; text: string; at: string };

export type StudioTable = {
  title?: string;
  headers: string[];
  rows: string[][];
};

export type StudioStyle = {
  /** Page colour as #RRGGBB. Absent means the usual white page. */
  background?: string;
};

export type StudioVersion = {
  n: number;
  at: string;
  note: string;
  fields: { label: string; value: string }[];
  body: string;
  tables?: StudioTable[];
  issues: string[];
  suggestions: string[];
  /** Desk instruction that produced this version. */
  instruction?: string;
  style?: StudioStyle;
};

export type StudioSave = {
  section: StudioSection;
  dealId: string;
  docId: string;
  version: number;
  at: string;
  actor: string;
  href: string;
};

export type StudioSession = {
  id: string;
  kind: StudioKind;
  otherName?: string;
  filename: string;
  contentType: string;
  sourceFileId: string;
  dealId?: string;
  offerId?: string;
  slot?: "coa" | "tds";
  /** Checklist row this conversion belongs to, when it was sent from trade execution. */
  docId?: string;
  messages: StudioMessage[];
  versions: StudioVersion[];
  currentVersion?: number;
  savedAt: string | null;
  saved?: StudioSave | null;
  busyAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudioBook = { sessions: StudioSession[] };
