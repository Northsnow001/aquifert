import { badgeOf, currentVersion, liveDocuments, nextAction, portalVersion, priceLine, progressOf, tradeStageLabel } from "@/lib/trade-book/rules";
import { STATUS_LABEL, type BookDocument, type BookTrade, type BookVersion, type TradeBook } from "@/lib/trade-book/types";

export type FileCell = { versionId: string; label: string; fileName: string; badge: string; badgeClass: string };

function badgeClass(version: BookVersion | null) {
  if (!version) return "";
  if (version.kind === "supplier_raw") return "supplier";
  if (version.kind === "buyer_raw") return "buyer";
  if (version.kind === "aquifert_edited") return "edited";
  if (version.kind === "aquifert_converted" || version.kind === "signed" || version.kind === "uploaded_by_aquifert") return "aquifert";
  return "aquifert";
}

export function fileCell(version: BookVersion | null): FileCell | null {
  if (!version) return null;
  return { versionId: version.id, label: `v${version.versionNo}`, fileName: version.fileName, badge: badgeOf(version), badgeClass: badgeClass(version) };
}

export type DocumentRow = {
  id: string;
  name: string;
  type: string;
  party: "buyer" | "supplier";
  audience: "buyer" | "supplier";
  status: string;
  statusLabel: string;
  next: string;
  visible: boolean;
  converts: boolean;
  source: string;
  requestedAt: string;
  linkSentTo: string;
  isNew: boolean;
  original: FileCell | null;
  aquifert: FileCell | null;
  visibilityNote: string;
};

export function documentRows(book: TradeBook, trade: BookTrade, seenBefore = ""): DocumentRow[] {
  return liveDocuments(book, trade.id).map((doc) => rowOf(book, trade, doc, seenBefore));
}

function rowOf(book: TradeBook, trade: BookTrade, doc: BookDocument, seenBefore: string): DocumentRow {
  const original = currentVersion(book, doc, "original");
  const aquifert = currentVersion(book, doc, "aquifert");
  const newest = [original?.createdAt, aquifert?.createdAt, doc.createdAt].filter(Boolean).sort().at(-1) || "";
  const page = doc.clientAudience === "buyer" ? "buyer" : "supplier";
  return {
    id: doc.id,
    name: doc.name,
    type: doc.type,
    party: doc.counterparty,
    audience: doc.clientAudience,
    status: doc.status,
    statusLabel: STATUS_LABEL[doc.status],
    next: nextAction(doc),
    visible: doc.clientVisible,
    converts: doc.converts,
    source: doc.source,
    requestedAt: doc.requestedAt,
    linkSentTo: doc.linkSentTo,
    isNew: !doc.seenAt && Boolean(original || doc.requestedAt || (seenBefore && newest > seenBefore)),
    original: fileCell(original),
    aquifert: fileCell(aquifert),
    visibilityNote: `${doc.clientVisible ? "Shown" : "Hidden"} on ${page}'s page${aquifert ? " · Aquifert copy" : ""}`,
  };
}

export function workspaceView(book: TradeBook, trade: BookTrade) {
  const documents = documentRows(book, trade);
  const progress = progressOf(book, trade.id);
  const complete = documents.filter((doc) => ["verified", "converted", "ready_to_send", "sent", "awaiting_signature", "signed_by_buyer", "ready_to_sign", "signed"].includes(doc.status)).length;
  const awaiting = documents.filter((doc) => doc.status === "requested").length;
  const shown = documents.filter((doc) => doc.visible).length;
  return {
    trade,
    stage: tradeStageLabel(book, trade),
    documents,
    progress,
    subtitle: documents.length ? `${documents.length} documents · ${complete} complete · ${awaiting} awaiting counterparty · ${shown} shown to clients` : "Nothing added yet.",
    sell: priceLine(trade.offer.sellPrice, trade.offer.currency, trade.offer.sellIncoterm),
    buy: priceLine(trade.offer.buyPrice, trade.offer.currency, trade.offer.buyIncoterm),
    audit: book.audit.filter((row) => row.tradeId === trade.id).sort((a, b) => b.at.localeCompare(a.at)),
    versions: book.versions.filter((row) => row.tradeId === trade.id),
    comparisons: book.comparisons,
    summary: book.summaries.find((row) => row.tradeId === trade.id) ?? null,
    payment: book.payments.find((row) => row.tradeId === trade.id) ?? null,
  };
}

export function portalDocuments(book: TradeBook, trade: BookTrade, audience: "buyer" | "supplier") {
  return liveDocuments(book, trade.id)
    .filter((doc) => doc.clientVisible && doc.clientAudience === audience)
    .map((doc) => {
      const version = portalVersion(book, doc);
      return {
        id: doc.id,
        name: doc.name,
        status: STATUS_LABEL[doc.status],
        versionId: version?.id || "",
        fileName: version?.fileName || "",
        summary: doc.type === "trade_summary",
      };
    })
    .filter((row) => row.versionId);
}
