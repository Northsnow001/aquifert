import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { bookOf, conflictAgainst, draftKey, emptyDraftBook, nextDraft, rememberVersion, type DraftKind, type DraftRecord } from "@/lib/aq-view-drafts/rules";

async function load() {
  return bookOf(await readDocument("aq-view-drafts"));
}

export async function readDraft(userId: string, kind: DraftKind, itemId: string) {
  const book = await load();
  return book.drafts.find((item) => item.key === draftKey(userId, kind, itemId)) ?? null;
}

export async function listDraftVersions(userId: string, kind: DraftKind, itemId: string) {
  const book = await load();
  const key = draftKey(userId, kind, itemId);
  return book.versions.filter((item) => item.key === key);
}

export async function saveDraft(input: {
  userId: string;
  author: string;
  kind: DraftKind;
  itemId: string;
  state: Record<string, unknown>;
  baseVersion: number;
  force?: boolean;
}) {
  const key = draftKey(input.userId, input.kind, input.itemId);
  const box: { conflict: DraftRecord | null; saved: DraftRecord | null } = { conflict: null, saved: null };
  await updateDocument("aq-view-drafts", (current) => {
    const book = bookOf(current);
    const existing = book.drafts.find((item) => item.key === key) ?? null;
    if (!input.force && conflictAgainst(existing, input.baseVersion) && existing) {
      box.conflict = existing;
      return book;
    }
    box.saved = nextDraft(existing, { key, userId: input.userId, author: input.author, kind: input.kind, itemId: input.itemId || "new", state: input.state }, new Date().toISOString());
    return rememberVersion(book, box.saved, existing ? "autosaved" : "created");
  });
  if (box.conflict) return { ok: false as const, conflict: box.conflict };
  if (!box.saved) throw new Error("Could not save the draft.");
  return { ok: true as const, draft: box.saved };
}

export async function markDraftPublished(userId: string, kind: DraftKind, itemId: string) {
  const key = draftKey(userId, kind, itemId);
  await updateDocument("aq-view-drafts", (current) => {
    const book = bookOf(current);
    const existing = book.drafts.find((item) => item.key === key);
    if (!existing) return book.drafts.length || book.versions.length ? book : emptyDraftBook();
    const published = { ...existing, publishedAt: new Date().toISOString() };
    return rememberVersion(book, published, "published");
  });
}

export async function discardDraft(userId: string, kind: DraftKind, itemId: string) {
  const key = draftKey(userId, kind, itemId);
  await updateDocument("aq-view-drafts", (current) => {
    const book = bookOf(current);
    const existing = book.drafts.find((item) => item.key === key);
    return {
      ...book,
      drafts: book.drafts.filter((item) => item.key !== key),
      audit: [{ at: new Date().toISOString(), userId, action: "discarded", key, version: existing?.version ?? 0 }, ...book.audit].slice(0, 400),
    };
  });
}

export async function restoreDraftVersion(userId: string, kind: DraftKind, itemId: string, version: number, author: string) {
  const key = draftKey(userId, kind, itemId);
  const box: { restored: DraftRecord | null } = { restored: null };
  await updateDocument("aq-view-drafts", (current) => {
    const book = bookOf(current);
    const found = book.versions.find((item) => item.key === key && item.version === version);
    if (!found) return book;
    const existing = book.drafts.find((item) => item.key === key) ?? null;
    box.restored = nextDraft(existing, { key, userId, author, kind, itemId: itemId || "new", state: found.state }, new Date().toISOString());
    return rememberVersion(book, box.restored, "restored");
  });
  return box.restored;
}
