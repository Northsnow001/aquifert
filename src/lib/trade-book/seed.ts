import "server-only";

import { putLibraryFile } from "@/lib/data/files";
import { audienceFor, defaultVisible, emptyBook } from "@/lib/trade-book/rules";
import { placeholderPdf } from "@/lib/trade-book/pdf";
import { changeTradeBook, readTradeBook } from "@/lib/trade-book/store";
import type { BookDocument, BookTrade, BookVersion, DocStatus, Party, TermFields, TradeBook, VersionKind } from "@/lib/trade-book/types";

export type SeedStage = "negotiation" | "new" | "awaiting" | "received" | "converted" | "signed" | "documents" | "complete";

function demoTrade(stage: BookTrade["stage"]): BookTrade {
  return {
    id: "tb-0142",
    ref: "AQ-TR-2026-0142",
    dealId: "",
    product: "Calcium Nitrate Granular",
    specification: "Calcium Nitrate Granular",
    quantityMt: 5000,
    tolerance: "±5%",
    loadPort: "Qingdao, China",
    dischargePort: "Apapa, Lagos",
    shipmentWindow: "January to February 2027",
    buyer: { company: "Sample Agro Ltd", contact: "Ada Okafor", role: "Procurement", place: "Lagos, Nigeria", email: "ada@sampleagro.example.com" },
    supplier: { company: "Sample Fertiliser Co.", contact: "Li Wei", role: "Export Sales", place: "Qingdao, China", email: "liwei@samplefert.example.com" },
    offer: {
      issuedOn: "2026-12-19T11:00:00.000Z",
      validUntil: "2026-12-24T17:00:00.000Z",
      sellPrice: 410,
      sellIncoterm: "CIF Apapa",
      buyPrice: 380,
      buyIncoterm: "CFR Apapa",
      currency: "USD",
      paymentBuy: "Irrevocable LC at sight",
      paymentSell: "30% prepayment, 70% against copy of B/L",
      packing: "50 kg PP bags with PE liner",
      inspection: "SGS at load port, final as to quality and weight",
      shipment: "January to February 2027",
      buyerConfirmedAt: "2026-12-17T16:05:00.000Z",
      supplierConfirmedAt: "2026-12-16T09:30:00.000Z",
      acceptedAt: stage === "negotiation" ? "" : "2026-12-20T09:00:00.000Z",
      acceptedBy: stage === "negotiation" ? "" : "Trade desk",
    },
    stage,
    contextLockedAt: stage === "negotiation" ? "" : "2026-12-20T09:00:00.000Z",
    history: [
      { at: "2026-12-14T10:20:00.000Z", side: "Buyer", line: "Asked for 5,000 MT at USD 398.00 / MT CIF Apapa." },
      { at: "2026-12-15T08:45:00.000Z", side: "Supplier", line: "Offered USD 392.00 / MT CFR Apapa, LC at sight." },
      { at: "2026-12-15T14:10:00.000Z", side: "Aquifert", line: "Countered the supplier at USD 375.00 / MT CFR." },
      { at: "2026-12-16T09:30:00.000Z", side: "Supplier", line: "Final supplier price USD 380.00 / MT CFR, shipment Jan to Feb 2027." },
      { at: "2026-12-17T16:05:00.000Z", side: "Buyer", line: "Agreed USD 410.00 / MT CIF with 30% prepayment." },
      { at: "2026-12-19T11:00:00.000Z", side: "Aquifert", line: "Firm offer issued to both sides; both confirmed by email." },
    ],
    withdrawnAt: "",
    createdAt: "2026-12-19T11:00:00.000Z",
    vesselName: "MV Sample Voyager",
    vesselImo: "",
    loadingWindowStart: "8 January 2027",
    loadingWindowEnd: "10 January 2027",
    arrivedAt: "",
    berthedAt: "",
    dischargedAt: "",
    outturnMt: 0,
  };
}

