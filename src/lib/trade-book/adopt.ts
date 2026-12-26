import "server-only";

import { tradePhase } from "@/components/admin/desk-shortlists/present";
import { readLibraryFile, putLibraryFile } from "@/lib/data/files";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { executionIds, inExecution } from "@/lib/trade-execution/service";
import { STANDARD_DOCS } from "@/lib/trade-book/catalogue";
import { bookId, nowIso } from "@/lib/trade-book/ids";
import { audienceFor, defaultVisible } from "@/lib/trade-book/rules";
import { changeTradeBook, readTradeBook } from "@/lib/trade-book/store";
import type { BookDocument, BookTrade, BookVersion, DocStatus, TradeBook } from "@/lib/trade-book/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const DOC_TYPES: Record<string, string> = {
  sales_contract: "sales_contract",
  proforma_invoice: "proforma_invoice",
  proforma: "proforma_invoice",
  documentary_instructions: "documentary_instructions",
  purchase_order: "purchase_order",
  purchase_contract: "purchase_contract",
  supplier_sales_contract: "purchase_contract",
  supplier_proforma: "purchase_order",
  coa: "coa",
  final_coa: "coa",
  tds: "tds",
  final_tds: "tds",
  packing_list: "packing_list",
  bill_of_lading: "bill_of_lading",
  bag_label: "bag_label",
};

function liveDeal(deal: DeskDeal, ids: Set<string>) {
  return deal.status !== "closed" && (inExecution(deal, ids) || tradePhase(deal) >= 2);
}

function tradeRef(deal: DeskDeal, book: TradeBook) {
  const shown = displayRfqCode(deal.requestId) || deal.id;
  if (!book.trades.some((trade) => trade.ref === shown)) return shown;
  return `${shown} · ${deal.id}`;
}

export function tradeFromDeal(deal: DeskDeal, book: TradeBook): BookTrade {
  const offer = selectedOffer(deal);
  const execution = deal.execution;
  const acceptedAt = deal.quoteAcceptedAt || deal.firmOffer?.sentAt || deal.updatedAt || nowIso();
  const sellPrice = Number(deal.buyerPrice ?? 0) || 0;
  const buyPrice = Number(offer?.unitPrice ?? 0) || 0;
  return {
    id: bookId("tb"),
    ref: tradeRef(deal, book),
    dealId: deal.id,
    product: deal.product || "Trade",
    specification: shownSpecification(deal.product, deal.specification || execution?.specification || "") || deal.product || "to confirm",
    quantityMt: Number(deal.quantityMt ?? offer?.quantityMt ?? 0) || 0,
    tolerance: "",
    loadPort: offer?.loadPort || execution?.origin || "Load port to confirm",
    dischargePort: execution?.destinationPort || deal.destination || "Discharge port to confirm",
    shipmentWindow: execution?.shipmentWindow || deal.shipmentWindow || "to confirm",
    buyer: {
      company: deal.buyerCompany || deal.buyerName || "Buyer",
      contact: deal.buyerName || deal.buyerCompany || "Buyer",
      role: "",
      place: deal.destination || "",
      email: deal.buyerEmail || "",
    },
    supplier: {
      company: offer?.supplierName || "Supplier to confirm",
      contact: offer?.supplierName || "Supplier",
      role: "",
      place: offer?.loadPort || execution?.origin || "",
      email: offer?.supplierEmail || "",
    },
    offer: {
      issuedOn: deal.firmOffer?.sentAt || acceptedAt,
      validUntil: "",
      sellPrice,
      sellIncoterm: execution?.incoterm || deal.incoterm || "CIF",
      buyPrice,
      buyIncoterm: offer?.incoterm || "FOB",
      currency: deal.currency || offer?.currency || "USD",
      paymentBuy: "to confirm",
      paymentSell: execution?.paymentTerms || "to confirm",
      packing: execution?.packing || deal.packing || "",
      inspection: execution?.inspection || "",
      shipment: execution?.shipmentWindow || deal.shipmentWindow || "",
      buyerConfirmedAt: acceptedAt,
      supplierConfirmedAt: offer?.receivedAt || acceptedAt,
      acceptedAt,
      acceptedBy: "Trade desk",
    },
    stage: "execution",
    contextLockedAt: acceptedAt,
    history: [{ at: acceptedAt, side: "Aquifert", line: "Opened in Trade Execution from the accepted firm offer." }],
    withdrawnAt: "",
    createdAt: deal.at || acceptedAt,
    vesselName: "",
    vesselImo: "",
    loadingWindowStart: "",
    loadingWindowEnd: "",
    arrivedAt: "",
    berthedAt: "",
    dischargedAt: "",
    outturnMt: 0,
  };
}

function statusFor(deal: DeskDeal, type: string): DocStatus {
  if (type === "sales_contract" && deal.salesContract?.status === "sent") return "sent";
  if (type === "proforma_invoice" && deal.pi?.status === "sent") return "sent";
  if (type === "purchase_order" && deal.supplierPackSentAt) return "sent";
  return "draft";
}

