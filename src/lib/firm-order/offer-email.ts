import { escapeHtml } from "@/lib/email/brand";
import type { FirmOrderDraft } from "@/lib/firm-order/types";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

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
  "Load port:",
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
  const specs = shownSpecification(product, text(order.form_grade)) || (product ? "to confirm" : "");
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
    { label: "Load port:", value: text(order.load_port) },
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

function letterValue(body: string, label: string) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((item) => labelOn(item) === label);
  if (at < 0) return "";
  const parts = [lines[at]!.slice(label.length).trim()];
  for (let index = at + 1; index < lines.length && /^\s+\S/.test(lines[index] ?? ""); index += 1) {
    parts.push((lines[index] ?? "").trim());
  }
  return parts.filter(Boolean).join("\n");
}

/** Blank stored fields, and the specification written on the letter, are taken from the letter the desk can already see. */
export function fillBlankOrderFromLetter(order: FirmOrderDraft, body: string): FirmOrderDraft {
  const specification = letterValue(body, "Specifications:");
  return {
    ...order,
    form_grade: specification || text(order.form_grade),
    inspection: text(order.inspection) || letterValue(body, "Inspection:"),
    load_port: text(order.load_port) || letterValue(body, "Load port:"),
  };
}

/** Put any current offer line that an older saved letter does not have yet, in the usual order. */
export function ensureOfferLines(body: string, order: FirmOrderDraft): string {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const present = new Set(lines.map((line) => labelOn(line)).filter((label): label is (typeof OFFER_LABELS)[number] => Boolean(label)));
  const fields = firmOfferFields(order);
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index]!;
    const label = field.label as (typeof OFFER_LABELS)[number];
    if (present.has(label)) continue;
    const written = field.value ? offerLine(field.label, field.value) : field.label;
    let insertAt = lines.length;
    for (let prior = index - 1; prior >= 0; prior -= 1) {
      const at = lines.findIndex((line) => labelOn(line) === fields[prior]!.label);
      if (at < 0) continue;
      insertAt = at + 1;
      while (insertAt < lines.length && /^\s+\S/.test(lines[insertAt] ?? "")) insertAt += 1;
      break;
    }
    if (insertAt === lines.length) {
      const first = lines.findIndex((line) => labelOn(line));
      if (first >= 0) insertAt = first;
    }
    lines.splice(insertAt, 0, written, "");
    present.add(label);
  }
  return lines.join("\n");
}

/** Labels that still have no captured value. A sent email must not invent them or leave them blank. */
export function firmOfferMissing(order: FirmOrderDraft, body = ""): string[] {
  const written = body.trim() ? fillBlankOfferLines(body, order) : "";
  const parsed = written ? parseAlignedFields(written) : null;
  const fields = parsed ?? firmOfferFields(order);
  return fields.filter((field) => !field.value.trim()).map((field) => field.label.replace(/:$/, ""));
}

function offerLine(label: string, value: string) {
  const parts = value.split("\n");
  return parts
    .map((part, index) => (index === 0 ? `${label.padEnd(18, " ")}${part}` : `${" ".repeat(18)}${part}`))
    .join("\n");
}

function labelOn(line: string) {
  return OFFER_LABELS.find((item) => line.startsWith(item) && (line.length === item.length || line[item.length] === " ")) ?? null;
}

function offerLinesFrom(body: string, order: FirmOrderDraft, replace: (label: string, written: string) => boolean) {
  const fromOrder = new Map(firmOfferFields(order).map((field) => [field.label, field.value.trim()]));
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const label = labelOn(line);
    if (!label || !fromOrder.has(label)) {
      out.push(line);
      continue;
    }
    const written = line.slice(label.length).trim();
    const continuations: string[] = [];
    while (index + 1 < lines.length && /^\s+\S/.test(lines[index + 1] ?? "")) {
      index += 1;
      continuations.push(lines[index] ?? "");
    }
    if (!replace(label, written || continuations.length ? written || " " : "")) {
      out.push(line, ...continuations);
      continue;
    }
    const value = fromOrder.get(label) ?? "";
    out.push(value ? offerLine(label, value) : label);
  }
  return out.join("\n");
}

function withGreeting(body: string, order: FirmOrderDraft) {
  const who = firstName(order.buyer?.name ?? null);
  return body.replace(/^Hi(?:[^\n,]*)?,/m, who ? `Hi ${who},` : "Hi,");
}

/** A blank labelled line is filled from the stored offer. A line the desk has already written is kept. */
export function fillBlankOfferLines(body: string, order: FirmOrderDraft): string {
  return offerLinesFrom(body, order, (_label, written) => !written);
}

