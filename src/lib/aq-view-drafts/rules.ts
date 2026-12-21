export type DraftKind = "analysis" | "telex" | "hedge" | "briefing";

export type DraftRecord = {
  key: string;
  userId: string;
  author: string;
  kind: DraftKind;
  itemId: string;
  version: number;
  updatedAt: string;
  state: Record<string, unknown>;
  publishedAt: string | null;
};

export type DraftBook = {
  drafts: DraftRecord[];
  versions: DraftRecord[];
  audit: { at: string; userId: string; action: string; key: string; version: number }[];
};

export function emptyDraftBook(): DraftBook {
  return { drafts: [], versions: [], audit: [] };
}

export function draftKey(userId: string, kind: DraftKind, itemId: string) {
  return `${userId}:${kind}:${itemId || "new"}`;
}

export function bookOf(raw: unknown): DraftBook {
  const row = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Partial<DraftBook>) : {};
  return {
    drafts: Array.isArray(row.drafts) ? row.drafts : [],
    versions: Array.isArray(row.versions) ? row.versions : [],
    audit: Array.isArray(row.audit) ? row.audit : [],
  };
}

export function newerDraft(draft: DraftRecord | null, publishedAt: string | null) {
  if (!draft || draft.publishedAt) return false;
  if (!publishedAt) return true;
  return Date.parse(draft.updatedAt) > Date.parse(publishedAt);
}

export function conflictAgainst(current: DraftRecord | null, baseVersion: number) {
  if (!current) return false;
  return current.version !== baseVersion;
}

export function nextDraft(current: DraftRecord | null, input: Omit<DraftRecord, "version" | "updatedAt" | "publishedAt"> & { publishedAt?: string | null }, at: string): DraftRecord {
  return {
    ...input,
    version: (current?.version ?? 0) + 1,
    updatedAt: at,
    publishedAt: input.publishedAt ?? null,
  };
}

const KEEP_VERSIONS = 40;

export function rememberVersion(book: DraftBook, draft: DraftRecord, action: string): DraftBook {
  const versions = [draft, ...book.versions.filter((item) => !(item.key === draft.key && item.version === draft.version))].slice(0, KEEP_VERSIONS * 20);
  const drafts = [draft, ...book.drafts.filter((item) => item.key !== draft.key)];
  return {
    drafts,
    versions,
    audit: [{ at: draft.updatedAt, userId: draft.userId, action, key: draft.key, version: draft.version }, ...book.audit].slice(0, 400),
  };
}