function addStandardDocuments(book: TradeBook, trade: BookTrade, deal: DeskDeal) {
  STANDARD_DOCS.forEach((item, index) => {
    const doc: BookDocument = {
      id: bookId("doc"),
      tradeId: trade.id,
      name: item.name,
      type: item.type,
      counterparty: item.party,
      source: item.created ? "create_in_aquifert" : "request",
      status: statusFor(deal, item.type),
      clientVisible: defaultVisible(item.type),
      clientAudience: audienceFor(item.type, item.party),
      converts: item.converts,
      currentOriginalVersionId: "",
      currentAquifertVersionId: "",
      sortOrder: index + 1,
      createdBy: "Trade desk",
      createdAt: nowIso(),
      removedAt: "",
      requestedAt: "",
      linkSentTo: "",
      seenAt: "",
    };
    book.documents.push(doc);
  });
}

async function attachFile(book: TradeBook, doc: BookDocument, fileId: string, fileName: string, mime: string, kind: BookVersion["kind"]) {
  try {
    const bytes = await readLibraryFile({ id: fileId, storedName: fileName }).catch(() => null);
    if (!bytes?.byteLength) return;
    const version: BookVersion = {
      id: bookId("ver"),
      documentId: doc.id,
      tradeId: doc.tradeId,
      versionNo: 1,
      kind,
      storageId: "",
      fileName: fileName.replace(/[^\w.\- ()&]+/g, "_") || "document.pdf",
      mime: mime || "application/pdf",
      sizeBytes: bytes.byteLength,
      sourceChannel: "admin_upload",
      derivedFromVersionId: "",
      signedByParty: "",
      signedAt: "",
      uploadedBy: "Trade desk",
      createdAt: nowIso(),
      fields: {},
      reference: "",
    };
    version.storageId = `tb-${version.id}`;
    await putLibraryFile(version.storageId, version.fileName, bytes, version.mime);
    book.versions.push(version);
    if (kind === "aquifert_converted") {
      doc.currentAquifertVersionId = version.id;
      if (doc.status === "draft") doc.status = "converted";
    } else {
      doc.currentOriginalVersionId = version.id;
      if (doc.status === "draft") doc.status = "received";
    }
  } catch (error) {
    console.error("[trade-book] copy deal file", fileId, error);
  }
}

async function copyDealFiles(book: TradeBook, trade: BookTrade, deal: DeskDeal) {
  const docs = book.documents.filter((doc) => doc.tradeId === trade.id);
  const byType = (type: string) => docs.find((doc) => doc.type === type);
  const manual = [...(deal.manualFiles ?? [])].sort((a, b) => Number(b.docId.startsWith("final_")) - Number(a.docId.startsWith("final_")));
  for (const file of manual) {
    const type = DOC_TYPES[file.docId];
    const doc = type ? byType(type) : null;
    if (!doc || doc.currentOriginalVersionId) continue;
    await attachFile(book, doc, file.fileId, file.filename, file.contentType, doc.counterparty === "supplier" ? "supplier_raw" : "buyer_raw");
  }
  for (const copy of deal.aquifertCopies ?? []) {
    const type = DOC_TYPES[copy.docId];
    const doc = type ? byType(type) : null;
    if (!doc || doc.currentAquifertVersionId) continue;
    await attachFile(book, doc, copy.fileId, copy.filename, copy.contentType, "aquifert_converted");
  }
  const offer = selectedOffer(deal);
  const quality: Array<["coa" | "tds", typeof offer]> = [["coa", offer], ["tds", offer]];
  for (const [type] of quality) {
    const source = offer?.documents?.[type] || offer?.documents?.[type === "coa" ? "final_coa" : "final_tds"];
    const doc = byType(type);
    if (!source?.fileId || !doc || doc.currentOriginalVersionId) continue;
    await attachFile(book, doc, source.fileId, source.filename, "application/pdf", "supplier_raw");
  }
}

/** Bring live desk trades into the trade book so Trade Execution opens the current workspace. */
export async function adoptExecutionDeals() {
  const book = await readTradeBook();
  const [deals, ids] = await Promise.all([listDeskDeals(), executionIds()]);
  const pending = deals.filter((deal) => liveDeal(deal, ids) && !book.trades.some((trade) => trade.dealId === deal.id));
  if (!pending.length) return;
  await changeTradeBook(async (current) => {
    for (const deal of pending) {
      if (current.trades.some((trade) => trade.dealId === deal.id)) continue;
      const trade = tradeFromDeal(deal, current);
      current.trades.push(trade);
      addStandardDocuments(current, trade, deal);
      await copyDealFiles(current, trade, deal);
      current.audit.push({
        id: bookId("aud"),
        tradeId: trade.id,
        at: nowIso(),
        actorType: "system",
        actorName: "System",
        action: "Accepted",
        documentIds: [],
        detail: `${trade.ref} opened in Trade Execution.`,
      });
    }
    return { book: current, result: true };
  });
}

export async function openTradeBook() {
  try {
    await adoptExecutionDeals();
  } catch (error) {
    console.error("[trade-book] adopt execution deals", error);
  }
  return readTradeBook();
}