function sideTrade(id: string, ref: string, product: string, spec: string, qty: number, buyer: string, supplier: string, stageLabel: "ready" | "signing"): BookTrade {
  const trade = demoTrade("execution");
  return {
    ...trade,
    id,
    ref,
    product,
    specification: spec,
    quantityMt: qty,
    buyer: { ...trade.buyer, company: buyer, email: `buyer@${id}.example.com` },
    supplier: { ...trade.supplier, company: supplier, email: `supplier@${id}.example.com` },
    offer: { ...trade.offer, acceptedAt: "2026-12-18T09:00:00.000Z" },
    history: [],
    createdAt: "2026-12-18T09:00:00.000Z",
  };
  void stageLabel;
}

async function putPdf(version: BookVersion, lines: string[]) {
  const bytes = await placeholderPdf(version.fileName, lines);
  version.sizeBytes = bytes.byteLength;
  await putLibraryFile(version.storageId, version.fileName, bytes, "application/pdf");
}

function doc(tradeId: string, partial: Partial<BookDocument> & Pick<BookDocument, "id" | "name" | "type" | "counterparty" | "status">): BookDocument {
  return {
    tradeId,
    source: "request",
    clientVisible: defaultVisible(partial.type),
    clientAudience: audienceFor(partial.type, partial.counterparty),
    converts: ["purchase_contract", "coa", "tds", "documentary_instructions", "packing_list"].includes(partial.type),
    currentOriginalVersionId: "",
    currentAquifertVersionId: "",
    sortOrder: 0,
    createdBy: "Trade desk",
    createdAt: "2026-12-20T09:04:00.000Z",
    removedAt: "",
    requestedAt: "",
    linkSentTo: "",
    seenAt: "2026-12-24T00:00:00.000Z",
    ...partial,
  };
}

