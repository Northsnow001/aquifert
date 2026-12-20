import { DESK_EMAIL } from "@/lib/email/brand";
import type { DeliverySettings } from "@/lib/desk-settings/types";

/** Supplier trade mail always replies to the Aquifert desk inbox. */
export function supplierReplyDelivery(delivery: DeliverySettings): DeliverySettings {
  return { fromName: delivery.fromName.trim() || "Aquifert", replyTo: DESK_EMAIL };
}

const QUOTE_CUT =
  /(?:^|\n|\s)(?:>+\s*)?(?:On\s+(?:\d{1,2}\s+\w+\s+\d{4}|\w{3},?\s+\w+\s+\d{1,2},?\s+\d{4}|\w{3})[\s\S]{0,80}?wrote:|-----Original Message-----|From:\s+\S+@\S+)/i;

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function htmlToText(value: string) {
  return decodeEntities(
    value
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, "\n")
      .replace(/<\s*li[^>]*>/gi, "\n• ")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n"),
  );
}

function stripQuotedHistory(value: string) {
  const cut = value.search(QUOTE_CUT);
  const head = (cut >= 0 ? value.slice(0, cut) : value)
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n");
  return head.replace(/[,\s>]+$/g, "").trim();
}

function leadingSubject(value: string) {
  const match = value.trim().match(/^((?:re|fw|fwd)\s*:\s*)?(RFQ#?\s*\d+\s*\|\s*[^\n]+?)(?=\s+(?:Dear|Hello|Hi)\b|\n|$)/i);
  return match ? match[0].trim() : "";
}

function dropLeadingSubject(value: string, subject: string) {
  let text = value.trim();
  const guessed = subject || leadingSubject(text);
  const candidates = [guessed, guessed.replace(/^\s*(re|fw|fwd)\s*:\s*/i, "")].filter(Boolean);
  for (const item of candidates) {
    const escaped = item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`^(?:(?:re|fw|fwd)\\s*:\\s*)?${escaped}\\s*`, "i"), "").trim();
  }
  text = text.replace(/^(?:Supplier email from [^:]+:\s*)?(?:(?:re|fw|fwd)\s*:\s*)?RFQ#?\s*\d+[^\n]*\n+/i, "").trim();
  return text;
}

const FIELD_LABEL =
  "RFQ Reference|Unit Price|Total Value|Port of Loading|Load Port|Shipment Window|Payment Terms|Offer Validity|Product|Quantity|Currency|Incoterm|Packing|Validity|Origin|Price";

function restoreLetterShape(value: string) {
  let text = value.replace(/\u00a0/g, " ").trim();
  const flattened = !text.includes("\n") || text.split("\n").filter((line) => line.trim()).length < 4;
  if (flattened) {
    text = text
      .replace(/[ \t]*[•·][ \t]*/g, "\n")
      .replace(/(^|\n)[ \t]*firm offer details[ \t]*/gi, "$1Firm offer details\n")
      .replace(new RegExp(`(^|\\n)(${FIELD_LABEL})\\s*:\\s*\\*?\\s*`, "gi"), "$1$2: ")
      .replace(/([.!?])[ \t]+(?=We look forward\b)/gi, "$1\n")
      .replace(/([.!?])[ \t]+(?=(?:Best regards|Kind regards)\b)/gi, "$1\n");
  }
  text = text
    .replace(/\*{1,2}([^*\n]+?)\*{1,2}\s*:/g, "$1:")
    .replace(/\*{1,2}([^*\n]+?:)\*{1,2}/g, "$1")
    .replace(/:[ \t]*\*[ \t]*/g, ": ")
    .replace(/^[•*·\-]+[ \t]*/gm, "")
    .replace(/[ \t]{2,}/g, " ");

  const lines = text.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim());
  const shaped: string[] = [];
  const push = (line: string) => {
    if (!line) {
      if (shaped.length && shaped[shaped.length - 1] !== "") shaped.push("");
      return;
    }
    shaped.push(line);
  };

  for (const rawLine of lines) {
    let line = rawLine;
    if (!line || /^firm offer details$/i.test(line)) {
      if (/^firm offer details$/i.test(line)) {
        push("");
        push("Firm offer details");
      } else push("");
      continue;
    }
    const greeting = line.match(/^((?:dear|hello|hi)\b[^,]*,)\s+(.+)$/i);
    if (greeting) {
      push(greeting[1]);
      push("");
      line = greeting[2];
    }
    const field = line.match(new RegExp(`^(${FIELD_LABEL}):\\s*(.+)$`, "i"));
    if (field) {
      const value = field[2].replace(/^\*\s*/, "");
      const tail = value.match(/^(.*?)(?:\s+)(We look forward\b.+)$/i);
      push(`${field[1]}: ${tail ? tail[1] : value}`);
      if (tail) {
        push("");
        push(tail[2]);
      }
      continue;
    }
    const signoff = line.match(/^(.+?)[ \t]+((?:Best regards|Kind regards),?[ \t]+\S.*)$/i);
    if (signoff) {
      push(signoff[1]);
      line = signoff[2];
    }
    const close = line.match(/^((?:Best regards|Kind regards|Regards),?)\s+(.+)$/i);
    if (close) {
      push("");
      push(close[1].replace(/,?$/, ","));
      push(close[2].replace(/,+$/, ""));
      continue;
    }
    if (/^we look forward\b/i.test(line)) push("");
    push(line);
  }

  const compact = shaped.filter((line, index) => !(line === "" && /: /.test(shaped[index - 1] || "") && /: /.test(shaped[index + 1] || "")));
  return compact.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Turns a raw supplier email, including a flattened Gmail dump, into the letter the supplier wrote. */
export function formatSupplierReply(raw: string, subject = "") {
  const source = htmlToText(String(raw ?? "")).replace(/\r\n/g, "\n").trim();
  const foundSubject = subject.trim() || leadingSubject(source);
  const cleaned = restoreLetterShape(dropLeadingSubject(stripQuotedHistory(source), foundSubject));
  return {
    subject: foundSubject,
    body: cleaned || source,
  };
}

export function supplierLetterText(raw: string, subject = "") {
  const letter = formatSupplierReply(raw, subject);
  return [letter.subject, letter.body].filter(Boolean).join("\n\n");
}
