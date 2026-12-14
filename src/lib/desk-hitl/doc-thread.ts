import type { DeskDeal, DeskDocMail } from "@/lib/desk-hitl/types";

const DOC_MATCH: { id: string; test: RegExp }[] = [
  { id: "commercial_invoice", test: /\bcommercial invoice\b/i },
  { id: "firm_offer", test: /\bfirm offer\b/i },
  { id: "proforma", test: /\bproforma\b|\binvoice\b/i },
  { id: "sales_contract", test: /\bsales contract\b/i },
  { id: "purchase_contract", test: /\bpurchase contract\b/i },
  { id: "purchase_order", test: /\bpurchase order\b/i },
  { id: "documentary_instructions", test: /\bdocumentary instructions\b/i },
  { id: "packing_list", test: /\bpacking lists?\b/i },
  { id: "bag_design", test: /\bbag designs?\b/i },
  { id: "coa", test: /\bcoa\b|certificate of analysis/i },
  { id: "tds", test: /\btds\b|technical data sheet/i },
  { id: "coo", test: /\bcoo\b|certificate of origin/i },
  { id: "sgs", test: /\bsgs\b/i },
  { id: "bl", test: /\bbill of lading\b/i },
];

export type ThreadLine = DeskDocMail & { id: string };

export function documentReplyOutcome(text: string): DeskDocMail["outcome"] {
  const t = text.toLowerCase();
  if (/\b(reject|rejected|decline|declined|do not accept|not accepted)\b/.test(t)) return "rejected";
  if (/\b(change|changes|amend|amended|revise|revision|correction|please update|not correct)\b/.test(t)) return "changes";
  if (/\b(received|receipt|confirm|confirmed|accepted|accept|noted)\b/.test(t)) return "received";
  return undefined;
}

export function matchDocumentId(text: string) {
  return DOC_MATCH.find((row) => row.test.test(text))?.id ?? null;
}

function namedDocument(deal: DeskDeal, text: string) {
  const hay = text.toLowerCase();
  const custom = (deal.customDocuments ?? []).find((doc) => {
    const title = doc.title.trim().toLowerCase();
    return title.length >= 3 && hay.includes(title);
  });
  return custom?.id ?? matchDocumentId(text);
}

function seedSend(deal: DeskDeal, docId: string): ThreadLine | null {
  if (docId === "firm_offer" && deal.firmOffer?.sentAt) {
    return { id: `seed-firm_offer`, docId, at: deal.firmOffer.sentAt, kind: "send", party: "buyer", to: deal.firmOffer.sentTo || "", subject: "Firm offer" };
  }
  if (docId === "proforma" && deal.pi?.sentAt) {
    return { id: `seed-proforma`, docId, at: deal.pi.sentAt, kind: "send", party: "buyer", to: deal.pi.sentTo || "", subject: "Proforma invoice" };
  }
  if (docId === "sales_contract" && deal.salesContract?.sentAt) {
    return { id: `seed-sales_contract`, docId, at: deal.salesContract.sentAt, kind: "send", party: "buyer", to: deal.salesContract.sentTo || "", subject: "Sales contract" };
  }
  if ((docId === "purchase_order" || docId === "purchase_contract" || docId === "documentary_instructions") && deal.supplierPackSentAt) {
    return { id: `seed-${docId}`, docId, at: deal.supplierPackSentAt, kind: "send", party: "supplier", to: "", subject: "Supplier pack" };
  }
  return null;
}

function latestOutbound(lines: ThreadLine[], party: "buyer" | "supplier", before: string) {
  return [...lines].reverse().find((line) => line.party === party && (line.kind === "send" || line.kind === "request") && line.at <= before)?.docId ?? null;
}

