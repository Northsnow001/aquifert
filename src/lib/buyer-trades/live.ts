import "server-only";

import { listRecords } from "@/lib/data/records";
import { DESK_DEALS, INBOX } from "@/lib/data/tables";
import { dataClient } from "@/lib/data/db";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { briefMessage } from "@/lib/buyer-trades/brief";
import type { MemberDoc, MemberStage, MemberTrade } from "@/lib/buyer-trades/member";
import type { SessionUser } from "@/lib/session-shared";
import { buyerShown } from "@/lib/desk-hitl/buyer-share";
import { tradeFiles } from "@/components/admin/desk-shortlists/present";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { isAdminUser } from "@/lib/admin-access";

/** Stored ids stay `rfq#074`. The trades page shows `RFQ#074`. */
function shownRef(code: string) {
  const text = code.trim();
  return text ? displayRfqCode(text) : text;
}

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";

function when(iso: string | null | undefined) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "";
  return new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function qty(value: number | null) {
  return value && value > 0 ? value : null;
}

function stageOf(deal: { status: string; archivedAt?: string | null }): { stage: MemberStage; label: string } {
  if (deal.archivedAt) return { stage: "completed", label: "Archived" };
  if (deal.status === "lost" || deal.status === "expired") return { stage: "completed", label: "Closed" };
  if (deal.status === "closed" || deal.status === "won") return { stage: "completed", label: "Completed" };
  if (deal.status === "firm_interest" || deal.status === "firm_offer_sent") return { stage: "confirmed", label: "Confirmed" };
  return { stage: "quote", label: "Trade Negotiation" };
}

const SENT_DOCS: { kind: MemberDoc["kind"]; name: string; sent: (deal: DeskDeal) => boolean; at: (deal: DeskDeal) => string | null | undefined }[] = [
  { kind: "firm_offer", name: "Firm offer", sent: (deal) => deal.firmOffer?.status === "sent", at: (deal) => deal.firmOffer?.sentAt },
  { kind: "proforma", name: "Proforma invoice", sent: (deal) => deal.pi?.status === "sent", at: (deal) => deal.pi?.sentAt },
  { kind: "sales_contract", name: "Sales contract", sent: (deal) => deal.salesContract?.status === "sent", at: (deal) => deal.salesContract?.sentAt },
];

export function sentBuyerDocument(deal: DeskDeal, kind: string) {
  return SENT_DOCS.find((doc) => doc.kind === kind && doc.sent(deal)) ?? null;
}

function documentsFor(deal: DeskDeal): MemberDoc[] {
  return tradeFiles(deal)
    .filter((file) => buyerShown(deal, file.id))
    .map((file) => ({
      name: file.title,
      kind: file.id,
      status: SENT_DOCS.some((doc) => doc.kind === file.id && doc.sent(deal)) ? "Sent" : "Shared",
      updated: when(file.at) || when(deal.updatedAt),
      href: `/hub/trade/${encodeURIComponent(deal.id)}/file/${encodeURIComponent(file.id)}`,
    }));
}

function fromDeal(deal: DeskDeal): MemberTrade {
  const mapped = stageOf(deal);
  const execution = deal.execution;
  const quantity = qty(deal.quantityMt);
  const route = [deal.incoterm, deal.destination].filter(Boolean).join(" · ");
  const payment = execution?.paymentTerms?.trim() || "";
  return {
    id: deal.id,
    ref: shownRef(deal.requestId?.trim() || deal.id),
    product: deal.product || "Fertiliser",
    specification: shownSpecification(deal.product, execution?.specification || deal.specification || "") || (deal.product ? "to confirm" : ""),
    detail: [quantity ? `${quantity.toLocaleString("en-GB")} MT` : "", execution?.packing || deal.packing || ""].filter(Boolean).join(" · "),
    quantityMt: quantity,
    route: route || "Route to be confirmed",
    stage: mapped.stage,
    stageLabel: mapped.label,
    stageNote: when(deal.updatedAt),
    shipment: execution?.shipmentWindow?.trim() || "Not nominated",
    shipmentNote: "",
    payment: payment || "Not invoiced",
    paymentNote: deal.buyerPrice != null ? `${deal.currency || "USD"} ${deal.buyerPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })}/MT` : "",
    documents: documentsFor(deal),
    terms: [
      ["Product", deal.product],
      ["Specification", shownSpecification(deal.product, execution?.specification || deal.specification || "") || (deal.product ? "to confirm" : "")],
      ["Quantity", quantity ? `${quantity.toLocaleString("en-GB")} MT` : ""],
      ["Packing", execution?.packing || deal.packing || ""],
      ["Incoterm", execution?.incoterm || deal.incoterm],
      ["Destination", execution?.destinationPort || deal.destination],
      ["Origin", execution?.origin || ""],
      ["Shipment", execution?.shipmentWindow || ""],
      ["Payment", payment],
    ]
      .filter(([, value]) => value?.trim())
      .map(([label, value]) => ({ label, value: value.trim() })),
    updates: [...deal.messages]
      .filter((message) => message.text?.trim())
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 6)
      .map((message) => {
        const who = message.from === "buyer" ? "You" : "Desk";
        return { when: when(message.at), who, text: displayRfqCode(briefMessage(message.text, who === "You" ? "You wrote to the desk." : "The desk sent an update.")) };
      }),
    updatedAt: deal.updatedAt || deal.at,
  };
}

