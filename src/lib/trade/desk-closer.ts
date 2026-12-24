import "server-only";

import { getRecord } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { addQuotesToDeskDeal, listDeskDeals, upsertShortlist } from "@/lib/desk-hitl/store";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { notifyDeskShortlist } from "@/lib/trade/admin-alerts";
import {
  getTradeRfqByCode,
  getTradeRfqDesk,
  getTradeRfqRecord,
  listDeskCandidateQuotes,
  listRfqsWaitingOnSuppliers,
  patchTradeRfq,
} from "@/lib/trade/store";
import { DESK_QUOTE_TARGET, deskStillOpenForQuotes, pickDeskShortlist, type DeskCandidate } from "@/lib/trade/desk-closer-logic";

export { DESK_QUOTE_TARGET, DESK_QUOTE_WAIT_MS, deskStillOpenForQuotes, pickDeskShortlist } from "@/lib/trade/desk-closer-logic";
export type { DeskCandidate } from "@/lib/trade/desk-closer-logic";

function extrasOf(row: Record<string, unknown>) {
  const extras = row.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? (extras as Record<string, unknown>) : {};
}

function dealIdFor(requestId: string) {
  return `deal-${requestId.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 80)}`;
}

function deskOffers(quotes: DeskCandidate[], dest: string, shortlisted: Set<string>) {
  return quotes.map((offer, index) => ({
    id: offer.offerCode || `${offer.supplierId}-${offer.receivedAt || index}` || `off-${index + 1}`,
    supplierName: offer.supplierName,
    unitPrice: offer.unitPrice,
    currency: offer.currency,
    incoterm: offer.incoterm,
    quantityMt: offer.quantityMt,
    loadPort: offer.loadPort,
    destination: offer.destination || dest,
    receivedAt: offer.receivedAt,
    notes: "",
    wechatOpenId: offer.wechatOpenid,
    supplierEmail: offer.supplierEmail || "",
    shortlisted: shortlisted.has(offer.offerCode || offer.supplierId),
  }));
}

export async function considerRfqForDesk(rfqId: string) {
  const rfq = await getTradeRfqRecord(rfqId);
  if (!rfq) return { ok: false as const, reason: "missing" as const };
  const status = String(rfq.status || "");
  const requestId = String(rfq.code || "");
  const existing = requestId ? await getRecord(DESK_DEALS, dealIdFor(requestId)) : null;
  if (existing && deskStillOpenForQuotes(existing.status, dealInExecution(existing))) {
    const quotes = await listDeskCandidateQuotes(rfqId);
    if (!quotes.length) return { ok: true as const, reason: "none" as const, requestId, dealId: existing.id };
    const dest = String(rfq.destination_port || rfq.destination_country || existing.destination || "");
    const deal = await addQuotesToDeskDeal(existing.id, deskOffers(quotes, dest, new Set(quotes.map((quote) => quote.offerCode || quote.supplierId))));
    return { ok: true as const, reason: "quotes_updated" as const, requestId, dealId: deal?.id || existing.id, promote: false as const };
  }
  if (existing) return { ok: false as const, reason: "desk_locked" as const };
  if (["indication_sent", "negotiating", "firm_interest", "firm_offer_sent", "won", "lost", "expired", "closed"].includes(status)) {
    return { ok: false as const, reason: "already_moved" as const };
  }
  const desk = await getTradeRfqDesk(rfqId);
  const quotes = await listDeskCandidateQuotes(rfqId);
  const extras = extrasOf(rfq);
  const firstSent = desk?.asks.map((ask) => ask.sentAt).filter(Boolean).sort()[0] || null;
  const picked = pickDeskShortlist({
    quotes,
    fanoutAt: extras.fanout_at != null ? String(extras.fanout_at) : firstSent,
  });
  if (!picked.promote) return { ok: true as const, ...picked, requestId: String(rfq.code || "") };

  const dest = String(rfq.destination_port || rfq.destination_country || "");
  const firstTime = !existing;
  const shortlisted = new Set(picked.offers.map((offer) => offer.offerCode || offer.supplierId));
  const deal = await upsertShortlist({
    requestId,
    product: String(rfq.product_label || ""),
    quantityMt: rfq.quantity_mt,
    destination: dest,
    incoterm: String(rfq.incoterm || ""),
    packing: String(rfq.packing || ""),
    shipmentWindow: String(rfq.shipment_window || ""),
    specification: desk?.specification || String(rfq.specification || ""),
    currency: picked.offers[0]?.currency || picked.allOffers?.[0]?.currency || "USD",
    buyer: {
      name: desk?.buyerContact || "",
      phone: desk?.buyerPhone || "",
      company: desk?.buyerCompany || "",
      email: desk?.buyerEmail || "",
    },
    offers: deskOffers(picked.allOffers ?? picked.offers, dest, shortlisted),
  });
  if ("error" in deal) return { ok: false as const, reason: "shortlist" as const };

  if (status !== "awaiting_desk") {
    await patchTradeRfq(rfqId, {
      status: "awaiting_desk",
      extras: { ...extras, desk_promoted_at: new Date().toISOString(), desk_reason: picked.reason, desk_notified_at: new Date().toISOString() },
    });
  }
  if (firstTime) {
    await notifyDeskShortlist({
      requestId,
      dealId: deal.id,
      product: String(rfq.product_label || ""),
      buyer: [desk?.buyerContact, desk?.buyerCompany].filter(Boolean).join(" · "),
      quantityMt: rfq.quantity_mt != null && String(rfq.quantity_mt) !== "" ? `${rfq.quantity_mt} MT` : "",
      destination: dest,
      reason: picked.reason,
      offers: picked.offers,
    }).catch(() => undefined);
  }
  return { ok: true as const, ...picked, requestId, dealId: deal.id };
}

export async function refreshDeskShortlistByRequestId(requestId: string) {
  const rfq = await getTradeRfqByCode(requestId);
  const id = rfq?.id != null ? String(rfq.id) : "";
  if (!id) return { ok: false as const, reason: "missing" as const };
  return considerRfqForDesk(id);
}

export async function closeWaitingRfqs() {
  const ids = await listRfqsWaitingOnSuppliers();
  const results = [];
  for (const id of ids) results.push(await considerRfqForDesk(id));
  return results;
}

let deskRefresh: Promise<void> | null = null;

/** Close waiting RFQs and pull new quotes on, without running the same pass twice at once. */
export function refreshDeskBoard() {
  if (deskRefresh) return deskRefresh;
  deskRefresh = (async () => {
    await closeWaitingRfqs();
    await syncOpenDeskQuotes();
  })().finally(() => {
    deskRefresh = null;
  });
  return deskRefresh;
}

/** Pull every priced supplier quote onto deals that are still in Trade Negotiation. */
export async function syncOpenDeskQuotes() {
  const deals = await listDeskDeals();
  const results = [];
  for (const deal of deals) {
    if (!deskStillOpenForQuotes(deal.status, dealInExecution(deal)) || !deal.requestId) continue;
    results.push(await refreshDeskShortlistByRequestId(deal.requestId));
  }
  return results;
}
