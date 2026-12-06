import { EMAIL_ASSET_ORIGIN, escapeHtml } from "@/lib/email/brand";
import type { FirmOrderDraft } from "@/lib/firm-order/types";
import { markdownText, parseMarkdown, type Block, type Inline } from "@/lib/rich-text/markdown";

const SERIF = "Georgia,'Times New Roman',Times,serif";
const INK = "#1C1C1C";
const MUTED = "#464646";

const CUSTOMS = "duty unpaid, customs uncleared and taxes unpaid";
const FREE_DAYS = "As per standard terms and conditions of the liner";
const INSPECTION =
  "As per load port Certificate of Analysis (COA) and weight as per container line booking note or Bill of Lading (BL)";
const LAW = "Law of England and Wales";
const VALIDITY = "48 hours from this email";
const CLOSE =
  "This offer is subject to confirmation within the validity period stated above. Please let us know if you have any questions or require further clarification.";
const FOOTER =
  "Aquifert Limited | Company Registration No: 14506592. Registered Office: 71-75 Shelton Street, London, Greater London, WC2H 9JQ, United Kingdom.";

const br = (value: string) => escapeHtml(value).replace(/\n/g, "<br>");

function money(amount: number) {
  return amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type OfferLine = { label: string; value: string };

function firmOfferFields(order: FirmOrderDraft): OfferLine[] {
  const product = order.product.trim();
  const specs = order.form_grade.trim() || "As commercially agreed.";
  const tolerance = order.tolerance_pct || 5;
  const quantity = `${order.quantity_mt || "—"} MT +/- ${tolerance}% at Seller's option`;
  const origin = order.origin.trim() || "To be confirmed";
  const packing = order.packing.trim() || "To be confirmed";
  const port = (order.discharge_port || order.price_basis || "Destination to confirm").trim();
  const incoterm = order.incoterm.trim();
  const destination = /duty unpaid|customs uncleared|taxes unpaid/i.test(port)
    ? [incoterm, port].filter(Boolean).join(" ")
    : [[incoterm, port].filter(Boolean).join(" "), CUSTOMS].filter(Boolean).join(", ");
  const shipment = order.shipping.trim()
    ? `${order.shipping.trim()} from loading port at Seller's option (Co-shipment, transshipment, and partial deliveries allowed as specified)`
    : "From loading port at Seller's option (Co-shipment, transshipment, and partial deliveries allowed as specified)";
  const price =
    order.unit_price_usd != null
      ? `${order.currency || "USD"} ${money(order.unit_price_usd)} per MT ${[incoterm, port].filter(Boolean).join(" ")}`.trim()
      : "To be confirmed";
  const insurance = incoterm ? `As per applicable ${incoterm} rules` : "As per applicable Incoterm rules";
  return [
    { label: "Product", value: product },
    { label: "Specifications", value: specs },
    { label: "Quantity", value: quantity },
    { label: "Origin", value: origin },
    { label: "Packing", value: packing },
    { label: "Destination", value: destination },
    { label: "Free Days", value: FREE_DAYS },
    { label: "Shipping window", value: shipment },
    { label: "Price", value: price },
    { label: "Inspection", value: INSPECTION },
    { label: "Insurance", value: insurance },
    { label: "Payment Terms", value: order.payment_terms.trim() || "To be confirmed" },
    { label: "Law & Jurisdiction", value: LAW },
    { label: "Validity", value: VALIDITY },
  ];
}

function opening(order: FirmOrderDraft, note: string) {
  const written = note.trim();
  if (/^dear\b/i.test(written)) return [written];
  const buyer = order.buyer.name?.trim() || "Buyer";
  const product = order.product.trim();
  const standard = [
    `Dear ${buyer},`,
    "",
    `We are pleased to submit our firm offer on behalf of Aquifert for the ${product}, as detailed below:`,
  ];
  if (written) standard.push("", written);
  return standard;
}

function letterBlocks(input: { order: FirmOrderDraft; note: string }) {
  const fields = firmOfferFields(input.order);
  return {
    opening: opening(input.order, input.note),
    fields,
    close: CLOSE,
    signOff: ["Best regards,", "", "Matt O'Leary", "Aquifert Team"],
    footer: FOOTER,
  };
}

/** The firm offer as it is printed, for the buyer email and the desk preview. */
export function firmOfferMessageHtml(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  const logo = `${EMAIL_ASSET_ORIGIN}/logo-v2.png`;
  const intro = letter.opening
    .filter((line) => line.trim())
    .map((line) => `<p style="margin:0 0 14px; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${br(line)}</p>`)
    .join("");
  const fields = letter.fields
    .map(
      (line) =>
        `<p style="margin:14px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; font-weight:bold; color:${INK};">${escapeHtml(line.label)}:</p><p style="margin:0 0 4px; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${br(line.value)}</p>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff; border:1px solid #b4b4b4;">
<tr><td style="padding:22px 28px 0;" align="right"><img src="${logo}" alt="Aquifert" width="130" style="display:inline-block; width:130px; max-width:130px; height:auto; border:0;" /></td></tr>
<tr><td style="padding:18px 28px 28px;">
${intro}
${fields}
<p style="margin:18px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${escapeHtml(letter.close)}</p>
<p style="margin:18px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">Best regards,</p>
<p style="margin:14px 0 0; font-family:${SERIF}; font-size:14px; line-height:20px; color:${INK};">${escapeHtml("Matt O'Leary")}<br>Aquifert Team</p>
<p style="margin:18px 0 0; font-family:${SERIF}; font-size:11px; line-height:16px; color:${MUTED};">${escapeHtml(letter.footer)}</p>
</td></tr>
</table>`;
}

export function firmOfferMessageText(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  const fields = letter.fields.map((line) => `${line.label}:\n${line.value}`).join("\n\n");
  return [...letter.opening, "", fields, "", letter.close, "", ...letter.signOff, "", letter.footer].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** The letter, ready to edit. The same words as the firm offer, written as plain text. */
export function firmOfferLetterMarkdown(input: { order: FirmOrderDraft; note: string }) {
  const letter = letterBlocks(input);
  const fields = letter.fields.flatMap((line) => [`**${line.label}:**`, line.value, ""]);
  return [...letter.opening, "", ...fields, letter.close, "", ...letter.signOff, "", letter.footer].join("\n").replace(/\n{3,}/g, "\n\n").trim();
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
  const inner = parseMarkdown(markdown).map(emailBlock).join("") || `<p style="margin:0; font-family:${SERIF}; font-size:14px; color:${INK};">&nbsp;</p>`;
  const logo = `${EMAIL_ASSET_ORIGIN}/logo-v2.png`;
  const body = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff; border:1px solid #b4b4b4;">
<tr><td style="padding:22px 28px 8px;" align="right"><img src="${logo}" alt="Aquifert" width="130" style="display:inline-block; width:130px; max-width:130px; height:auto; border:0;" /></td></tr>
<tr><td style="padding:8px 28px 28px;">${inner}</td></tr>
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

export function firmOfferEmailDocument(input: { order: FirmOrderDraft; note: string }) {
  const body = firmOfferMessageHtml(input);
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>FIRM OFFER</title></head>
<body style="margin:0; padding:24px 12px; background:#f3f3f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px; max-width:640px;"><tr><td>${body}</td></tr></table>
</td></tr></table>
</body>
</html>`;
  return { html, text: firmOfferMessageText(input) };
}
