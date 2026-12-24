import "server-only";

import { allowlistedAdminEmails } from "@/lib/admin-access";
import { DEFAULT_DESK_SETTINGS } from "@/lib/desk-settings/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { SITE_URL } from "@/lib/email/brand";
import { deskAlertEmail } from "@/lib/email/templates";
import { sendEmail, type MailKind } from "@/lib/mailer";
import { deskInbox } from "@/lib/email/member-emails";
import { isAlertInbox } from "@/lib/trade/admin-alert-logic";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import type { DeskCandidate } from "@/lib/trade/desk-closer-logic";

function origin() {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || SITE_URL;
}

function routableInbox(addr: string) {
  const email = addr.trim().toLowerCase();
  return isAlertInbox(email) ? email : "";
}

async function deliverAdmins(input: { kind: MailKind; subject: string; heading: string; preheader: string; rows: Array<[string, string]> }) {
  let delivery = DEFAULT_DESK_SETTINGS.delivery;
  try {
    delivery = (await getDeskSettings()).delivery;
  } catch (error) {
    console.error("[trade-admin-alert] desk settings", error);
  }
  const email = deskAlertEmail(input);
  const to = [
    ...new Set(
      [
        process.env.DESK_ALERT_EMAIL,
        deskInbox(delivery.replyTo),
        ...allowlistedAdminEmails(),
      ]
        .map((addr) => routableInbox(String(addr || "")))
        .filter(Boolean),
    ),
  ];
  if (!to.length) {
    console.error("[trade-admin-alert] no recipients", input.kind, input.subject);
    return false;
  }
  const results = await Promise.all(to.map((addr) => sendEmail({ kind: input.kind, to: addr, ...email }, delivery)));
  let sent = false;
  for (const row of results) {
    if (row.status === "sent") sent = true;
    else console.error("[trade-admin-alert]", row.status, row.to, row.subject, row.error || "not delivered");
  }
  return sent;
}

/** Sends before the caller returns. A background send was being dropped before the provider accepted it. */
async function mailAdmins(input: { kind: MailKind; subject: string; heading: string; preheader: string; rows: Array<[string, string]> }) {
  try {
    return await deliverAdmins({ ...input, rows: await rowsWithSpecification(input.rows) });
  } catch (error) {
    console.error("[trade-admin-alert]", error);
    return false;
  }
}

/** A desk mail that names the product also names the specification, for example NPK 8-12-20. */
async function rowsWithSpecification(rows: Array<[string, string]>) {
  if (!rows.some(([label, value]) => label === "Product" && value.trim())) return rows;
  if (rows.some(([label]) => label === "Specification")) return rows;
  const product = rows.find(([label]) => label === "Product")?.[1] || "";
  const request = rows.find(([label]) => label === "Request")?.[1] || "";
  let specification = "";
  try {
    const { findRfqIdByCode, getTradeRfqByCode, getTradeRfqDesk } = await import("@/lib/trade/store");
    const rfq = request ? await getTradeRfqByCode(request) : null;
    specification = enquirySpecificationLine(product, String(rfq?.specification || ""));
    if (!specification && request) {
      const id = String(rfq?.id || "") || (await findRfqIdByCode(request)) || "";
      const desk = id ? await getTradeRfqDesk(id).catch(() => null) : null;
      specification = enquirySpecificationLine(product || desk?.productLabel || "", desk?.specification || "");
    }
  } catch (error) {
    console.error("[trade-admin-alert] specification", error);
  }
  const shown = specification || "to confirm";
  const next: Array<[string, string]> = [];
  for (const row of rows) {
    next.push(row);
    if (row[0] === "Product") next.push(["Specification", shown]);
  }
  return next;
}

function offerLine(offer: DeskCandidate, index: number) {
  const price = `${offer.unitPrice} ${offer.currency}/MT`.trim();
  const terms = [offer.incoterm, offer.loadPort].filter(Boolean).join(" ");
  return `${index + 1}. ${offer.supplierName} · ${price}${terms ? ` ${terms}` : ""}`;
}

