import type { FirmOrderDraft } from "@/lib/firm-order/types";

export const DEAL_STATUSES = ["waiting_desk", "indication_sent", "negotiating", "firm_interest", "closed"] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export type DeskPiStatus = "review" | "sent";

export const FO_ATTACHMENT_KINDS = ["coa", "tds", "photo"] as const;
export type FoAttachmentKind = (typeof FO_ATTACHMENT_KINDS)[number];

export const FO_ATTACHMENT_LABEL: Record<FoAttachmentKind, string> = {
  coa: "COA",
  tds: "TDS",
  photo: "Photo",
};

/** Buyer-facing pack files. Never supplier cost sheets. */
export type DeskFoAttachment = {
  id: string;
  kind: FoAttachmentKind;
  filename: string;
  contentType: string;
  uploadedAt: string;
  /** Name shown in the repository. The stored file keeps its original name. */
  displayName?: string;
};

export type DeskFoPack = {
  attachments: DeskFoAttachment[];
  /** Matt confirmed the supplier OK’d this FO (WeChat until WF2 is wired). */
  supplierConfirmedAt: string | null;
  supplierConfirmedBy: string | null;
  /** Supplier file time already placed on the pack. A removal stays off until a newer file arrives. */
  seenQuality?: Partial<Record<"coa" | "tds", string>>;
};

/** Proforma parked on the deal for Matt. Buyer never sees this until he sends it. */
export type DeskPi = {
  status: DeskPiStatus;
  updatedAt: string;
  sentAt: string | null;
  sentTo: string | null;
  order: FirmOrderDraft;
};

export const DEAL_STATUS_LABEL: Record<DealStatus, string> = {
  waiting_desk: "Needs Matt",
  indication_sent: "Sent to buyer",
  negotiating: "Negotiating",
  firm_interest: "Firm interest",
  closed: "Closed",
};

export type BuyerPlan = "aq_one" | "aq_zero" | "aq_analytics";

export type OfferChannel = "email" | "wechat" | "whatsapp";

export type SupplierDoc = { filename: string; href: string; receivedAt: string; fileId?: string; displayName?: string };

/** A stable supplier form. `round` 2 means the next upload also appears on Trade execution. */
export type SupplierRequestLink = {
  token: string;
  sentAt: string;
  sentTo: string;
  round: 1 | 2;
  resentAt: string | null;
};

export type SupplierAnswer = {
  at: string;
  round: 1 | 2;
  /** Where this reply is reviewed. The second send of the same link is Trade execution. */
  destination: "close_trade" | "trade_execution";
  filename: string;
  contentType: string;
  fields: { label: string; value: string }[];
  note: string;
  /** What the supplier page contained that the Aquifert copy does not. */
  review?: { removed: { removed: string; replacement: string }[]; parsed?: boolean; saved?: boolean; parser?: number };
};

export type DeskReplyFile = {
  id: string;
  filename: string;
  contentType: string;
};

export type SupplierMessage = {
  id: string;
  at: string;
  from: "desk" | "supplier" | "system";
  channel: OfferChannel;
  text: string;
  actor?: string;
  files?: DeskReplyFile[];
};

export type DeskOffer = {
  id: string;
  supplierName: string;
  unitPrice: number;
  currency: string;
  incoterm: string;
  quantityMt: number | null;
  loadPort: string;
  destination: string;
  receivedAt: string;
  notes: string;
  wechatOpenId?: string;
  /** Absent on older deals, which stay on the shortlist. */
  shortlisted?: boolean;
  channel?: OfferChannel;
  product?: string;
  supplierEmail?: string;
  messages?: SupplierMessage[];
  /** One link for COA, TDS and product photos. Round 2 is a resend of that same link. */
  qualityRequest?: SupplierRequestLink | null;
  /** Separate link. The firm offer is never bundled with the quality documents. */
  firmOfferRequest?: SupplierRequestLink | null;
  /** Trade-execution link for Final COA and Final TDS. Never the typical quality link. */
  finalQualityRequest?: SupplierRequestLink | null;
  finalQualityCancelledAt?: string | null;
  qualityAnswers?: {
    coa?: SupplierAnswer | null;
    tds?: SupplierAnswer | null;
    photos?: SupplierAnswer | null;
  };
  finalQualityAnswers?: {
    final_coa?: SupplierAnswer | null;
    final_tds?: SupplierAnswer | null;
  };
  firmOfferAnswer?: SupplierAnswer | null;
  documents?: {
    coa?: SupplierDoc | null;
    tds?: SupplierDoc | null;
    photos?: SupplierDoc[];
    firmOffer?: SupplierDoc | null;
    final_coa?: SupplierDoc | null;
    final_tds?: SupplierDoc | null;
  };
};

export type IndicationDraft = {
  text: string;
  savedAt: string | null;
  savedBy: string | null;
};

export type FirmEmailDraft = {
  subject: string;
  note: string;
  /** The letter the buyer receives. Empty until the desk saves an edited copy. */
  body?: string;
  savedAt: string | null;
  savedBy: string | null;
};

export type DealSend = {
  id: string;
  at: string;
  actor: string;
  channel: string;
  to: string;
  subject: string;
  body: string;
};

export const SHIPMENT_STAGES = ["contract_signed", "sblc_issued", "cargo_ready", "loading", "sailed", "arrived", "discharged", "delivered"] as const;
export type ShipmentStage = (typeof SHIPMENT_STAGES)[number];

export const CADENCE_FREQUENCIES = ["Daily", "Every 2 days", "Twice a week", "Weekly"] as const;
export type CadenceFrequency = (typeof CADENCE_FREQUENCIES)[number];

