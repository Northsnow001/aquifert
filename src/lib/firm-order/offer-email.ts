import { escapeHtml } from "@/lib/email/brand";
import type { FirmOrderDraft } from "@/lib/firm-order/types";

const CUSTOMS = "duty unpaid, customs uncleared and taxes unpaid";
const PRICE_CUSTOMS = "duty unpaid, taxes unpaid and customs uncleared";
const FOOTER_LINES = [
  "Aquifert Limited",
  "71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom",
  "mol@aquifert.com | www.aquifert.com",
] as const;

const OFFER_LABELS = [
  "Product:",
  "Specifications:",
  "Quantity:",
  "Origin:",
  "Packing:",
  "Destination:",
  "Free Days:",
  "Shipment Period:",
  "Price:",
  "Inspection:",
  "Insurance:",
  "Payment terms:",
  "Law:",
  "Validity:",
] as const;

function money(amount: number) {
  return amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function offerAmount(amount: number) {
  return Number.isInteger(amount) ? String(amount) : money(amount);
}

type OfferLine = { label: string; value: string };

function firstName(name: string | null) {
  const token = (name || "").trim().split(/\s+/)[0] || "";
  return token && !token.includes("@") ? token : "";
}

function firmOfferFields(order: FirmOrderDraft): OfferLine[] {
  const product = text(order.product);
  const specs = text(order.form_grade);
  const quantity = order.quantity_mt ? `${order.quantity_mt}MTS +/- ${order.tolerance_pct ?? 0}% at seller option` : "";
  const origin = text(order.origin);
  const packing = text(order.packing);
  const port = text(order.discharge_port || order.price_basis);
  const incoterm = text(order.incoterm);
  const place = [incoterm, port].filter(Boolean).join(" ");
  const destination = !place ? "" : /duty unpaid|customs uncleared|taxes unpaid/i.test(place) ? place : `${place} ${CUSTOMS}`;
  const pricedPlace = place && !/duty unpaid|customs uncleared|taxes unpaid/i.test(place) ? `${place} ${PRICE_CUSTOMS}` : place;
  const priceNumber = typeof order.unit_price_usd === "number" ? order.unit_price_usd : null;
  const amount = priceNumber != null ? `${text(order.currency) || "USD"} ${offerAmount(priceNumber)}` : "";
  const price = amount && pricedPlace ? `${amount} /MT ${pricedPlace}` : amount ? `${amount} /MT` : "";
  return [
    { label: "Product:", value: product },
    { label: "Specifications:", value: specs },
    { label: "Quantity:", value: quantity },
    { label: "Origin:", value: origin },
    { label: "Packing:", value: packing },
    { label: "Destination:", value: destination },
    { label: "Free Days:", value: text(order.free_days) },
    { label: "Shipment Period:", value: text(order.shipping) },
    { label: "Price:", value: price },
    { label: "Inspection:", value: text(order.inspection) },
    { label: "Insurance:", value: incoterm ? `As per ${incoterm} Incoterm` : "" },
    { label: "Payment terms:", value: text(order.payment_terms) },
    { label: "Law:", value: text(order.law) },
    { label: "Validity:", value: text(order.validity) },
  ];
}

/** Labels that still have no captured value. A sent email must not invent them or leave them blank. */
export function firmOfferMissing(order: FirmOrderDraft, body = ""): string[] {
  const written = body.trim() ? fillBlankOfferLines(body, order) : "";
  const parsed = written ? parseAlignedFields(written) : null;
  const fields = parsed ?? firmOfferFields(order);
  return fields.filter((field) => !field.value.trim()).map((field) => field.label.replace(/:$/, ""));
}

/** Blank lines in the letter take the value typed on the form. A line the desk already wrote is left as it is. */
export function fillBlankOfferLines(body: string, order: FirmOrderDraft): string {
  const fromOrder = new Map(firmOfferFields(order).map((field) => [field.label, field.value.trim()]));
  return body.replace(/\r\n/g, "\n").split("\n").map((line) => {
    const label = OFFER_LABELS.find((item) => line.startsWith(item) && (line.length === item.length || line[item.length] === " "));
    if (!label || line.slice(label.length).trim()) return line;
    const value = fromOrder.get(label) ?? "";
    return value ? `${label.padEnd(18, " ")}${value}` : line;
  }).join("\n");
}

function opening(order: FirmOrderDraft, note: string) {
  const name = firstName(order.buyer?.name ?? null);
  const lines = [`Hi${name ? ` ${name}` : ""},`, "", "Great to receive the confirmation.", "", "We can confirm as closed as per our outline below."];
  const written = note.trim();
  if (written && !/^dear\b/i.test(written) && !/we are pleased to submit our firm offer/i.test(written)) lines.push("", written);
  return lines;
}

function letterBlocks(input: { order: FirmOrderDraft; note: string }) {
  const fields = firmOfferFields(input.order);
  return {
    opening: opening(input.order, input.note),
    fields,
    close: "We will be pressing the supplier to ensure this remains an urgent order.",
    signOff: ["Best,", "MOL"],
    footer: FOOTER_LINES.join("\n"),
  };
}

function plainFields(fields: OfferLine[]) {
  return fields
    .map((field) => {
      const lines = field.value.split("\n");
      const written = lines.length ? lines : [""];
      return written
        .map((line, index) => (index === 0 ? `${field.label.padEnd(18, " ")}${line}` : `${" ".repeat(18)}${line}`))
        .join("\n");
    })
    .join("\n\n");
}

/** The letter, with line breaks kept and no email template around it. */
function plainBodyHtml(value: string) {
  return `<div style="white-space:pre-wrap">${escapeHtml(value)}</div>`;
}

function parseAlignedFields(markdown: string): OfferLine[] | null {
  if (!markdown.includes("We can confirm as closed as per our outline below.")) return null;
  const lines = markdown.split(/\r?\n/);
  const fields: OfferLine[] = [];
  for (const line of lines) {
    if (/^We will be pressing/.test(line.trim())) break;
    const label = OFFER_LABELS.find((item) => line.startsWith(item) && (line.length === item.length || line[item.length] === " "));
    if (label) {
      fields.push({ label, value: line.slice(label.length).trim() });
      continue;
    }
    if (fields.length && /^\s+\S/.test(line)) {
      const last = fields[fields.length - 1];
      last.value = last.value ? `${last.value}\n${line.trim()}` : line.trim();
    }
  }
  return fields.length >= 8 ? fields : null;
}

/** The firm offer as the buyer email body: the letter text, with no designed layout. */
export function firmOfferMessageHtml(input: { order: FirmOrderDraft; note: string }) {
  return plainBodyHtml(firmOfferMessageText(input));
}

export function firmOfferMessageText(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  return [...letter.opening, "", plainFields(letter.fields), "", letter.close, "", ...letter.signOff, "", letter.footer].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** True when the desk letter already follows the 14-field firm-offer email. Older drafts do not. */
export function isCurrentFirmOfferLetter(body: string) {
  return body.includes("We can confirm as closed as per our outline below.") && OFFER_LABELS.every((label) => body.includes(label));
}

/** The letter, ready to edit. The same words as the firm offer, written as plain text. */
export function firmOfferLetterMarkdown(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  return [...letter.opening, "", plainFields(letter.fields), "", letter.close, "", ...letter.signOff, "", letter.footer].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** The edited letter, sent as the email body with no template around it. */
export function firmOfferEmailFromMarkdown(markdown: string) {
  const text = markdown.replace(/\r\n/g, "\n").trim();
  return { html: plainBodyHtml(text), text };
}

export function firmOfferEmailDocument(input: { order: FirmOrderDraft; note: string }) {
  const text = firmOfferMessageText(input);
  return { html: plainBodyHtml(text), text };
}