export async function notifyDeskShortlist(input: {
  requestId: string;
  dealId: string;
  product: string;
  buyer: string;
  quantityMt: string;
  destination: string;
  reason: "first_quote" | "three_quotes" | "wait_elapsed";
  offers: DeskCandidate[];
}) {
  const why =
    input.reason === "three_quotes"
      ? "Three unique supplier quotes are in. The first three by time are on Matt's desk."
      : input.reason === "first_quote"
        ? "The first supplier quote is in. The enquiry is now in Trade Negotiation, and later quotes will be added to the same trade."
        : "24 hours passed with at least one quote. Whatever we have is on Matt's desk.";
  await mailAdmins({
    kind: "desk-shortlist-admin",
    subject: `Desk shortlist — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Supplier quotes ready for Matt",
    preheader: why,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Product", input.product],
      ["Buyer", input.buyer],
      ["Quantity", input.quantityMt],
      ["Destination", input.destination],
      ["Why now", why],
      ["Shortlist", input.offers.map(offerLine).join("\n")],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifyBuyerConversationStarted(input: {
  buyer: string;
  phone: string;
  company?: string;
  message: string;
  buyerId?: string | null;
}) {
  const who = input.buyer.trim() || input.phone;
  await mailAdmins({
    kind: "buyer-chat-admin",
    subject: `${who} has started a conversation`,
    heading: `${who} has started a conversation`,
    preheader: `${who} just wrote in on WhatsApp.`,
    rows: [
      ["Buyer", input.buyer],
      ["Company", input.company || ""],
      ["WhatsApp", input.phone],
      ["First message", input.message.slice(0, 500)],
      ["Open buyers", `${origin()}/admin/trade/buyers`],
    ],
  });
}

export async function notifyTradeOpened(input: {
  requestId: string;
  product: string;
  buyer: string;
  quantityMt: string;
  destination: string;
}) {
  await mailAdmins({
    kind: "rfq-opened-admin",
    subject: `New trade ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "New trade intent",
    preheader: `${input.buyer} named ${input.product} on ${displayRfqCode(input.requestId)}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Quantity", input.quantityMt],
      ["Destination", input.destination],
      ["Open RFQ", `${origin()}/admin/trade/rfqs`],
    ],
  });
}

export async function notifyRfqSentToSuppliers(input: {
  requestId: string;
  product: string;
  buyer: string;
  sent: number;
  failed: number;
  skipped: number;
  total: number;
}) {
  await mailAdmins({
    kind: "rfq-fanout-admin",
    subject: `${displayRfqCode(input.requestId)} sent to ${input.sent} suppliers — ${input.product}`,
    heading: "Buyer request sent to suppliers",
    preheader: `${displayRfqCode(input.requestId)} went to WeChat (${input.sent} sent, ${input.failed} failed, ${input.skipped} skipped).`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Sent", String(input.sent)],
      ["Failed", String(input.failed)],
      ["No WeChat ID", String(input.skipped)],
      ["Suppliers on book", String(input.total)],
      ["Open tracker", `${origin()}/admin/trade/rfqs`],
    ],
  });
}

export async function notifyNegotiationAwaitingMatt(input: {
  requestId: string;
  product: string;
  buyer: string;
  price: string;
  buyerText: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "negotiation-desk",
    subject: `Negotiation awaiting Matt — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Negotiation awaiting Matt",
    preheader: `${input.buyer} wants to change the indication on ${displayRfqCode(input.requestId)}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Indication", input.price],
      ["They wrote", input.buyerText.slice(0, 800)],
      ["Open negotiation", `${origin()}/admin/desk/negotiation`],
    ],
  });
}

export async function notifyFirmOfferOnDesk(input: {
  requestId: string;
  product: string;
  buyer: string;
  packing: string;
  payment: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "firm-offer-desk-admin",
    subject: `Firm offer on desk — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Firm offer ready for Matt",
    preheader: `${displayRfqCode(input.requestId)} is on the desk to review and send.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Packing", input.packing],
      ["Payment", input.payment],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifySupplierQuote(input: {
  requestId: string;
  supplier: string;
  product: string;
  unitPrice: string;
  incoterm: string;
  noOffer?: boolean;
}) {
  await mailAdmins({
    kind: "supplier-quote-admin",
    subject: input.noOffer
      ? `No offer — ${displayRfqCode(input.requestId)} — ${input.supplier}`
      : `Supplier quote — ${displayRfqCode(input.requestId)} — ${input.supplier}`,
    heading: input.noOffer ? "Supplier sent no offer" : "Supplier quote received",
    preheader: input.noOffer
      ? `${input.supplier} has no offer on ${displayRfqCode(input.requestId)}.`
      : `${input.supplier} quoted ${input.unitPrice} on ${displayRfqCode(input.requestId)}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Supplier", input.supplier],
      ["Product", input.product],
      ["Quote", input.noOffer ? "NO OFFER" : input.unitPrice],
      ["Incoterm", input.incoterm],
      ["Open tracker", `${origin()}/admin/trade/rfqs`],
    ],
  });
}