/** Server-side shipment tracker and the two email cadences. Optional on older deals. */
export type DeskCadence = {
  enabled: boolean;
  frequency: CadenceFrequency;
  subject: string;
  body: string;
  nextRunAt: string | null;
  lastSentAt: string | null;
};

export type DeskFollowUp = {
  tracking: { stage: ShipmentStage | null; vessel: string; loadPort: string; eta: string };
  supplierCadence: DeskCadence;
  buyerCadence: DeskCadence;
};

/** Collected after YES. Buyer price stays on the deal; these are the commercial terms for PDFs. */
export type DeskExecution = {
  packing: string;
  origin: string;
  destinationPort: string;
  incoterm: string;
  shipmentWindow: string;
  paymentTerms: string;
  inspection: string;
  documentation: string;
  specification: string;
  urgency: string;
  notes: string;
  confirmedAt: string;
};

export type DeskMessage = {
  id: string;
  at: string;
  from: "desk" | "buyer" | "system";
  text: string;
  channel: "app" | "whatsapp" | "email";
  outboundStatus?: "queued" | "sent" | "failed";
  files?: DeskReplyFile[];
};

export type DeskDeal = {
  id: string;
  at: string;
  updatedAt: string;
  status: DealStatus;
  requestId: string;
  product: string;
  /** Product type captured on the buyer's request. */
  specification?: string;
  quantityMt: number | null;
  destination: string;
  incoterm: string;
  buyerName: string;
  buyerPhone: string;
  buyerCompany: string;
  /** From Buyers sheet / shortlist / firm-terms. FO Email (send to) uses this. */
  buyerEmail: string;
  /** Which membership this buyer is on. AQ Zero locks the margin and skips the indication. */
  buyerPlan?: BuyerPlan;
  packing?: string;
  shipmentWindow?: string;
  offers: DeskOffer[];
  selectedOfferId: string | null;
  marginPct: number | null;
  /** Set when the desk enters an amount per tonne instead of a percentage. */
  marginPerMt?: number | null;
  buyerPrice: number | null;
  currency: string;
  messages: DeskMessage[];
  /** n8n Wait resume URL, if WF8 is paused on this deal. */
  callbackUrl: string | null;
  /**
   * Set while this phone is collecting a different supply.
   * The locked request is left unchanged until they name it again.
   */
  newEnquiry?: { product: string; at: string } | null;
  firmInterestAt: string | null;
  /** Buyer kept this trade open and started another. Later lines stay off this trade until they name its id. */
  asideAt?: string | null;
  /** Buyer archived the trade before the sales contract. It is off the active list. */
  archivedAt?: string | null;
  /**
   * Matt is talking to the buyer on this indication.
   * Buyer messages stay on the desk until he hands the thread to the firm offer agent or ends it.
   */
  mattThread?: boolean;
  mattNotifiedAt?: string | null;
  /** WhatsApp firm-order agent terms. These fill FO / PI / contracts / supplier pack. */
  execution?: DeskExecution | null;
  /** Parked when terms are confirmed. Buyer does not see this until Matt sends. */
  firmOffer?: DeskPi | null;
  foPack?: DeskFoPack | null;
  /** Display names for repository files. The stored file is not moved or renamed. */
  documentNames?: Record<string, string>;
  pi?: DeskPi | null;
  salesContract?: DeskPi | null;
  supplierPackSentAt?: string | null;
  indicationDraft?: IndicationDraft | null;
  firmEmail?: FirmEmailDraft | null;
  sends?: DealSend[];
  /** Shipment tracker and email cadences. Absent until the desk sets them. */
  followUp?: DeskFollowUp | null;
  /** Set when the desk marks the quote accepted. Trade execution can start from this even before the execution tables exist. */
  quoteAcceptedAt?: string | null;
  /** A file the desk uploaded onto one document row. */
  manualFiles?: DeskManualFile[];
  /** Requests, sends, and replies for a document row, newest first. */
  docMail?: DeskDocMail[];
  /** Private pages where a buyer or supplier uploads one requested document. */
  docUploads?: DeskDocUpload[];
  /** Aquifert copies of supplier documents. The supplier original stays on the desk. */
  aquifertCopies?: DeskAquifertCopy[];
  /** Documents the desk added on this trade, then requested or sent. */
  customDocuments?: DeskCustomDocument[];
  /** Which document rows the buyer can open. Absent means a sent firm offer, proforma or sales contract stays visible. */
  buyerVisible?: Record<string, boolean>;
  /** Steps 0-15 of trade execution. Absent until the desk opens the guide. */
  executionSop?: import("@/lib/trade-execution/sop").ExecutionSop | null;
};

export type DeskCustomDocument = {
  id: string;
  title: string;
  party: "buyer" | "supplier";
  createdAt: string;
};

export type DeskManualFile = {
  docId: string;
  fileId: string;
  filename: string;
  contentType: string;
  uploadedAt: string;
};

export type DeskDocMail = {
  id?: string;
  docId: string;
  at: string;
  kind: "request" | "send" | "reply";
  party: "buyer" | "supplier";
  to: string;
  subject?: string;
  body?: string;
  /** Set on a reply: they confirmed receipt, asked for a change, or rejected the document. */
  outcome?: "received" | "changes" | "rejected";
};

export type DeskDocUpload = {
  token: string;
  docId: string;
  title: string;
  party: "buyer" | "supplier";
  email: string;
  createdAt: string;
};

export type DeskAquifertCopy = {
  docId: string;
  fileId: string;
  filename: string;
  contentType: string;
  convertedAt: string;
};

export type BuyerReplyKind = "agree" | "negotiate" | "chat";
