import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { getRecord, listRecords, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import type { DeskDeal, DeskReplyFile } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { formatSupplierReply } from "@/lib/desk-hitl/supplier-email";
import { storeReplyFiles } from "@/lib/trade/inbound-files";

export type InboundMail = {
  id: string;
  at: string;
  from: string;
  subject: string;
  body: string;
  requestId: string | null;
  dealId: string | null;
  status: "matched" | "needs_matching";
  note: string;
  files?: DeskReplyFile[];
};

export type MarketNote = { id: string; at: string; from: string; subject: string; body: string };

type FileShape = { mails: InboundMail[]; market: MarketNote[] };

const empty = (): FileShape => ({ mails: [], market: [] });

function asFile(raw: unknown): FileShape {
  if (!raw || typeof raw !== "object") return empty();
  const value = raw as Partial<FileShape>;
  return {
    mails: Array.isArray(value.mails) ? value.mails : [],
    market: Array.isArray(value.market) ? value.market : [],
  };
}

export async function readTradeInbox() {
  return asFile(await readDocument("trade-inbox"));
}

const stamp = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function senderAddress(from: string) {
  const sender = from.toLowerCase();
  return sender.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/)?.[0] ?? "";
}

function buyerAddress(deal: DeskDeal) {
  return (deal.buyerEmail || deal.firmOffer?.order.buyer.email || "").trim().toLowerCase();
}

function findDeal(deals: DeskDeal[], subject: string, body: string, from: string) {
  const haystack = `${subject}\n${body}`.toLowerCase();
  const address = senderAddress(from);
  const open = deals.filter((deal) => deal.status !== "closed");
  const byId = deals.find((deal) => deal.requestId && haystack.includes(deal.requestId.toLowerCase()));
  if (byId) {
    const buyer = address && buyerAddress(byId) === address;
    const offer = byId.offers.find((item) => item.supplierEmail && senderAddress(item.supplierEmail) === address);
    return { deal: byId, party: buyer ? ("buyer" as const) : ("supplier" as const), offerId: offer?.id, note: `Matched on inquiry ID ${displayRfqCode(byId.requestId)}.` };
  }
  const byBuyer = open.filter((deal) => address && buyerAddress(deal) === address);
  if (byBuyer.length === 1) return { deal: byBuyer[0], party: "buyer" as const, offerId: undefined, note: "Matched on the buyer address." };
  const bySender = open.filter((deal) => deal.offers.some((offer) => offer.supplierEmail && senderAddress(offer.supplierEmail) === address));
  const byProduct = bySender.filter((deal) => deal.product && haystack.includes(deal.product.toLowerCase()));
  const chosen = (byProduct.length === 1 ? byProduct : bySender.length === 1 ? bySender : [])[0];
  if (chosen) {
    const offer = chosen.offers.find((item) => item.supplierEmail && senderAddress(item.supplierEmail) === address);
    return { deal: chosen, party: "supplier" as const, offerId: offer?.id, note: "Matched on the supplier address and an open trade." };
  }
  return null;
}

async function noteOnDeal(deal: DeskDeal, text: string, files?: DeskReplyFile[], party: "buyer" | "supplier" = "supplier", offerId?: string) {
  const fresh = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const at = stamp();
  const id = newId("msg");
  const attached = files?.length ? { files } : {};
  if (party === "buyer") {
    await putRecords(DESK_DEALS, [{ ...fresh, messages: [...fresh.messages, { id, at, from: "buyer" as const, channel: "email" as const, text, ...attached }] }]);
    return;
  }
  const offer = fresh.offers.find((item) => item.id === offerId);
  if (offer) {
    const note = { id, at, from: "supplier" as const, channel: "email" as const, text, ...attached };
    await putRecords(DESK_DEALS, [{ ...fresh, offers: fresh.offers.map((item) => (item.id === offer.id ? { ...item, messages: [...(item.messages ?? []), note] } : item)) }]);
    return;
  }
  await putRecords(DESK_DEALS, [{ ...fresh, messages: [...fresh.messages, { id, at, from: "system" as const, channel: "email" as const, text, ...attached }] }]);
}

export async function receiveSupplierMail(input: { from: string; subject: string; body: string; attachments?: unknown }) {
  const deals = await listRecords(DESK_DEALS);
  const found = findDeal(deals, input.subject, input.body, input.from);
  const files = await storeReplyFiles(found?.deal.id ?? "inbox", input.attachments);
  const row: InboundMail = {
    id: newId("mail"),
    at: stamp(),
    from: input.from.slice(0, 200),
    subject: input.subject.slice(0, 300),
    body: input.body.slice(0, 8000),
    requestId: found?.deal.requestId ?? null,
    dealId: found?.deal.id ?? null,
    status: found ? "matched" : "needs_matching",
    note: found?.note ?? "No inquiry ID, and the sender did not match a single open trade.",
    ...(files.length ? { files } : {}),
  };
  await updateDocument("trade-inbox", (raw) => {
    const file = asFile(raw);
    return { ...file, mails: [row, ...file.mails].slice(0, 500) };
  });
  if (found) {
    const supplierBody = formatSupplierReply(row.body, row.subject).body;
    const letter = [row.subject, found.party === "buyer" ? row.body : supplierBody].filter(Boolean).join("\n\n");
    const text = found.party === "buyer" ? letter : supplierBody || row.subject;
    await noteOnDeal(found.deal, text, files, found.party, found.offerId);
  }
  return row;
}

export async function assignSupplierMail(id: string, dealId: string, actor: string) {
  const file = await readTradeInbox();
  const row = file.mails.find((item) => item.id === id);
  if (!row) return { error: "That email is not in the queue." };
  const deal = await getRecord(DESK_DEALS, dealId);
  if (!deal) return { error: "That trade was not found." };
  const next = { ...row, status: "matched" as const, dealId: deal.id, requestId: deal.requestId, note: `${actor} assigned this email by hand.` };
  await updateDocument("trade-inbox", (raw) => {
    const current = asFile(raw);
    return { ...current, mails: current.mails.map((item) => (item.id === id ? next : item)) };
  });
  await noteOnDeal(deal, formatSupplierReply(row.body, row.subject).body || row.subject, row.files, "supplier", deal.offers.find((item) => item.supplierEmail && senderAddress(item.supplierEmail) === senderAddress(row.from))?.id);
  return next;
}

export async function receiveMarketNote(input: { from: string; subject: string; body: string }) {
  const row: MarketNote = {
    id: newId("mkt"),
    at: stamp(),
    from: input.from.slice(0, 200),
    subject: input.subject.slice(0, 300),
    body: input.body.slice(0, 8000),
  };
  await updateDocument("trade-inbox", (raw) => {
    const file = asFile(raw);
    return { ...file, market: [row, ...file.market].slice(0, 200) };
  });
  return row;
}
