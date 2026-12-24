import { emailOpensEnquiry } from "@/lib/whatsapp/rfq-collect-logic";
import { plainEmail, submitDraft, upsertInbound, type EmailBook, type EmailThread, type InboundMail } from "@/lib/email-enquiries/logic";

export type MailClass = "new_enquiry" | "enquiry_reply" | "auto_reply" | "bounce" | "spam" | "non_enquiry";

const PRODUCT = /\b(ammonium nitrate|urea|dap|mop|map|npk|sop|kcl|tsp|ssp|uan|ammonium|nitrate|phosphate|sulphate|sulfate|potash)\b/i;
const QUANTITY = /\b(\d[\d,]*(?:\.\d+)?)\s*(?:mt|metric tonnes?|tonnes?|tons?)\b/i;
const PACKING = /\b(bulk|big bags?|50\s?kg(?: bags?)?|bags?|jumbo bags?)\b/i;
const INCOTERM = /\b(FOB|CFR|CIF|DAP|EXW)\b/i;
const SHIPMENT = /\b((?:january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+20\d{2})?|prompt|spot|q[1-4](?:\s*20\d{2})?|20\d{2})\b/i;
const DESTINATION = /\b(?:discharge port|port of discharge|destination port|destination|to)\b\s*[:\-]?\s*([A-Za-z][A-Za-z .,'-]{1,60})/i;
const DESTINATION_STOP = new Set(["quote", "quotation", "confirm", "the", "our", "you", "your", "take", "send", "us", "me", "know", "provide", "supply", "buy", "order", "price", "a", "an", "be", "see", "port"]);
const SPECIFICATION = /(?:specification|specs?)\s*[:\-]\s*([^\n]+)/i;
const GRADE = /\b(granular|prilled|crystalline|technical grade)\b/i;
const DISCHARGE = /(?:discharge port|destination port|port of discharge|port of destination)\s*[:\-]?\s*([^\n]+)/i;
const ASKS_PRICE = /\b(your price|firm price|best price|quote me|what(?:'s| is) the price|usd|us\$|\$)\b/i;

const REQUIRED = [
  ["product", "the product"],
  ["quantity", "the quantity in metric tonnes"],
  ["packing", "the packing"],
  ["destination", "the discharge port"],
  ["shipment", "the shipment window"],
] as const;

export function classifyInbound(text: string, subject: string, from: string, matched: boolean): MailClass {
  const blob = `${from}\n${subject}\n${text}`;
  if (/mailer-daemon|postmaster@|undeliverable|delivery status notification|delivery has failed/i.test(blob)) return "bounce";
  if (/\b(out of office|automatic reply|auto-reply|autoreply|away from the office)\b/i.test(blob)) return "auto_reply";
  if (/\b(viagra|crypto giveaway|you have won)\b/i.test(blob)) return "spam";
  if (matched) return "enquiry_reply";
  if (emailOpensEnquiry(`${subject}\n${text}`) || PRODUCT.test(blob)) return "new_enquiry";
  return "non_enquiry";
}

function captured(pattern: RegExp, text: string) {
  const found = text.match(pattern);
  return found?.[1]?.trim().replace(/[.,;:]+$/, "") ?? "";
}

function cleanPlace(value: string) {
  return value.trim().replace(/\s+/g, " ").replace(/[.,;:]+$/, "").slice(0, 80);
}

function destinationOf(text: string) {
  const found = text.match(DESTINATION);
  if (!found) return "";
  const place = cleanPlace(found[1]).split(/\s+/).slice(0, 6).join(" ");
  const first = place.split(/\s+/)[0]?.toLowerCase() ?? "";
  if (!place || DESTINATION_STOP.has(first)) return "";
  return place;
}

function specificationOf(text: string) {
  const labelled = text.match(SPECIFICATION)?.[1] ?? "";
  if (labelled.trim()) return cleanPlace(labelled);
  return text.match(GRADE)?.[1]?.trim() ?? "";
}

function dischargePortOf(text: string) {
  const labelled = text.match(DISCHARGE)?.[1] ?? "";
  if (labelled.trim()) return cleanPlace(labelled);
  return "";
}

export function extractEnquiryFields(text: string): NonNullable<InboundMail["fields"]> {
  const fields: NonNullable<InboundMail["fields"]> = {};
  const product = captured(PRODUCT, text);
  const quantity = captured(QUANTITY, text).replace(/,/g, "");
  const packing = captured(PACKING, text);
  const dischargePort = dischargePortOf(text);
  const destination = destinationOf(text) || dischargePort;
  const specification = specificationOf(text);
  const incoterm = captured(INCOTERM, text).toUpperCase();
  const shipment = captured(SHIPMENT, text);
  if (product) fields.product = { value: product, confidence: 0.8, evidence: product };
  if (specification) fields.specification = { value: specification, confidence: 0.7, evidence: specification };
  if (quantity) fields.quantity = { value: quantity, confidence: 0.8, evidence: quantity };
  if (packing) fields.packing = { value: packing, confidence: 0.7, evidence: packing };
  if (destination) fields.destination = { value: destination, confidence: 0.6, evidence: destination };
  if (dischargePort || destination) fields.dischargePort = { value: dischargePort || destination, confidence: dischargePort ? 0.8 : 0.6, evidence: dischargePort || destination };
  if (incoterm) fields.incoterm = { value: incoterm, confidence: 0.8, evidence: incoterm };
  if (shipment) fields.shipment = { value: shipment, confidence: 0.6, evidence: shipment };
  return fields;
}

export function missingFields(thread: EmailThread) {
  return REQUIRED.filter(([name]) => !thread.fields[name]?.value.trim()).map(([, label]) => label);
}

function greeting(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return first ? `Dear ${first},` : "Dear there,";
}

export function replySubject(thread: EmailThread) {
  const base = thread.subject.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i, "").trim();
  const withRef = base.includes(thread.reference) ? base : `${base} [${thread.reference}]`;
  return `Re: ${withRef}`;
}

export function composeReply(thread: EmailThread, sourceText: string) {
  const known = REQUIRED.filter(([name]) => thread.fields[name]?.value.trim()).map(([name, label]) => `${label[0].toUpperCase()}${label.slice(1)}: ${thread.fields[name].value}`);
  const missing = missingFields(thread);
  const lines = [greeting(thread.buyerName), "", "Thank you for your enquiry."];
  if (known.length) {
    lines.push("", "We have noted:", ...known.map((line) => `- ${line}`));
  }
  if (thread.materialNote) lines.push("", `We have updated this from your latest message: ${thread.materialNote}.`);
  if (missing.length) {
    lines.push("", "Please send the following so we can take this forward:", ...missing.map((item, index) => `${index + 1}. ${item[0].toUpperCase()}${item.slice(1)}`));
  } else {
    lines.push("", "This is enough for us to take the enquiry to the trade desk. We will come back to you from there.");
  }
  if (ASKS_PRICE.test(sourceText)) lines.push("", "A person on the desk will reply on price. This note does not confirm a price, availability, or a delivery date.");
  else lines.push("", "This note does not confirm a price, availability, or a delivery date.");
  lines.push("", "Kind regards,", "Aquifert");
  return lines.join("\n");
}

function mergeFields(extracted: NonNullable<InboundMail["fields"]>, supplied: InboundMail["fields"]) {
  const fields = { ...extracted };
  for (const [name, field] of Object.entries(supplied ?? {})) {
    if (field.value?.trim()) fields[name] = field;
  }
  return fields;
}

export function ingestEnquiry(book: EmailBook, mail: InboundMail) {
  const text = plainEmail(mail.html, mail.text);
  const fields = mergeFields(extractEnquiryFields(`${mail.subject}\n${text}`), mail.fields);
  const saved = upsertInbound(book, { ...mail, text, fields });
  if (saved.outcome === "rejected" || saved.outcome === "duplicate") return { ...saved, mailClass: "" as const, draftId: "", missing: [] as string[] };
  const thread = book.threads.find((item) => item.id === saved.threadId);
  if (!thread) return { ...saved, mailClass: "" as const, draftId: "", missing: [] as string[] };
  const mailClass = classifyInbound(text, mail.subject, mail.from, saved.outcome === "matched");
  thread.mailClass = mailClass;
  if (mailClass === "auto_reply") thread.followUpsPaused = true;
  if (mailClass === "spam" || mailClass === "non_enquiry") thread.status = "needs_review";
  if (mailClass === "bounce" || mailClass === "auto_reply" || mailClass === "spam" || mailClass === "non_enquiry") {
    return { ...saved, mailClass, draftId: "", missing: missingFields(thread) };
  }
  const body = composeReply(thread, text);
  const draft = submitDraft(book, { threadId: thread.id, subject: replySubject(thread), text: body, at: mail.receivedAt || new Date().toISOString() });
  if (missingFields(thread).length === 0 && thread.status !== "awaiting_approval") thread.status = "ready";
  return { ...saved, mailClass, draftId: draft.ok ? draft.draftId : "", missing: missingFields(thread), draftState: draft.ok ? draft.state : "held" };
}
