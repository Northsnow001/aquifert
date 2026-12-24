export const DOC_STATUSES = [
  "draft",
  "requested",
  "received",
  "discrepancy",
  "verified",
  "converted",
  "ready_to_send",
  "sent",
  "awaiting_signature",
  "signed_by_buyer",
  "ready_to_sign",
  "signed",
] as const;

export type DocStatus = (typeof DOC_STATUSES)[number];
export type Party = "buyer" | "supplier";
export type VersionKind = "supplier_raw" | "buyer_raw" | "uploaded_by_aquifert" | "aquifert_converted" | "aquifert_edited" | "signed";
export type LinkPurpose = "request" | "signed_copy" | "countersigned_copy";
export type AuditAction = "Accepted" | "Created" | "Requested" | "Shared" | "Uploaded" | "Flagged" | "Verified" | "Converted" | "Sent" | "Signed" | "Payment" | "Generated";
export type TradeStage = "negotiation" | "execution" | "execution_complete";
export type StageLabel = "New trade" | "Awaiting documents" | "Files received" | "Converting documents" | "Ready to send" | "Back-to-back signing" | "Execution complete";

export type TermKey = "commodity" | "quantity" | "price" | "incoterm_port" | "shipment" | "payment" | "packing";

export type TermFields = Partial<Record<TermKey, string>>;

export type BookParty = {
  company: string;
  contact: string;
  role: string;
  place: string;
  email: string;
};

export type FirmOffer = {
  issuedOn: string;
  validUntil: string;
  sellPrice: number;
  sellIncoterm: string;
  buyPrice: number;
  buyIncoterm: string;
  currency: string;
  paymentBuy: string;
  paymentSell: string;
  packing: string;
  inspection: string;
  shipment: string;
  buyerConfirmedAt: string;
  supplierConfirmedAt: string;
  acceptedAt: string;
  acceptedBy: string;
};

export type BookTrade = {
  id: string;
  ref: string;
  dealId: string;
  product: string;
  specification: string;
  quantityMt: number;
  tolerance: string;
  loadPort: string;
  dischargePort: string;
  shipmentWindow: string;
  buyer: BookParty;
  supplier: BookParty;
  offer: FirmOffer;
  stage: TradeStage;
  contextLockedAt: string;
  history: { at: string; side: "Buyer" | "Supplier" | "Aquifert"; line: string }[];
  withdrawnAt: string;
  createdAt: string;
};

export type BookDocument = {
  id: string;
  tradeId: string;
  name: string;
  type: string;
  counterparty: Party;
  source: "request" | "upload" | "create_in_aquifert" | "auto_generated";
  status: DocStatus;
  clientVisible: boolean;
  clientAudience: Party;
  converts: boolean;
  currentOriginalVersionId: string;
  currentAquifertVersionId: string;
  sortOrder: number;
  createdBy: string;
  createdAt: string;
  removedAt: string;
  requestedAt: string;
  linkSentTo: string;
  seenAt: string;
};

export type BookVersion = {
  id: string;
  documentId: string;
  tradeId: string;
  versionNo: number;
  kind: VersionKind;
  storageId: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  sourceChannel: "upload_link" | "email_reply" | "admin_upload" | "studio_save" | "system";
  derivedFromVersionId: string;
  signedByParty: string;
  signedAt: string;
  uploadedBy: string;
  createdAt: string;
  fields: TermFields;
  reference: string;
};

export type BookComparison = {
  versionId: string;
  term: TermKey;
  firmOfferValue: string;
  documentValue: string;
  match: boolean;
  editedValue: string;
  editedBy: string;
};

export type BookRequest = {
  id: string;
  tradeId: string;
  counterparty: Party;
  recipientEmail: string;
  cc: string;
  subject: string;
  body: string;
  bodyEdited: boolean;
  includeUploadLink: boolean;
  documentIds: string[];
  sentAt: string;
  sentBy: string;
};

export type BookLink = {
  id: string;
  tradeId: string;
  counterparty: Party;
  tokenHash: string;
  allowedDocumentIds: string[];
  purpose: LinkPurpose;
  expiresAt: string;
  revokedAt: string;
  lastUsedAt: string;
  createdAt: string;
};

export type BookSend = {
  id: string;
  tradeId: string;
  recipientParty: Party;
  to: string;
  cc: string;
  subject: string;
  body: string;
  attachmentVersionIds: string[];
  uploadButtonEnabled: boolean;
  uploadButtonText: string;
  rawFileAcknowledged: boolean;
  sentAt: string;
  sentBy: string;
  providerId: string;
};

export type BookSigning = {
  id: string;
  tradeId: string;
  checks: { buyerSigned: boolean; buyerDiVerified: boolean; prepaymentConfirmed: boolean };
  allMet: boolean;
  overrideReason: string;
  decidedBy: string;
  decidedAt: string;
};

export type BookSummary = {
  id: string;
  tradeId: string;
  versionId: string;
  audience: "buyer";
  generatedAt: string;
  publishedToPortal: boolean;
  emailedTo: string;
  emailedAt: string;
};

export type BookPayment = {
  id: string;
  tradeId: string;
  type: "buyer_prepayment";
  amount: number;
  currency: string;
  confirmedAt: string;
  confirmedBy: string;
};

export type BookAudit = {
  id: string;
  tradeId: string;
  at: string;
  actorType: "admin" | "buyer" | "supplier" | "system" | "finance";
  actorName: string;
  action: AuditAction;
  documentIds: string[];
  detail: string;
};

export type TradeBook = {
  trades: BookTrade[];
  documents: BookDocument[];
  versions: BookVersion[];
  comparisons: BookComparison[];
  requests: BookRequest[];
  links: BookLink[];
  sends: BookSend[];
  signing: BookSigning[];
  summaries: BookSummary[];
  payments: BookPayment[];
  audit: BookAudit[];
};

export const TERM_LABEL: Record<TermKey, string> = {
  commodity: "Commodity",
  quantity: "Quantity",
  price: "Price",
  incoterm_port: "Incoterm and port",
  shipment: "Shipment",
  payment: "Payment",
  packing: "Packing",
};

export const STATUS_LABEL: Record<DocStatus, string> = {
  draft: "Draft",
  requested: "Requested",
  received: "Received",
  discrepancy: "Discrepancy",
  verified: "Verified",
  converted: "Converted",
  ready_to_send: "Ready to send",
  sent: "Sent",
  awaiting_signature: "Awaiting signature",
  signed_by_buyer: "Signed by buyer",
  ready_to_sign: "Ready to sign",
  signed: "Signed",
};
