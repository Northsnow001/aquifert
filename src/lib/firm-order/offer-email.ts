import { EMAIL_ASSET_ORIGIN, escapeHtml } from "@/lib/email/brand";
import type { FirmOrderDraft } from "@/lib/firm-order/types";
import { markdownText, parseMarkdown, type Block, type Inline } from "@/lib/rich-text/markdown";

const SERIF = "Georgia,'Times New Roman',Times,serif";
const INK = "#1C1C1C";
const MUTED = "#464646";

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

const br = (value: string) => escapeHtml(value).replace(/\n/g, "<br>");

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
  const parsed = body.trim() ? parseAlignedFields(body) : null;
  const fields = parsed ?? firmOfferFields(order);
  return fields.filter((field) => !field.value.trim()).map((field) => field.label.replace(/:$/, ""));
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

function fieldTable(fields: OfferLine[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${fields
    .map((field) => {
      const value = field.value
        .split("\n")
        .map((line) => escapeHtml(line) || "&nbsp;")
        .join("<br>");
      return `<tr><td width="170" valign="top" style="width:170px; padding:0 12px 16px 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${escapeHtml(field.label)}</td><td valign="top" style="padding:0 0 16px 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${value}</td></tr>`;
    })
    .join("")}</table>`;
}

function offerShell(intro: string, fields: OfferLine[], close: string) {
  const logo = `${EMAIL_ASSET_ORIGIN}/logo-v2.png`;
  const paragraphs = intro
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p style="margin:0 0 14px; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${br(block)}</p>`)
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
<tr><td style="padding:8px 28px 28px;">
${paragraphs}
${fieldTable(fields)}
<p style="margin:4px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${escapeHtml(close)}</p>
<p style="margin:18px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">Best,<br>MOL</p>
${FOOTER_LINES.map(
  (line, index) =>
    `<p style="margin:${index === 0 ? 18 : 0}px 0 0; font-family:${SERIF}; font-size:11px; line-height:16px; color:${MUTED};">${escapeHtml(line)}</p>`,
).join("")}
<p style="margin:16px 0 0;"><img src="${logo}" alt="Aquifert" width="130" style="display:block; width:130px; max-width:130px; height:auto; border:0;" /></p>
</td></tr>
</table>`;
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

/** The firm offer as it is printed, for the buyer email and the desk preview. */
export function firmOfferMessageHtml(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  return offerShell(letter.opening.join("\n"), letter.fields, letter.close);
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

const emailText = (nodes: Inline[]): string =>
  nodes
    .map((node) => {
      if (node.t === "text") return escapeHtml(node.v);
      if (node.t === "br") return "<br>";
      if (node.t === "strong") return `<strong>${emailText(node.c)}</strong>`;
      if (node.t === "em") return `<em>${emailText(node.c)}</em>`;
      return emailText("c" in node ? node.c : []);
    })
    .join("");

function emailBlock(block: Block) {
  const text = `font-family:${SERIF}; color:${INK};`;
  if (block.t === "h" && block.level === 1) {
    return `<p style="margin:0 0 16px; ${text} font-size:22px; line-height:26px; font-weight:bold; letter-spacing:0.5px; text-align:center;">${emailText(block.c)}</p>`;
  }
  if (block.t === "h") {
    return `<p style="margin:18px 0 8px; ${text} font-size:13px; line-height:18px; font-weight:bold;">${emailText(block.c)}</p>`;
  }
  if (block.t === "p") return `<p style="margin:0 0 12px; ${text} font-size:14px; line-height:20px;">${emailText(block.c) || "&nbsp;"}</p>`;
  if (block.t === "quote") return `<p style="margin:0 0 12px; ${text} font-size:14px; line-height:20px; font-style:italic;">${emailText(block.c)}</p>`;
  if (block.t === "list") {
    return block.items
      .map((item) => `<p style="margin:0 0 8px; ${text} font-size:14px; line-height:20px;">• ${emailText(item.c)}</p>`)
      .join("");
  }
  return "";
}

/** The edited letter, set in the firm-offer email. */
export function firmOfferEmailFromMarkdown(markdown: string) {
  const aligned = parseAlignedFields(markdown);
  if (aligned) {
    const intro = markdown.split(/\r?\n/).slice(0, markdown.split(/\r?\n/).findIndex((line) => line.startsWith("Product"))).join("\n");
    const close = markdown.match(/We will be pressing the supplier to ensure this remains an urgent order\./)?.[0]
      ?? "We will be pressing the supplier to ensure this remains an urgent order.";
    const html = wrapOffer(offerShell(intro, aligned, close));
    return { html, text: markdownText(markdown) };
  }
  const inner = parseMarkdown(markdown).map(emailBlock).join("") || `<p style="margin:0; font-family:${SERIF}; font-size:14px; color:${INK};">&nbsp;</p>`;
  const logo = `${EMAIL_ASSET_ORIGIN}/logo-v2.png`;
  const body = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
<tr><td style="padding:8px 28px 8px;">${inner}</td></tr>
<tr><td style="padding:8px 28px 28px;"><img src="${logo}" alt="Aquifert" width="130" style="display:block; width:130px; max-width:130px; height:auto; border:0;" /></td></tr>
</table>`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>FIRM OFFER</title></head>
<body style="margin:0; padding:24px 12px; background:#f3f3f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px; max-width:640px;"><tr><td>${body}</td></tr></table>
</td></tr></table>
</body>
</html>`;
  return { html, text: markdownText(markdown) };
}

function wrapOffer(body: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Firm Offer</title></head>
<body style="margin:0; padding:24px 12px; background:#f3f3f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px; max-width:640px;"><tr><td>${body}</td></tr></table>
</td></tr></table>
</body>
</html>`;
}

export function firmOfferEmailDocument(input: { order: FirmOrderDraft; note: string }) {
  const html = wrapOffer(firmOfferMessageHtml(input));
  return { html, text: firmOfferMessageText(input) };
}