function fromEnquiry(item: { id: string; at: string; payload: Record<string, string> }): MemberTrade {
  const payload = item.payload;
  const quantity = Number(payload.quantity);
  const amount = Number.isFinite(quantity) && quantity > 0 ? quantity : null;
  return {
    id: item.id,
    ref: shownRef(payload.reference?.trim() || item.id),
    product: payload.product?.trim() || "Fertiliser",
    specification: shownSpecification(payload.product || "", payload.specification || payload.grade || "") || (payload.product?.trim() ? "to confirm" : ""),
    detail: [amount ? `${amount.toLocaleString("en-GB")} MT` : "", payload.packaging?.trim() || ""].filter(Boolean).join(" · "),
    quantityMt: amount,
    route: [payload.incoterm, payload.destination].filter(Boolean).join(" · ") || "Route to be confirmed",
    stage: "quote",
    stageLabel: "Enquiry received",
    stageNote: when(item.at),
    shipment: payload.shipping?.trim() || "Not nominated",
    shipmentNote: "",
    payment: "Not invoiced",
    paymentNote: "",
    documents: [],
    terms: [
      ["Product", payload.product],
      ["Specification", shownSpecification(payload.product || "", payload.specification || payload.grade || "") || (payload.product?.trim() ? "to confirm" : "")],
      ["Quantity", amount ? `${amount.toLocaleString("en-GB")} MT` : ""],
      ["Packing", payload.packaging],
      ["Incoterm", payload.incoterm],
      ["Destination", payload.destination],
      ["Shipment", payload.shipping],
      ["Company", payload.company],
    ]
      .filter(([, value]) => value?.trim())
      .map(([label, value]) => ({ label, value: value.trim() })),
    updates: when(item.at) ? [{ when: when(item.at), who: "You", text: "Enquiry sent to the desk." }] : [],
    updatedAt: item.at,
  };
}

function fromRfq(row: Record<string, unknown>): MemberTrade {
  const status = String(row.status ?? "");
  const mapped = stageOf({ status });
  const quantity = qty(typeof row.quantity_mt === "number" ? row.quantity_mt : Number(row.quantity_mt));
  const destination = [String(row.destination_port ?? ""), String(row.destination_country ?? "")].filter(Boolean).join(", ");
  const id = String(row.id ?? "");
  const updated = String(row.updated_at ?? row.created_at ?? "");
  return {
    id: `rfq-${id}`,
    ref: shownRef(String(row.code ?? id)),
    product: String(row.product_label ?? "").trim() || "Fertiliser",
    specification: shownSpecification(String(row.product_label ?? ""), String(row.specification ?? "")) || (String(row.product_label ?? "").trim() ? "to confirm" : ""),
    detail: [quantity ? `${quantity.toLocaleString("en-GB")} MT` : "", String(row.packing ?? "").trim()].filter(Boolean).join(" · "),
    quantityMt: quantity,
    route: [String(row.incoterm ?? "").trim(), destination].filter(Boolean).join(" · ") || "Route to be confirmed",
    stage: mapped.stage,
    stageLabel: mapped.label,
    stageNote: when(updated),
    shipment: String(row.shipment_window ?? "").trim() || "Not nominated",
    shipmentNote: "",
    payment: "Not invoiced",
    paymentNote: "",
    documents: [],
    terms: [
      ["Product", String(row.product_label ?? "")],
      ["Specification", shownSpecification(String(row.product_label ?? ""), String(row.specification ?? "")) || (String(row.product_label ?? "").trim() ? "to confirm" : "")],
      ["Quantity", quantity ? `${quantity.toLocaleString("en-GB")} MT` : ""],
      ["Packing", String(row.packing ?? "")],
      ["Incoterm", String(row.incoterm ?? "")],
      ["Destination", destination],
      ["Shipment", String(row.shipment_window ?? "")],
    ]
      .filter(([, value]) => value.trim())
      .map(([label, value]) => ({ label, value: value.trim() })),
    updates: when(updated) ? [{ when: when(updated), who: "Desk", text: "The desk has this request." }] : [],
    updatedAt: updated,
  };
}

