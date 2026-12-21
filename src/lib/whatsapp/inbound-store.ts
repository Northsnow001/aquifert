import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";

type InboundBook = {
  seen: string[];
  statuses: Record<string, { status: string; error: string; at: string }>;
};

function bookOf(raw: unknown): InboundBook {
  const row = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Partial<InboundBook>) : {};
  return {
    seen: Array.isArray(row.seen) ? row.seen.filter((item) => typeof item === "string") : [],
    statuses: row.statuses && typeof row.statuses === "object" ? row.statuses : {},
  };
}

export async function claimWhatsAppSid(sid: string) {
  if (!sid) return true;
  const box = { claimed: false };
  await updateDocument("whatsapp-inbound", (current) => {
    const book = bookOf(current);
    if (book.seen.includes(sid)) return book;
    box.claimed = true;
    return { ...book, seen: [sid, ...book.seen].slice(0, 4000) };
  });
  return box.claimed;
}

export async function recordWhatsAppStatus(sid: string, status: string, error: string) {
  if (!sid) return;
  await updateDocument("whatsapp-inbound", (current) => {
    const book = bookOf(current);
    return { ...book, statuses: { ...book.statuses, [sid]: { status, error, at: new Date().toISOString() } } };
  });
}

export async function whatsappStatusOf(sid: string) {
  const book = bookOf(await readDocument("whatsapp-inbound"));
  return book.statuses[sid] ?? null;
}
