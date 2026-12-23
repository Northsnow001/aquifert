import { dealDocumentRows } from "@/lib/desk-hitl/documents";
import { firmOfferMismatches } from "@/lib/desk-hitl/gates";
import { documentMailStatus, documentThread } from "@/lib/desk-hitl/doc-thread";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal, DeskMessage, DeskOffer, DeskReplyFile } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export type ShortlistFilter = "all" | "matt" | "interest" | "fo" | "sent";

const TINTS = ["#E6EFFA", "#E3F4EA", "#FDE6D3", "#FFF1CC", "#EEF2F7"];

export function money(amount: number | null | undefined, currency: string) {
  if (amount == null || Number.isNaN(amount)) return "—";
  return `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function tradePhase(deal: DeskDeal): 1 | 2 | 3 {
  if (deal.salesContract?.status === "sent" || deal.followUp?.tracking.stage) return 3;
  if (deal.firmOffer?.status === "sent" || deal.pi) return 2;
  return 1;
}

export function shortlistView(deal: DeskDeal) {
  const phase = tradePhase(deal);
  const foReview = deal.firmOffer?.status === "review" || deal.pi?.status === "review";
  let key: ShortlistFilter | "execution" | "shipping" | "closed" | "negotiating" = "matt";
  let label = "Needs Matt";
  let bg = "#FDE6D3";
  let fg = "#B4531A";
  let next = "Matt to pick the supplier and margin";
  if (deal.status === "closed") {
    key = "closed";
    label = "Closed";
    bg = "#EEF1F6";
    fg = "#5B6675";
    next = "Closed";
  } else if (foReview && phase === 1) {
    key = "fo";
    label = "FO to review";
    bg = "#FFF1CC";
    fg = "#8A5A00";
    next = "Review and send the firm offer";
  } else if (deal.status === "firm_interest" && phase === 1) {
    key = "interest";
    label = "Firm interest";
    bg = "#E3F4EA";
    fg = "#1F7A45";
    next = "Prepare the firm offer";
  } else if (phase === 3) {
    key = "shipping";
    label = "Trade tracking";
    bg = "#E3F4EA";
    fg = "#1F7A45";
    next = "Send a shipment update";
  } else if (phase === 2) {
    key = "execution";
    label = "Trade execution";
    bg = "#FDE6D3";
    fg = "#B4531A";
    next = "Send the next document";
  } else if (deal.status === "indication_sent" || deal.firmOffer?.status === "sent") {
    key = "sent";
    label = "Sent to buyer";
    bg = "#E6EFFA";
    fg = "#1D6FC4";
    next = "Waiting on the buyer";
  } else if (deal.status === "negotiating") {
    key = "negotiating";
    label = "Negotiating";
    bg = "#E6EFFA";
    fg = "#1D6FC4";
    next = "Reply on the buyer thread";
  }
  const bars = phase === 3 ? ["#1D6FC4", "#E8873A", "#1F8A4C"] : phase === 2 ? ["#1D6FC4", "#E8873A", "#E1E6EE"] : ["#1D6FC4", "#E1E6EE", "#E1E6EE"];
  const names = ["Negotiation", "Trade execution", "Trade tracking"];
  return { key, label, bg, fg, next, phase, bars, phaseLabel: `Phase ${phase} of 3 · ${names[phase - 1]}` };
}

export function rowTint(index: number) {
  return TINTS[index % TINTS.length];
}

export function destinationLabel(deal: DeskDeal) {
  return deal.destination?.trim() || "to confirm";
}

export function quantityLabel(deal: DeskDeal) {
  return deal.quantityMt ? `${deal.quantityMt} MT` : "Quantity to confirm";
}

export function buyerLabel(deal: DeskDeal) {
  return deal.buyerName || deal.buyerCompany || deal.buyerPhone || "Buyer";
}

export type TrackingReply = {
  id: string;
  at: string;
  side: "buyer" | "supplier";
  who: string;
  channel: string;
  text: string;
  files: DeskReplyFile[];
  offerId?: string;
};

/** Inbound buyer and supplier replies, including supplier emails stored as a desk note. */
export function trackingReplies(deal: DeskDeal): TrackingReply[] {
  const rows: TrackingReply[] = [];
  for (const offer of deal.offers) {
    for (const message of offer.messages ?? []) {
      if (message.from !== "supplier") continue;
      rows.push({ id: message.id, at: message.at, side: "supplier", who: offer.supplierName || "Supplier", channel: message.channel, text: message.text, files: message.files ?? [], offerId: offer.id });
    }
  }
  for (const message of deal.messages) {
    if (message.from === "buyer") {
      rows.push({ id: message.id, at: message.at, side: "buyer", who: buyerLabel(deal), channel: message.channel, text: message.text, files: message.files ?? [] });
      continue;
    }
    if (message.from === "system" && message.channel === "email" && /^Supplier email (from|assigned)\b/.test(message.text)) {
      const who = message.text.match(/\bfrom\s+([^:\n]+)/i)?.[1]?.trim() || "Supplier";
      rows.push({ id: message.id, at: message.at, side: "supplier", who, channel: "email", text: message.text, files: message.files ?? [] });
    }
  }
  return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function findReplyFile(deal: DeskDeal, fileId: string): DeskReplyFile | null {
  for (const message of deal.messages) {
    const file = message.files?.find((item) => item.id === fileId);
    if (file) return file;
  }
  for (const offer of deal.offers) {
    for (const message of offer.messages ?? []) {
      const file = message.files?.find((item) => item.id === fileId);
      if (file) return file;
    }
  }
  return null;
}

export function planLabel(deal: DeskDeal) {
  if (deal.buyerPlan === "aq_zero") return "AQ Zero";
  if (deal.buyerPlan === "aq_analytics") return "AQ Flow";
  return "AQ ONE";
}

export function bestPrice(offers: DeskOffer[]) {
  const prices = offers.map((offer) => offer.unitPrice).filter((price) => Number.isFinite(price));
  return prices.length ? Math.min(...prices) : null;
}

export function docCount(offer: DeskOffer) {
  const docs = offer.documents;
  const got = [docs?.coa, docs?.tds, docs?.firmOffer, (docs?.photos?.length ?? 0) > 0 ? docs?.photos?.[0] : null].filter(Boolean).length;
  return got;
}

export function chosenBy(deal: DeskDeal, offer: DeskOffer | null) {
  if (!offer) return "Not chosen yet";
  const hit = [...(deal.messages ?? [])].reverse().find((message) => message.text.includes(offer.supplierName) && /\bchose\b/i.test(message.text));
  if (!hit) return "Desk";
  const name = hit.text.split(/\s+chose\s+/i)[0]?.replace(/^.*\b(?:note|system)\b[:\s]*/i, "").trim();
  return name || "Desk";
}

export function offerChecks(deal: DeskDeal) {
  const flags = [...firmOfferMismatches(deal)];
  const order = deal.firmOffer?.order;
  if (order && !order.load_port?.trim()) flags.push("Load port is empty.");
  const contract = deal.salesContract?.order;
  if (order && contract && order.tolerance_pct !== contract.tolerance_pct) {
    flags.push(`Quantity option: the firm offer is ±${order.tolerance_pct}% ; the sales contract is ±${contract.tolerance_pct}%.`);
  }
  const packing = (order?.packing || "").toLowerCase();
  const thread = deal.messages.filter((message) => message.from === "buyer").map((message) => message.text.toLowerCase()).join(" ");
  if (order?.packing && thread) {
    if (/\b(bag|bags|jumbo)\b/.test(thread) && !/bag|jumbo/.test(packing)) flags.push(`Packing: the buyer thread mentions bags; the firm offer says ${order.packing}.`);
    if (/\bbulk\b/.test(thread) && !/\bbulk\b/.test(packing)) flags.push(`Packing: the buyer thread mentions bulk; the firm offer says ${order.packing}.`);
  }
  return flags;
}

export function phaseOfMessage(deal: DeskDeal, at: string): 1 | 2 | 3 {
  const stamp = Date.parse(at);
  const contractAt = Date.parse(deal.salesContract?.sentAt || "");
  const foAt = Date.parse(deal.firmOffer?.sentAt || "");
  if (Number.isFinite(contractAt) && stamp >= contractAt) return 3;
  if (Number.isFinite(foAt) && stamp >= foAt) return 2;
  return 1;
}

export function channelLabel(channel: string) {
  const value = channel.toLowerCase();
  if (value.includes("wechat")) return "WeChat";
  if (value.includes("whatsapp")) return "WhatsApp";
  if (value.includes("email") || value.includes("mail")) return "Email";
  if (value === "desk") return "Desk";
  return "System";
}

export function referenceOf(deal: DeskDeal) {
  return displayRfqCode(deal.requestId);
}

export type AuditRow = { id: string; at: string; phase: 1 | 2 | 3; channel: string; actor: string; what: string; detail: string };

export function auditRows(deal: DeskDeal): AuditRow[] {
  const rows: AuditRow[] = [];
  const push = (id: string, at: string, channel: string, actor: string, what: string, detail: string) => {
    rows.push({ id, at, phase: phaseOfMessage(deal, at), channel: channelLabel(channel), actor, what, detail });
  };
  for (const message of deal.messages) {
    push(message.id, message.at, message.channel, message.from === "buyer" ? buyerLabel(deal) : message.from === "desk" ? "Desk" : "System", message.from === "system" ? "System note" : "Message", message.text);
  }
  for (const offer of deal.offers) {
    for (const message of offer.messages ?? []) {
      push(message.id, message.at, message.channel, message.from === "supplier" ? offer.supplierName : message.actor || "Desk", "Supplier message", message.text);
    }
  }
  for (const send of deal.sends ?? []) {
    push(send.id, send.at, send.channel, send.actor || "Desk", send.subject || "Email sent", send.body);
  }
  return rows.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export function peopleOnTrade(deal: DeskDeal) {
  const offer = selectedOffer(deal);
  const people = [{ name: buyerLabel(deal), role: "Buyer" }];
  if (offer) people.push({ name: offer.supplierName, role: "Supplier · desk only" });
  const actors = new Set<string>();
  for (const message of deal.messages ?? []) {
    if (message.from === "desk") actors.add("Desk");
  }
  for (const name of actors) people.push({ name, role: "Desk" });
  return people;
}

export function whenLondon(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(date);
}

export function isDeskQuiet(deal: DeskDeal) {
  return Boolean(deal.mattThread && deal.status === "negotiating");
}

export function buyerMessages(deal: DeskDeal): DeskMessage[] {
  return [...deal.messages].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type TradeFile = {
  id: string;
  group: "Buyer" | "Supplier" | "Certificates";
  title: string;
  reference: string;
  party: string;
  direction: "Outbound" | "Inbound";
  status: string;
  at: string | null;
  href: string | null;
  action: string;
};

const READY = /^(Sent|Emailed|Received|Queued|On desk)/;

export function tradeFiles(deal: DeskDeal): TradeFile[] {
  const offer = selectedOffer(deal);
  const reference = displayRfqCode(deal.requestId);
  const files: TradeFile[] = dealDocumentRows(deal).map((row) => {
    const real =
      (row.id === "firm_offer" && Boolean(deal.firmOffer)) ||
      (row.id === "proforma" && Boolean(deal.pi)) ||
      (row.id === "sales_contract" && Boolean(deal.salesContract)) ||
      (row.audience === "supplier" && Boolean(deal.supplierPackSentAt));
    return {
      id: row.id,
      group: row.audience === "buyer" ? "Buyer" : "Supplier",
      title: row.title,
      reference: row.id === "proforma" ? deal.pi?.order.reference || reference : row.id === "sales_contract" ? deal.salesContract?.order.reference || reference : row.id === "firm_offer" ? deal.firmOffer?.order.reference || reference : reference,
      party: row.audience === "buyer" ? buyerLabel(deal) : offer?.supplierName || "Supplier",
      direction: "Outbound",
      status: row.status,
      at: row.at,
      href: real ? row.href : null,
      action: row.audience === "buyer" ? (READY.test(row.status) ? "Send again" : "Send") : "Email",
    };
  });
  const bagDesign: TradeFile = {
    id: "bag_design",
    group: "Buyer",
    title: "Bag design",
    reference,
    party: buyerLabel(deal),
    direction: "Inbound",
    status: "Not on file",
    at: null,
    href: null,
    action: "Request",
  };
  const packingList: TradeFile = {
    id: "packing_list",
    group: "Supplier",
    title: "Packing list",
    reference,
    party: offer?.supplierName || "Supplier",
    direction: "Inbound",
    status: "Not on file",
    at: null,
    href: null,
    action: "Request",
  };
  const firstSupplier = files.findIndex((file) => file.group === "Supplier");
  files.splice(firstSupplier < 0 ? files.length : firstSupplier, 0, bagDesign);
  const lastSupplier = files.reduce((at, file, index) => (file.group === "Supplier" ? index : at), -1);
  files.splice(lastSupplier + 1, 0, packingList);
  for (const custom of deal.customDocuments ?? []) {
    files.push({
      id: custom.id,
      group: custom.party === "buyer" ? "Buyer" : "Supplier",
      title: custom.title,
      reference,
      party: custom.party === "buyer" ? buyerLabel(deal) : offer?.supplierName || "Supplier",
      direction: "Inbound",
      status: "Not on file",
      at: null,
      href: null,
      action: "Request",
    });
  }
  files.push({
    id: "commercial_invoice",
    group: "Buyer",
    title: "Commercial invoice",
    reference,
    party: buyerLabel(deal),
    direction: "Outbound",
    status: "Not on file",
    at: null,
    href: null,
    action: "Prepare",
  });
  const cert = (id: string, title: string, file: { filename: string; href: string; receivedAt: string } | null | undefined): TradeFile => ({
    id,
    group: "Certificates",
    title,
    reference,
    party: offer?.supplierName || "Supplier",
    direction: "Inbound",
    status: file ? "Received" : "Not on file",
    at: file?.receivedAt ?? null,
    href: file?.href || null,
    action: file ? "View" : "Chase",
  });
  files.push(cert("coa", "COA", offer?.documents?.coa));
  files.push(cert("coo", "Certificate of origin", null));
  files.push(cert("sgs", "SGS inspection", null));
  files.push(cert("bl", "Bill of lading", null));
  for (const photo of offer?.documents?.photos ?? []) files.push(cert(`photo-${photo.filename}`, "Product photos", photo));
  if (offer?.documents?.tds) files.push(cert("tds", "TDS", offer.documents.tds));
  if (offer?.documents?.final_coa) files.push(cert("final_coa", "Final COA", offer.documents.final_coa));
  if (offer?.documents?.final_tds) files.push(cert("final_tds", "Final TDS", offer.documents.final_tds));
  for (const copy of deal.aquifertCopies ?? []) {
    const href = `/admin/desk/${deal.id}/aquifert-copy/${encodeURIComponent(copy.docId)}`;
    const existing = files.find((file) => file.id === copy.docId);
    if (existing) {
      existing.status = existing.href ? "Supplier original on file" : "Aquifert copy saved";
      existing.at = copy.convertedAt || existing.at;
      existing.action = existing.href ? "View" : "View";
    } else {
      const custom = deal.customDocuments?.find((item) => item.id === copy.docId);
      files.push({
        id: copy.docId,
        group: custom?.party === "buyer" ? "Buyer" : copy.docId === "coa" || copy.docId === "tds" || copy.docId === "final_coa" || copy.docId === "final_tds" ? "Certificates" : "Supplier",
        title: custom?.title || copy.filename.replace(/\.pdf$/i, "") || "Aquifert copy",
        reference,
        party: custom?.party === "buyer" ? buyerLabel(deal) : offer?.supplierName || "Aquifert",
        direction: "Outbound",
        status: "Aquifert copy saved",
        at: copy.convertedAt || null,
        href,
        action: "View",
      });
    }
  }
  for (const file of deal.foPack?.attachments ?? []) {
    files.push({
      id: file.id,
      group: "Buyer",
      title: file.kind === "coa" ? "COA attachment" : file.kind === "tds" ? "TDS attachment" : "Photo attachment",
      reference,
      party: buyerLabel(deal),
      direction: "Outbound",
      status: "On desk",
      at: file.uploadedAt,
      href: `/admin/desk/${deal.id}/fo-file/${file.id}`,
      action: "Send again",
    });
  }
  return files;
}

export function fileReady(status: string) {
  return READY.test(status);
}

/** The latest upload, request, send, or reply, shown on the trade-execution list. */
export function withDeskActivity(deal: DeskDeal, file: TradeFile): TradeFile & { noted: boolean; sentAt: string | null } {
  const manual = deal.manualFiles?.find((item) => item.docId === file.id);
  const mail = documentMailStatus(documentThread(deal, file.id), file.status);
  const request = [...(deal.docMail ?? [])].reverse().find((item) => item.docId === file.id && item.kind === "request");
  const received = Boolean(manual && request && Date.parse(manual.uploadedAt) >= Date.parse(request.at));
  const noted = Boolean(mail.at || manual);
  return {
    ...file,
    href: manual ? `/admin/desk/${deal.id}/manual-file/${encodeURIComponent(file.id)}` : file.href,
    status: received ? `Received from ${request?.party}` : mail.at ? mail.status : manual ? "Uploaded" : file.status,
    at: received ? manual?.uploadedAt ?? mail.at : mail.at ?? manual?.uploadedAt ?? file.at,
    sentAt: mail.sentAt,
    noted,
  };
}