async function dealsFor(email: string) {
  const want = mail(email);
  const db = dataClient();
  if (!db) return (await listDeskDeals()).filter((deal) => mail(deal.buyerEmail) === want);
  const { data, error } = await db.from(DESK_DEALS.table).select("data").filter("data->>buyerEmail", "ilike", want);
  if (error) return (await listDeskDeals()).filter((deal) => mail(deal.buyerEmail) === want);
  return (data ?? []).map((row) => row.data as DeskDeal);
}

async function rfqsFor(email: string) {
  const db = dataClient();
  if (!db) return [];
  const buyer = await db.from("trade_buyers").select("id").ilike("email", mail(email)).maybeSingle();
  if (buyer.error || !buyer.data?.id) return [];
  const rfqs = await db
    .from("trade_rfqs")
    .select("id, code, product_label, specification, quantity_mt, packing, incoterm, destination_port, destination_country, shipment_window, status, created_at, updated_at")
    .eq("buyer_id", buyer.data.id)
    .order("updated_at", { ascending: false });
  if (rfqs.error) return [];
  return (rfqs.data ?? []) as Record<string, unknown>[];
}

/** Trades and sent documents that belong to this member. Nothing from another account is included. */
export async function memberTrades(user: SessionUser): Promise<MemberTrade[]> {
  const [deals, inbox, rfqs] = await Promise.all([
    dealsFor(user.email).catch(() => [] as DeskDeal[]),
    listRecords(INBOX, { email: user.email, limit: 100 }).catch(() => []),
    rfqsFor(user.email).catch(() => [] as Record<string, unknown>[]),
  ]);
  const covered = new Set(deals.map((deal) => deal.requestId?.trim().toLowerCase()).filter(Boolean) as string[]);
  const rfqByCode = new Map(rfqs.map((row) => [String(row.code ?? "").trim().toLowerCase(), row]));
  const fromDeals = deals.map((deal) => {
    const row = rfqByCode.get(deal.requestId?.trim().toLowerCase() || "");
    if (!row) return fromDeal(deal);
    return fromDeal({
      ...deal,
      product: deal.product || String(row.product_label ?? ""),
      specification: deal.specification || String(row.specification ?? ""),
    });
  });
  const fromOrders = inbox
    .filter((item) => item.table === "order_enquiries")
    .filter((item) => !covered.has((item.payload.reference || "").trim().toLowerCase()))
    .map(fromEnquiry);
  const fromRequests = rfqs
    .filter((row) => !covered.has(String(row.code ?? "").trim().toLowerCase()))
    .map(fromRfq);
  const { readTradeBook } = await import("@/lib/trade-book/store");
  const { bookAudience, bookMemberTrade } = await import("@/lib/trade-book/portal");
  const book = await readTradeBook().catch(() => null);
  const fromBook = book
    ? book.trades
      .filter((trade) => trade.stage !== "negotiation" && !trade.withdrawnAt)
      .filter((trade) => bookAudience(trade, user.email, isAdminUser(user)) === "buyer")
      .map((trade) => bookMemberTrade(book, trade, "buyer"))
    : [];
  const seen = new Set(fromBook.map((trade) => trade.ref.toLowerCase()));
  return [...fromBook, ...fromDeals, ...fromOrders, ...fromRequests]
    .filter((trade) => fromBook.includes(trade) || !seen.has(trade.ref.toLowerCase()))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export async function memberTrade(user: SessionUser, id: string) {
  const trades = await memberTrades(user);
  const key = decodeURIComponent(id);
  return trades.find((trade) => trade.id === key || trade.ref === key) ?? null;
}
