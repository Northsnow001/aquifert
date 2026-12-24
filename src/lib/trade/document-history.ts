import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { dealsForBuyer } from "@/lib/desk-hitl/audit";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

function tradeProduct(deal: DeskDeal) {
  const specification = shownSpecification(deal.product, deal.specification || deal.execution?.specification || "");
  return deal.product ? `${deal.product} · ${specification || "to confirm"}` : "";
}

export type LibraryEntry = { kind?: string; fileId?: string; filename?: string; requestId?: string; at?: string; displayName?: string };

export type HistoryDocument = {
  id: string;
  name: string;
  type: string;
  trade: string;
  product: string;
  at: string;
  href: string;
  /** Storage id. Renaming changes the display name only. */
  fileId?: string;
  /** Set when this file was sent to the buyer and can be sent again. */
  resend?: { dealId: string; filename: string; storageId: string; storedName: string; contentType: string };
};

const typeLabel: Record<string, string> = {
  coa: "COA",
  tds: "TDS",
  photos: "Photo",
  photo: "Photo",
  firm_offer: "Firm offer",
};

function offerMatches(name: string, email: string, supplierName: string, supplierEmail: string) {
  const wantName = name.trim().toLowerCase();
  const wantEmail = email.trim().toLowerCase();
  if (wantEmail && supplierEmail.trim().toLowerCase() === wantEmail) return true;
  if (wantName && supplierName.trim().toLowerCase() === wantName) return true;
  return false;
}

/** Every file this supplier has returned, across trades, from the deal records and the supplier library. */
export function supplierDocuments(deals: DeskDeal[], supplier: { companyName: string; email: string }, library: LibraryEntry[]): HistoryDocument[] {
  const rows: HistoryDocument[] = [];
  const seen = new Set<string>();
  const names = new Map<string, string>();
  for (const deal of deals) {
    for (const [id, name] of Object.entries(deal.documentNames ?? {})) if (name.trim()) names.set(id, name.trim());
  }
  for (const entry of library) if (entry.fileId && entry.displayName?.trim()) names.set(entry.fileId, entry.displayName.trim());
  const add = (row: HistoryDocument) => {
    if (!row.name || seen.has(row.id)) return;
    seen.add(row.id);
    rows.push(row);
  };
  for (const deal of deals) {
    for (const offer of deal.offers) {
      if (!offerMatches(supplier.companyName, supplier.email, offer.supplierName, offer.supplierEmail ?? "")) continue;
      const docs = offer.documents;
      const slots = [
        docs?.coa ? { slot: "coa", doc: docs.coa } : null,
        docs?.tds ? { slot: "tds", doc: docs.tds } : null,
        ...(docs?.photos ?? []).map((doc) => ({ slot: "photos", doc })),
        docs?.firmOffer ? { slot: "firm_offer", doc: docs.firmOffer } : null,
      ].filter((item): item is { slot: string; doc: { filename: string; href: string; receivedAt: string; fileId?: string } } => Boolean(item));
      for (const item of slots) {
        const href = item.doc.fileId
          ? `/admin/trade/file?id=${encodeURIComponent(item.doc.fileId)}&name=${encodeURIComponent(item.doc.filename)}`
          : item.doc.href;
        add({
          id: item.doc.fileId || `${deal.id}-${offer.id}-${item.slot}-${item.doc.filename}`,
          fileId: item.doc.fileId,
          name: (item.doc.fileId && names.get(item.doc.fileId)) || item.doc.filename,
          type: typeLabel[item.slot] || item.slot,
          trade: displayRfqCode(deal.requestId),
          product: tradeProduct(deal),
          at: item.doc.receivedAt,
          href,
        });
      }
    }
  }
  for (const entry of library) {
    const filename = entry.filename?.trim() || "";
    const fileId = entry.fileId?.trim() || "";
    if (!filename || !fileId) continue;
    add({
      id: fileId,
      fileId,
      name: names.get(fileId) || filename,
      type: typeLabel[entry.kind || ""] || entry.kind || "Document",
      trade: entry.requestId ? displayRfqCode(entry.requestId) : "",
      product: "",
      at: entry.at || "",
      href: `/admin/trade/file?id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(filename)}`,
    });
  }
  return rows.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}

/** Files Aquifert has already sent to this buyer, across trades. */
export function buyerDocuments(deals: DeskDeal[], buyer: { email: string; phone: string }): HistoryDocument[] {
  const rows: HistoryDocument[] = [];
  for (const deal of dealsForBuyer(deals, buyer.phone, buyer.email)) {
    const sentFirm = deal.firmOffer?.status === "sent";
    if (sentFirm) {
      for (const file of deal.foPack?.attachments ?? []) {
        rows.push({
          id: `${deal.id}-${file.id}`,
          fileId: file.id,
          name: deal.documentNames?.[file.id] || file.displayName || file.filename,
          type: typeLabel[file.kind] || file.kind,
          trade: displayRfqCode(deal.requestId),
          product: tradeProduct(deal),
          at: file.uploadedAt,
          href: `/admin/desk/${deal.id}/fo-file/${file.id}`,
          resend: { dealId: deal.id, filename: file.filename, storageId: `foatt-${file.id}`, storedName: file.filename, contentType: file.contentType },
        });
      }
    }
    const told = (deal.sends ?? []).some((send) => /coa|tds|photo/i.test(`${send.subject} ${send.body}`));
    if (!told) continue;
    const offer = deal.offers.find((item) => item.id === deal.selectedOfferId) ?? deal.offers.find((item) => item.qualityAnswers?.coa || item.qualityAnswers?.tds);
    if (!offer) continue;
    for (const slot of ["coa", "tds"] as const) {
      if (!offer.qualityAnswers?.[slot]) continue;
      const filename = `aquifert-${slot === "coa" ? "COA" : "TDS"}.pdf`;
      const storageId = `cert-copy-${deal.id}-${slot === "coa" ? "COA" : "TDS"}`;
      rows.push({
        id: `${deal.id}-${slot}`,
        fileId: storageId,
        name: deal.documentNames?.[storageId] || filename,
        type: typeLabel[slot],
        trade: displayRfqCode(deal.requestId),
        product: tradeProduct(deal),
        at: offer.qualityAnswers[slot].at,
        href: `/admin/desk/${deal.id}/supply-file/${offer.id}/${slot}?brand=aquifert`,
        resend: { dealId: deal.id, filename, storageId: `cert-copy-${deal.id}-${slot === "coa" ? "COA" : "TDS"}`, storedName: filename, contentType: "application/pdf" },
      });
    }
  }
  const seen = new Set<string>();
  return rows.filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true))).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}
