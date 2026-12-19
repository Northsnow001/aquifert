import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import type { StudioBook, StudioSession } from "@/lib/document-studio/types";

function bookOf(raw: unknown): StudioBook {
  const sessions = raw && typeof raw === "object" && Array.isArray((raw as StudioBook).sessions) ? (raw as StudioBook).sessions : [];
  return { sessions };
}

export async function listStudioSessions() {
  return bookOf(await readDocument("document-studio")).sessions;
}

export async function getStudioSession(id: string) {
  return (await listStudioSessions()).find((session) => session.id === id) ?? null;
}

export async function saveStudioSession(session: StudioSession) {
  await updateDocument("document-studio", (raw) => {
    const book = bookOf(raw);
    const sessions = [session, ...book.sessions.filter((item) => item.id !== session.id)].slice(0, 80);
    return { sessions };
  });
  return session;
}

export async function removeStudioSession(id: string) {
  await updateDocument("document-studio", (raw) => {
    const book = bookOf(raw);
    return { sessions: book.sessions.filter((item) => item.id !== id) };
  });
}
