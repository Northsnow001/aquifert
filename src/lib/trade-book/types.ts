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
export type AuditAction = "Accepted" | "Created" | "Requested" | "Shared" | "Uploaded" | "Flagged" | "Verified" | "Converted" | "Sent" | "Signed" | "Payment" | "Generated" | "Moved" | "Scheduled" | "Replied" | "Filed" | "Milestone";
export type TradeStage = "negotiation" | "execution" | "documents_complete" | "cargo_in_transit" | "discharge_complete" | "execution_complete";
export type StageLabel = "New trade" | "Awaiting documents" | "Files received" | "Converting documents" | "Ready to send" | "Back-to-back signing" | "Documents complete" | "Cargo in transit" | "Discharge complete" | "Execution complete";
export type CargoTrigger = "now" | "at_datetime" | "after_supplier_reply" | "vessel_reaches" | "eta_moves_24h" | "every_3_days";
export type MilestoneGroup = "pre_shipment" | "loading_bl" | "voyage" | "arrival_discharge";
export type CargoDirection = "to_supplier" | "from_supplier" | "to_buyer";
export type CargoKind = "request" | "chaser" | "reply" | "buyer_update";
export type CargoStatus = "draft" | "scheduled" | "sent" | "received" | "cancelled";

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
  vesselName: string;
  vesselImo: string;
  loadingWindowStart: string;
  loadingWindowEnd: string;
  arrivedAt: string;
  berthedAt: string;
  dischargedAt: string;
  outturnMt: number;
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

export type BookCadence = {
  id: string;
  tradeId: string;
  startedAt: string;
  startedBy: string;
  timezone: string;
  chaseAfterDays: number;
  chaseMax: number;
  requireBuyerApproval: boolean;
};

export type BookMilestone = {
  id: string;
  cadenceId: string;
  tradeId: string;
  group: MilestoneGroup;
  key: string;
  name: string;
  hint: string;
  sortOrder: number;
  isCustom: boolean;
  supplierEnabled: boolean;
  supplierTrigger: CargoTrigger;
  supplierSendAt: string;
  buyerEnabled: boolean;
  buyerTrigger: CargoTrigger;
  buyerSendAt: string;
  status: "planned" | "in_progress" | "done";
  reachedAt: string;
  reachedSource: "tracking" | "admin" | "";
};

export type CargoAttachment = {
  id: string;
  fileName: string;
  mime: string;
  storageId: string;
  kind: VersionKind | "upload";
  versionId: string;
};

export type BookCargoMessage = {
  id: string;
  tradeId: string;
  milestoneId: string;
  direction: CargoDirection;
  kind: CargoKind;
  status: CargoStatus;
  to: string;
  cc: string;
  subject: string;
  body: string;
  bodyEdited: boolean;
  attachments: CargoAttachment[];
  scheduledFor: string;
  sentAt: string;
  providerMessageId: string;
  inReplyToId: string;
  threadKey: string;
  draftedFromMessageId: string;
  approvedBy: string;
  approvedAt: string;
  postToPortal: boolean;
  chaseCount: number;
  createdBy: string;
  createdAt: string;
};

export type BookTemplate = {
  id: string;
  tradeId: string;
  milestoneKey: string;
  audience: "supplier" | "buyer";
  subject: string;
  body: string;
  updatedBy: string;
};

export type BookVesselTrack = {
  id: string;
  tradeId: string;
  provider: string;
  vesselImo: string;
  lat: number;
  lon: number;
  speedKn: number;
  courseDeg: number;
  statusText: string;
  etaDestination: string;
  etaPrevious: string;
  distanceToGoNm: number;
  fetchedAt: string;
  waypoint: string;
};

export type BookVesselEvent = {
  id: string;
  tradeId: string;
  type: "departed" | "passed_waypoint" | "arrived_anchorage" | "berthed" | "discharge_complete" | "eta_changed";
  waypoint: string;
  at: string;
};

export type BookPortalUpdate = {
  id: string;
  tradeId: string;
  audience: "buyer";
  title: string;
  body: string;
  at: string;
  messageId: string;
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
  cadences: BookCadence[];
  milestones: BookMilestone[];
  cargoMessages: BookCargoMessage[];
  templates: BookTemplate[];
  vesselTracks: BookVesselTrack[];
  vesselEvents: BookVesselEvent[];
  portalUpdates: BookPortalUpdate[];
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
