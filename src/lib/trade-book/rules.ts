import type { AuditAction, BookDocument, BookTrade, BookVersion, DocStatus, Party, StageLabel, TradeBook } from "@/lib/trade-book/types";

const MOVES: Record<DocStatus, DocStatus[]> = {
  draft: ["requested", "received", "converted", "ready_to_send"],
  requested: ["received"],
  received: ["verified", "discrepancy", "converted", "requested"],
  discrepancy: ["requested", "received", "verified"],
  verified: ["converted", "sent", "ready_to_sign"],
  converted: ["ready_to_send", "sent", "ready_to_sign"],
  ready_to_send: ["sent", "awaiting_signature"],
  sent: ["awaiting_signature", "signed", "signed_by_buyer"],
  awaiting_signature: ["signed_by_buyer", "signed"],
  signed_by_buyer: ["signed"],
  ready_to_sign: ["signed", "sent"],
  signed: [],
};

export function canMove(from: DocStatus, to: DocStatus) {
  return from === to || MOVES[from].includes(to);
}

export function moveStatus(doc: BookDocument, to: DocStatus) {
  if (!canMove(doc.status, to)) throw new Error(`A ${doc.status.replaceAll("_", " ")} document cannot move to ${to.replaceAll("_", " ")}.`);
  doc.status = to;
}

export function emptyBook(): TradeBook {
  return { trades: [], documents: [], versions: [], comparisons: [], requests: [], links: [], sends: [], signing: [], summaries: [], payments: [], audit: [], cadences: [], milestones: [], cargoMessages: [], templates: [], vesselTracks: [], vesselEvents: [], portalUpdates: [] };
}

export function contractsSigned(book: TradeBook, tradeId: string) {
  const docs = liveDocuments(book, tradeId);
  const sales = docs.find((doc) => doc.type === "sales_contract");
  const purchase = docs.find((doc) => doc.type === "purchase_contract");
  const buyerSigned = Boolean(sales && (sales.status === "signed_by_buyer" || sales.status === "signed"));
  const supplierSigned = Boolean(purchase && purchase.status === "signed");
  return buyerSigned && supplierSigned;
}

export function liveDocuments(book: TradeBook, tradeId: string) {
  return book.documents.filter((doc) => doc.tradeId === tradeId && !doc.removedAt).sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export function versionsOf(book: TradeBook, documentId: string) {
  return book.versions.filter((row) => row.documentId === documentId).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.versionNo - b.versionNo);
}

export function currentVersion(book: TradeBook, doc: BookDocument, side: "original" | "aquifert") {
  const id = side === "aquifert" ? doc.currentAquifertVersionId : doc.currentOriginalVersionId;
  return book.versions.find((row) => row.id === id) ?? null;
}

export function portalVersion(book: TradeBook, doc: BookDocument) {
  return currentVersion(book, doc, "aquifert") ?? (doc.counterparty === doc.clientAudience ? currentVersion(book, doc, "original") : null);
}

/** Documents the buyer summary may name. Supplier originals stay off until an Aquifert copy exists. */
export function buyerSummaryDocuments(book: TradeBook, tradeId: string) {
  return liveDocuments(book, tradeId).filter((doc) => {
    if (doc.type === "trade_summary") return false;
    if (doc.counterparty === "buyer") return true;
    return doc.clientAudience === "buyer" && Boolean(currentVersion(book, doc, "aquifert"));
  });
}

export function defaultVisible(type: string) {
  return ["sales_contract", "proforma_invoice", "payment_terms", "coa", "purchase_contract", "purchase_order", "trade_summary"].includes(type);
}

export function audienceFor(type: string, counterparty: Party): Party {
  if (type === "coa" || type === "trade_summary") return "buyer";
  return counterparty;
}

export function tradeStageLabel(book: TradeBook, trade: BookTrade): StageLabel {
  if (trade.stage === "discharge_complete") return "Discharge complete";
  if (trade.stage === "cargo_in_transit") return "Cargo in transit";
  if (trade.stage === "documents_complete") return "Documents complete";
  if (trade.stage === "execution_complete") return book.summaries.some((row) => row.tradeId === trade.id) ? "Discharge complete" : "Documents complete";
  if (contractsSigned(book, trade.id) && trade.stage === "execution") return "Documents complete";
  const docs = liveDocuments(book, trade.id);
  if (!docs.length) return "New trade";
  const sales = docs.find((doc) => doc.type === "sales_contract");
  const purchase = docs.find((doc) => doc.type === "purchase_contract");
  if (sales && (sales.status === "signed_by_buyer" || sales.status === "signed") && purchase && purchase.status !== "signed") return "Back-to-back signing";
  if (docs.some((doc) => doc.status === "requested")) return "Awaiting documents";
  if (docs.some((doc) => doc.status === "received" || doc.status === "discrepancy")) return "Files received";
  if (docs.some((doc) => doc.converts && (doc.status === "verified" || doc.status === "received") && !doc.currentAquifertVersionId)) return "Converting documents";
  if (docs.some((doc) => doc.status === "converted" || doc.status === "ready_to_send" || doc.status === "verified")) return "Ready to send";
  return "Awaiting documents";
}