/** Oldest first. Stored mail, the original send, and email replies that name this document. */
export function documentThread(deal: DeskDeal, docId: string): ThreadLine[] {
  const stored = (deal.docMail ?? []).filter((row) => row.docId === docId).map((row, index) => ({ ...row, id: row.id || `${docId}-${row.at}-${index}` }));
  const lines = [...stored];
  if (!lines.some((line) => line.kind === "send" || line.kind === "request")) {
    const seeded = seedSend(deal, docId);
    if (seeded) lines.push(seeded);
  }
  const storedReplies = lines.filter((line) => line.kind === "reply").map((line) => (line.body ?? "").trim()).filter(Boolean);
  for (const reply of replyLines(deal, docId)) {
    const key = (reply.body ?? "").trim();
    if (!key || storedReplies.some((body) => body === key || body.includes(key) || key.includes(body))) continue;
    storedReplies.push(key);
    lines.push(reply);
  }
  return lines.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

function replyLines(deal: DeskDeal, docId: string): ThreadLine[] {
  const offer = deal.offers?.find((item) => item.id === deal.selectedOfferId) ?? null;
  const notes: { at: string; party: "buyer" | "supplier"; from: string; text: string }[] = [];
  for (const row of deal.messages ?? []) {
    if (row.channel === "email" && row.from === "buyer") notes.push({ at: row.at, party: "buyer", from: deal.buyerEmail || "", text: row.text });
  }
  for (const row of offer?.messages ?? []) {
    if (row.channel === "email" && row.from === "supplier") notes.push({ at: row.at, party: "supplier", from: offer?.supplierEmail || "", text: row.text });
  }
  const out: ThreadLine[] = [];
  for (const note of notes) {
    const named = namedDocument(deal, note.text);
    const outcome = documentReplyOutcome(note.text);
    const outbound = latestOutbound(documentOutbound(deal), note.party, note.at);
    const hit = named === docId || (!named && outcome && outbound === docId);
    if (!hit) continue;
    out.push({
      id: `msg-${docId}-${note.at}`,
      docId,
      at: note.at,
      kind: "reply",
      party: note.party,
      to: note.from,
      body: note.text,
      outcome,
    });
  }
  return out;
}

function documentOutbound(deal: DeskDeal): ThreadLine[] {
  const ids = new Set<string>([...(deal.docMail ?? []).map((row) => row.docId), "firm_offer", "proforma", "sales_contract", "purchase_order", "purchase_contract", "documentary_instructions"]);
  return [...ids].flatMap((id) => documentThreadWithoutReplies(deal, id));
}

function documentThreadWithoutReplies(deal: DeskDeal, docId: string): ThreadLine[] {
  const stored = (deal.docMail ?? []).filter((row) => row.docId === docId && row.kind !== "reply").map((row, index) => ({ ...row, id: row.id || `${docId}-${index}` }));
  if (stored.length) return stored;
  const seeded = seedSend(deal, docId);
  return seeded ? [seeded] : [];
}

export function replyOnDocument(deal: DeskDeal, input: { at: string; party: "buyer" | "supplier"; from: string; subject: string; text: string }): DeskDocMail | null {
  const blob = `${input.subject}\n${input.text}`;
  const named = namedDocument(deal, blob);
  const outbound = latestOutbound(documentOutbound(deal), input.party, input.at);
  const outcome = documentReplyOutcome(blob);
  const docId = named ?? (outcome ? outbound : null);
  if (!docId) return null;
  return {
    id: `mail-${input.at}-${docId}`,
    docId,
    at: input.at,
    kind: "reply",
    party: input.party,
    to: input.from,
    subject: input.subject,
    body: input.text.slice(0, 2000),
    outcome,
  };
}

export function documentMailStatus(lines: ThreadLine[], fallback: string) {
  const latest = lines.length ? lines[lines.length - 1] : undefined;
  const firstOut = lines.find((line) => line.kind === "send" || line.kind === "request") ?? null;
  if (!latest) return { status: fallback, at: null as string | null, sentAt: null as string | null };
  const status = latest.kind === "reply"
    ? latest.outcome === "rejected"
      ? `Rejected by ${latest.party}`
      : latest.outcome === "changes"
        ? `Changes requested by ${latest.party}`
        : latest.outcome === "received"
          ? `Receipt confirmed by ${latest.party}`
          : `Reply from ${latest.party}`
    : latest.kind === "request"
      ? `Requested from ${latest.party}`
      : `Sent to ${latest.party}`;
  return { status, at: latest.at, sentAt: firstOut?.at ?? null };
}

export function threadLabel(line: ThreadLine) {
  if (line.kind === "reply") {
    if (line.outcome === "rejected") return `Rejected by the ${line.party}`;
    if (line.outcome === "changes") return `Changes requested by the ${line.party}`;
    if (line.outcome === "received") return `Receipt confirmed by the ${line.party}`;
    return `Reply from the ${line.party}`;
  }
  return line.kind === "request" ? `Requested from the ${line.party}` : `Sent to the ${line.party}`;
}