export async function notifyIndicationSent(input: {
  requestId: string;
  product: string;
  buyer: string;
  price: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "indication-sent-admin",
    subject: `Indication sent — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Indication sent to the buyer",
    preheader: `${displayRfqCode(input.requestId)} went to ${input.buyer} at ${input.price}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Indication", input.price],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifyFirmOfferSent(input: {
  requestId: string;
  product: string;
  buyer: string;
  to: string;
  dealId: string;
  millName?: string;
  millEmail?: string;
  millEmailStatus?: string;
}) {
  await mailAdmins({
    kind: "firm-offer-sent-admin",
    subject: `Firm offer sent — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Firm offer emailed to the buyer",
    preheader: `${displayRfqCode(input.requestId)} FO went to ${input.to}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Buyer email", input.to],
      ["Supplier", input.millName || ""],
      ["Supplier email", input.millEmail || "not on file"],
      ["Supplier email status", input.millEmailStatus || ""],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifyPiOnDesk(input: {
  requestId: string;
  product: string;
  buyer: string;
  channel: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "pi-desk-admin",
    subject: `Proforma on desk — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Buyer accepted the firm offer",
    preheader: `${displayRfqCode(input.requestId)} PI is on the desk to review and send.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Accepted via", input.channel],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifyPiSent(input: {
  requestId: string;
  product: string;
  buyer: string;
  to: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "pi-sent-admin",
    subject: `Proforma sent — ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Proforma invoice emailed",
    preheader: `${displayRfqCode(input.requestId)} PI went to ${input.to}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Sent to", input.to],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

export async function notifySupplierPackIssued(input: {
  requestId: string;
  product: string;
  supplier: string;
  dealId: string;
  millEmail?: string;
  millEmailStatus?: string;
}) {
  await mailAdmins({
    kind: "supplier-pack-admin",
    subject: `Supplier pack issued — ${displayRfqCode(input.requestId)} — ${input.supplier}`,
    heading: "Supplier documents issued",
    preheader: `${displayRfqCode(input.requestId)} pack went to ${input.supplier}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Supplier", input.supplier],
      ["Product", input.product],
      ["Supplier email", input.millEmail || "not on file"],
      ["Supplier email status", input.millEmailStatus || ""],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}

/** Desk mail shows the specification as the product and grade, for example NPK 8-12-20. */
export function enquirySpecificationLine(product: string, specification: string) {
  return shownSpecification(product, specification);
}

export async function notifyRfqSubmitted(input: {
  requestId: string;
  rfqId?: string;
  product: string;
  specification?: string;
  buyer: string;
  quantityMt: string;
  destination: string;
}) {
  const chat = input.rfqId
    ? `${origin()}/admin/desk/inquiries/ai/${input.rfqId}`
    : `${origin()}/admin/desk/inquiries`;
  return mailAdmins({
    kind: "rfq-submitted-admin",
    subject: `RFQ submitted ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Buyer confirmed the enquiry",
    preheader: `${input.buyer} confirmed ${displayRfqCode(input.requestId)}. The WhatsApp thread is yours.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Specification", enquirySpecificationLine(input.product, input.specification || "")],
      ["Quantity", input.quantityMt],
      ["Destination", input.destination],
      ["Open the chat", chat],
    ],
  });
}

export async function notifySupplierMatchRun(input: {
  requestId: string;
  product: string;
  quantity: string;
  matched: number;
  sent: number;
  failed: number;
  outcome: string;
}) {
  await mailAdmins({
    kind: "supplier-match-admin",
    subject: `Supplier match ${displayRfqCode(input.requestId)} — ${input.product}`,
    heading: "Supplier quote matching",
    preheader: input.outcome,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Product", input.product],
      ["Quantity", input.quantity || "to be confirmed"],
      ["Matched", String(input.matched)],
      ["Sent", String(input.sent)],
      ["Failed", String(input.failed)],
      ["Outcome", input.outcome],
      ["Open tracker", `${origin()}/admin/trade/rfqs`],
    ],
  });
}

export async function notifySupplierApprovalRequest(input: { company: string; contact: string; products: string; openId: string }) {
  await mailAdmins({
    kind: "supplier-match-admin",
    subject: `Approve supplier ${input.company}`,
    heading: "Supplier waiting for approval",
    preheader: `${input.company} will not receive quote requests until approved.`,
    rows: [
      ["Company", input.company],
      ["Contact", input.contact || "to be confirmed"],
      ["Products", input.products || "none"],
      ["WeChat", input.openId],
      ["Review", `${origin()}/admin/trade/suppliers`],
    ],
  });
}

export async function notifySupplierCatalogueHandoff(input: { supplierId: string; openId: string }) {
  await mailAdmins({
    kind: "supplier-match-admin",
    subject: "Supplier catalogue message needs a person",
    heading: "WeChat catalogue handoff",
    preheader: "A supplier sent two messages the catalogue chat could not classify.",
    rows: [
      ["Supplier", input.supplierId || "unknown"],
      ["WeChat", input.openId],
      ["Open suppliers", `${origin()}/admin/trade/suppliers`],
    ],
  });
}

export async function notifyBuyerAgreedIndication(input: {
  requestId: string;
  product: string;
  buyer: string;
  price: string;
  dealId: string;
}) {
  await mailAdmins({
    kind: "buyer-yes-admin",
    subject: `${input.buyer} agreed the indication on ${displayRfqCode(input.requestId)}`,
    heading: "Buyer agreed — collecting firm-offer terms",
    preheader: `${input.buyer} said YES on ${displayRfqCode(input.requestId)}.`,
    rows: [
      ["Request", displayRfqCode(input.requestId)],
      ["Buyer", input.buyer],
      ["Product", input.product],
      ["Indication", input.price],
      ["Open desk", `${origin()}/admin/desk/${input.dealId}`],
    ],
  });
}