export async function seedTradeBook(stage: SeedStage = "negotiation") {
  const book = emptyBook();
  const tradeStage = stage === "negotiation" ? "negotiation" : stage === "documents" ? "documents_complete" : stage === "complete" ? "discharge_complete" : "execution";
  const trade = demoTrade(tradeStage);
  book.trades.push(trade);
  const readyTrade = sideTrade("tb-0139", "AQ-TR-2026-0139", "Urea", "Urea 46%", 12000, "Sample Farms Ltd", "Sample Chem Co.", "ready");
  const signingTrade = sideTrade("tb-0131", "AQ-TR-2026-0131", "NPK", "NPK 15-15-15", 8000, "Sample Agri Co-op", "Sample Nutrients Ltd", "signing");
  book.trades.push(readyTrade, signingTrade);
  const readyDocs: Array<[string, string, Party, DocStatus]> = [
    ["Sales Contract", "sales_contract", "buyer", "converted"],
    ["Proforma Invoice", "proforma_invoice", "buyer", "ready_to_send"],
    ["Documentary Instructions", "documentary_instructions", "buyer", "verified"],
    ["Payment Terms Confirmation", "payment_terms", "buyer", "verified"],
    ["Purchase Contract", "purchase_contract", "supplier", "converted"],
    ["Certificate of Analysis", "coa", "supplier", "converted"],
    ["Purchase Order", "purchase_order", "supplier", "ready_to_send"],
    ["Bag / Label Design", "bag_label", "supplier", "verified"],
  ];
  readyDocs.forEach(([name, type, party, status], index) => {
    book.documents.push(doc(readyTrade.id, { id: `doc-0139-${index}`, name, type, counterparty: party, status, sortOrder: index + 1 }));
  });
  const signingDocs: Array<[string, string, Party, DocStatus]> = [
    ["Sales Contract", "sales_contract", "buyer", "signed_by_buyer"],
    ["Proforma Invoice", "proforma_invoice", "buyer", "sent"],
    ["Documentary Instructions", "documentary_instructions", "buyer", "verified"],
    ["Payment Terms Confirmation", "payment_terms", "buyer", "verified"],
    ["Purchase Contract", "purchase_contract", "supplier", "ready_to_sign"],
    ["Certificate of Analysis", "coa", "supplier", "sent"],
    ["Purchase Order", "purchase_order", "supplier", "sent"],
    ["Bag / Label Design", "bag_label", "supplier", "verified"],
  ];
  signingDocs.forEach(([name, type, party, status], index) => {
    book.documents.push(doc(signingTrade.id, { id: `doc-0131-${index}`, name, type, counterparty: party, status, sortOrder: index + 1 }));
  });

  const addVersion = async (documentId: string, n: number, kind: VersionKind, fileName: string, fields: TermFields, party: Party | "aquifert") => {
    const version: BookVersion = {
      id: `${documentId}-v${n}-${kind}`,
      documentId,
      tradeId: trade.id,
      versionNo: n,
      kind,
      storageId: `tb-${documentId}-v${n}-${kind}`,
      fileName,
      mime: "application/pdf",
      sizeBytes: 0,
      sourceChannel: kind === "aquifert_converted" ? "studio_save" : "admin_upload",
      derivedFromVersionId: "",
      signedByParty: kind === "signed" ? party : "",
      signedAt: kind === "signed" ? "2026-12-23T16:30:00.000Z" : "",
      uploadedBy: party === "supplier" ? trade.supplier.contact : party === "buyer" ? trade.buyer.contact : "Trade desk",
      createdAt: `2026-12-2${Math.min(3, n)}T10:00:00.000Z`,
      fields,
      reference: "",
    };
    await putPdf(version, Object.entries(fields).map(([key, value]) => `${key}: ${value}`));
    book.versions.push(version);
    return version;
  };

  if (stage !== "negotiation" && stage !== "new") {
    const buyFields: TermFields = { commodity: trade.product, quantity: "5,000 MT ±5%", price: "USD 380.00 / MT", incoterm_port: "CFR Apapa, Lagos", shipment: trade.shipmentWindow, payment: trade.offer.paymentBuy, packing: trade.offer.packing };
    const sales = doc(trade.id, { id: "doc-sales", name: "Sales Contract", type: "sales_contract", counterparty: "buyer", status: stage === "signed" || stage === "documents" || stage === "complete" ? "signed_by_buyer" : "draft", source: "create_in_aquifert", sortOrder: 1 });
    const proforma = doc(trade.id, { id: "doc-pi", name: "Proforma Invoice", type: "proforma_invoice", counterparty: "buyer", status: "ready_to_send", source: "upload", sortOrder: 2 });
    const di = doc(trade.id, { id: "doc-di", name: "Documentary Instructions", type: "documentary_instructions", counterparty: "buyer", status: stage === "awaiting" ? "requested" : "verified", clientVisible: false, sortOrder: 3, requestedAt: "2026-12-20T09:30:00.000Z", linkSentTo: trade.buyer.contact });
    const terms = doc(trade.id, { id: "doc-terms", name: "Payment Terms Confirmation", type: "payment_terms", counterparty: "buyer", status: stage === "awaiting" ? "requested" : "verified", sortOrder: 4, requestedAt: "2026-12-20T09:40:00.000Z", linkSentTo: trade.buyer.contact });
    const purchaseStatus: DocStatus = stage === "awaiting" ? "requested" : stage === "received" ? "received" : stage === "converted" ? "converted" : "verified";
    const purchase = doc(trade.id, { id: "doc-pc", name: "Purchase Contract", type: "purchase_contract", counterparty: "supplier", status: stage === "documents" || stage === "complete" ? "signed" : purchaseStatus, sortOrder: 5, requestedAt: "2026-12-20T09:40:00.000Z", linkSentTo: trade.supplier.contact });
    const coa = doc(trade.id, { id: "doc-coa", name: "Certificate of Analysis", type: "coa", counterparty: "supplier", status: stage === "converted" || stage === "signed" || stage === "documents" || stage === "complete" ? "converted" : stage === "awaiting" ? "requested" : "received", sortOrder: 6, linkSentTo: trade.supplier.contact });
    const po = doc(trade.id, { id: "doc-po", name: "Purchase Order", type: "purchase_order", counterparty: "supplier", status: "draft", source: "create_in_aquifert", sortOrder: 7 });
    const bag = doc(trade.id, { id: "doc-bag", name: "Bag / Label Design", type: "bag_label", counterparty: "supplier", status: stage === "awaiting" ? "requested" : "received", clientVisible: false, sortOrder: 8, linkSentTo: trade.supplier.contact });
    book.documents.push(sales, proforma, di, terms, purchase, coa, po, bag);

    const pi = await addVersion(proforma.id, 1, "uploaded_by_aquifert", "Proforma_INV-0453.pdf", {}, "aquifert");
    proforma.currentOriginalVersionId = pi.id;
    pi.reference = "INV-0453";

    if (stage !== "awaiting") {
      const v1 = await addVersion(purchase.id, 1, "supplier_raw", "Purchase_Contract_SFC_v1.pdf", buyFields, "supplier");
      const v2fields = { ...buyFields, payment: "LC 30 days after B/L date" };
      const v2 = await addVersion(purchase.id, 2, "supplier_raw", "Purchase_Contract_SFC_rev2.pdf", v2fields, "supplier");
      purchase.currentOriginalVersionId = v2.id;
      if (stage === "received") purchase.status = "discrepancy";
      if (stage === "converted" || stage === "signed" || stage === "documents" || stage === "complete") {
        const v3 = await addVersion(purchase.id, 3, "supplier_raw", "Purchase_Contract_SFC_rev3.pdf", buyFields, "supplier");
        const copy = await addVersion(purchase.id, 1, "aquifert_converted", "AQ-PC-2026-0088.pdf", buyFields, "aquifert");
        copy.derivedFromVersionId = v3.id;
        copy.reference = "AQ-PC-2026-0088";
        purchase.currentOriginalVersionId = v3.id;
        purchase.currentAquifertVersionId = copy.id;
        purchase.status = stage === "documents" || stage === "complete" ? "signed" : "converted";
      }
      const coaV = await addVersion(coa.id, 1, "supplier_raw", "Supplier_COA.pdf", { commodity: trade.product }, "supplier");
      coa.currentOriginalVersionId = coaV.id;
      if (coa.status === "converted") {
        const coaCopy = await addVersion(coa.id, 1, "aquifert_converted", "AQ-COA-2026-0412.pdf", { commodity: trade.product }, "aquifert");
        coaCopy.derivedFromVersionId = coaV.id;
        coaCopy.reference = "AQ-COA-2026-0412";
        coa.currentAquifertVersionId = coaCopy.id;
      }
      void v1;
    }
    if (stage === "signed" || stage === "documents" || stage === "complete") {
      const signed = await addVersion(sales.id, 2, "signed", "Sales_Contract_signed.pdf", {}, "buyer");
      sales.currentOriginalVersionId = signed.id;
      sales.status = "signed_by_buyer";
      book.payments.push({ id: "pay-0142", tradeId: trade.id, type: "buyer_prepayment", amount: 615000, currency: "USD", confirmedAt: "2026-12-22T12:00:00.000Z", confirmedBy: "Finance" });
    }
    if (stage === "complete") {
      trade.stage = "discharge_complete";
      trade.dischargedAt = "2027-02-20T16:00:00.000Z";
      trade.outturnMt = 5012;
      const summaryDoc = doc(trade.id, { id: "doc-summary", name: "Trade Summary", type: "trade_summary", counterparty: "buyer", status: "converted", source: "auto_generated", clientVisible: false, sortOrder: 9 });
      book.documents.push(summaryDoc);
    }
  }

  book.audit.push({
    id: "aud-seed",
    tradeId: trade.id,
    at: trade.offer.acceptedAt || trade.createdAt,
    actorType: "system",
    actorName: "System",
    action: trade.stage === "negotiation" ? "Created" : "Accepted",
    documentIds: [],
    detail: trade.stage === "negotiation" ? "Demo trade is ready for acceptance." : "Firm offer marked as accepted; trade moved to execution.",
  });

  await changeTradeBook(() => ({ book, result: trade.ref }));
  return trade.ref;
}

export async function ensureLocalTradeBook() {
  if (process.env.VERCEL) return;
  const book = await readTradeBook();
  if (book.trades.length) return;
  await seedTradeBook("negotiation");
}