const FIELD_LABELS: Record<string, readonly string[]> = {
  product: ["Product:"],
  quantityMt: ["Quantity:"],
  unitPrice: ["Price:"],
  packing: ["Packing:"],
  incoterm: ["Destination:", "Price:", "Insurance:"],
  loadPort: ["Load port:"],
  inspection: ["Inspection:"],
  dischargePort: ["Destination:", "Price:"],
  origin: ["Origin:"],
  shipping: ["Shipment Period:"],
  freeDays: ["Free Days:"],
  law: ["Law:"],
  validity: ["Validity:"],
  paymentTerms: ["Payment terms:"],
};

/** The letter lines that follow one firm-offer box. */
export function offerLabelsForField(field: string) {
  return { labels: FIELD_LABELS[field] ?? [], greeting: field === "buyerName" };
}

/** Write the current offer boxes onto the matching letter lines, and leave every other line as the desk wrote it. */
export function writeOfferLines(body: string, order: FirmOrderDraft, labels: readonly string[], greeting = false) {
  const wanted = new Set(labels);
  const next = offerLinesFrom(body, order, (label) => wanted.has(label));
  return greeting ? withGreeting(next, order) : next;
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

const FONT = "'Segoe UI','Segoe UI Variable Text',sans-serif";
const RUN = `font-family:${FONT};font-size:11pt;font-weight:400;line-height:normal;color:#000000;`;
const STRONG = `font-family:${FONT};font-size:11pt;font-weight:700;`;
const EM = `font-family:${FONT};font-size:11pt;font-style:italic;font-weight:400;`;

function labelOf(line: string) {
  return OFFER_LABELS.find((item) => line.startsWith(item) && (line.length === item.length || line[item.length] === " ")) ?? null;
}

/** Bold and italic marks from the letter editor, in the same 11pt face. */
function inlineHtml(value: string) {
  return escapeHtml(value)
    .replace(/\*\*([\s\S]+?)\*\*/g, `<strong style="${STRONG}">$1</strong>`)
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,;:])/g, `$1<em style="${EM}">$2</em>`);
}

function paragraphHtml(value: string) {
  return `<p style="margin:0 0 16px;${RUN}">${inlineHtml(value).replace(/\n/g, "<br>")}</p>`;
}

type LetterBlock = { kind: "p"; text: string } | { kind: "fields"; rows: OfferLine[] };

function blocksFromLetter(text: string): LetterBlock[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: LetterBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (labelOf(line)) {
      const rows: OfferLine[] = [];
      while (index < lines.length) {
        const current = lines[index] ?? "";
        const label = labelOf(current);
        if (label) {
          rows.push({ label, value: current.slice(label.length).trim() });
          index += 1;
          continue;
        }
        if (rows.length && /^\s+\S/.test(current)) {
          const last = rows[rows.length - 1]!;
          last.value = last.value ? `${last.value}\n${current.trim()}` : current.trim();
          index += 1;
          continue;
        }
        if (!current.trim()) {
          let look = index + 1;
          while (look < lines.length && !(lines[look] ?? "").trim()) look += 1;
          const ahead = lines[look] ?? "";
          if (labelOf(ahead) || /^\s+\S/.test(ahead)) {
            index += 1;
            continue;
          }
        }
        break;
      }
      blocks.push({ kind: "fields", rows });
      continue;
    }
    if (!line.trim()) {
      index += 1;
      continue;
    }
    blocks.push({ kind: "p", text: line.trim() });
    index += 1;
  }
  return blocks;
}

function fieldsHtml(rows: OfferLine[]) {
  const cells = rows
    .map((row, index) => {
      const gap = index === rows.length - 1 ? "0" : "16px";
      const value = inlineHtml(row.value).replace(/\n/g, "<br>");
      return `<tr><td valign="top" style="padding:0 32px ${gap} 0;${RUN}white-space:nowrap;vertical-align:top;">${inlineHtml(row.label)}</td><td valign="top" style="padding:0 0 ${gap} 0;${RUN}vertical-align:top;">${value}</td></tr>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 16px;${RUN}"><tbody>${cells}</tbody></table>`;
}

/** The letter in Segoe UI 11pt. Offer labels share one column so the values line up. */
function plainBodyHtml(value: string) {
  const body = blocksFromLetter(value)
    .map((block) => (block.kind === "fields" ? fieldsHtml(block.rows) : paragraphHtml(block.text)))
    .join("");
  return `<div style="${RUN}">${body}</div>`;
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

/** True when the desk letter already follows the current firm-offer email. Older drafts do not. */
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