export function listFilter(label: StageLabel): "awaiting" | "ready" | "signing" | "other" {
  if (label === "Awaiting documents" || label === "New trade" || label === "Files received") return "awaiting";
  if (label === "Ready to send" || label === "Converting documents") return "ready";
  if (label === "Back-to-back signing") return "signing";
  return "other";
}

export function progressOf(book: TradeBook, tradeId: string) {
  const docs = liveDocuments(book, tradeId);
  const done = docs.filter((doc) => ["verified", "converted", "ready_to_send", "sent", "awaiting_signature", "signed_by_buyer", "ready_to_sign", "signed"].includes(doc.status)).length;
  return { done, total: docs.length };
}

export function money(amount: number, currency: string) {
  return `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function priceLine(price: number, currency: string, incoterm: string) {
  return `${money(price, currency)} / MT ${incoterm}`;
}

export function contractValue(trade: BookTrade, side: Party) {
  const price = side === "buyer" ? trade.offer.sellPrice : trade.offer.buyPrice;
  return price * trade.quantityMt;
}

export function spreadOf(trade: BookTrade) {
  const perMt = trade.offer.sellPrice - trade.offer.buyPrice;
  return { perMt, total: perMt * trade.quantityMt };
}

export function offerStillValid(trade: BookTrade, now = new Date()) {
  const until = Date.parse(trade.offer.validUntil);
  return Number.isFinite(until) ? now.getTime() <= until : true;
}

export function acceptChecks(trade: BookTrade, now = new Date()) {
  return {
    buyer: Boolean(trade.offer.buyerConfirmedAt),
    supplier: Boolean(trade.offer.supplierConfirmedAt),
    valid: offerStillValid(trade, now),
  };
}

export function acceptReady(trade: BookTrade, now = new Date()) {
  const checks = acceptChecks(trade, now);
  return checks.buyer && checks.supplier && checks.valid && !trade.withdrawnAt && trade.stage === "negotiation";
}

export function buyerSafeText(trade: BookTrade, text: string) {
  const banned = [trade.supplier.company, trade.supplier.contact, trade.supplier.email, String(trade.offer.buyPrice), "margin", "gross spread"].filter(Boolean);
  return banned.some((item) => item && text.toLowerCase().includes(item.toLowerCase()));
}

export function supplierSafeText(trade: BookTrade, text: string) {
  const banned = [trade.buyer.company, trade.buyer.contact, trade.buyer.email, String(trade.offer.sellPrice)].filter(Boolean);
  return banned.some((item) => item && text.toLowerCase().includes(item.toLowerCase()));
}

export function rawCrossSend(version: BookVersion, recipient: Party) {
  if (recipient === "buyer" && version.kind === "supplier_raw") return true;
  if (recipient === "supplier" && version.kind === "buyer_raw") return true;
  return false;
}

export function badgeOf(version: BookVersion | null, createdInAquifert = false) {
  if (!version) return createdInAquifert ? "Created in Aquifert" : "";
  if (version.kind === "supplier_raw") return "Raw supplier file";
  if (version.kind === "buyer_raw") return "Raw buyer file";
  if (version.kind === "aquifert_edited") return "Edited by Aquifert";
  if (version.kind === "signed") return "Signed";
  if (version.kind === "aquifert_converted") return "Aquifert converted";
  return "Uploaded";
}

export function nextAction(doc: BookDocument) {
  if (doc.status === "draft" && doc.source === "create_in_aquifert") return "Create in Studio";
  if (doc.status === "draft") return "Request";
  if (doc.status === "requested") return "Send reminder";
  if (doc.status === "received" || doc.status === "discrepancy") return "Compare";
  if (doc.status === "verified" && doc.converts) return "Convert in Studio";
  if (doc.status === "ready_to_send" || doc.status === "converted" || doc.status === "verified") return "Send";
  if (doc.status === "awaiting_signature" || doc.status === "signed_by_buyer") return "Review signed copy";
  return "Open";
}

export function auditActionLabel(action: AuditAction) {
  return action;
}

const COMPLETE = new Set(["verified", "converted", "ready_to_send", "sent", "signed", "signed_by_buyer"]);

export function documentComplete(status: DocStatus) {
  return COMPLETE.has(status);
}
