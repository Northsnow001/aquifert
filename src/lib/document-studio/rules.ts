import { tablesFromBody } from "@/lib/document-studio/tables";
import { STUDIO_KIND_LABEL, STUDIO_KINDS, type StudioKind, type StudioSave, type StudioSection, type StudioSession, type StudioTable, type StudioVersion } from "@/lib/document-studio/types";

export function studioKindOf(value: string): StudioKind | null {
  return STUDIO_KINDS.includes(value as StudioKind) ? (value as StudioKind) : null;
}

export function templateKind(kind: StudioKind): "coa" | "tds" | null {
  if (kind === "coa" || kind === "final_coa") return "coa";
  if (kind === "tds" || kind === "final_tds") return "tds";
  return null;
}

export function studioKindLabel(kind: StudioKind, otherName?: string) {
  if (kind === "other" && otherName?.trim()) return otherName.trim();
  return STUDIO_KIND_LABEL[kind];
}

export function hiddenFromStudioList(filename: string) {
  return /cursor prompt/i.test(filename);
}

export function versionHasContent(version: Pick<StudioVersion, "fields" | "body"> & { tables?: StudioTable[] }) {
  const values = version.fields.map((field) => field.value.trim()).filter(Boolean);
  if (version.body.trim().length >= 20) return true;
  if ((version.tables ?? tablesFromBody(version.body)).some((table) => table.rows.length)) return true;
  return values.join(" ").length >= 12;
}

export function currentStudioVersion(session: Pick<StudioSession, "versions" | "currentVersion">) {
  const wanted = session.currentVersion ?? session.versions.at(-1)?.n;
  return session.versions.find((item) => item.n === wanted) ?? session.versions.at(-1) ?? null;
}

export function nextVersionNumber(session: Pick<StudioSession, "versions">) {
  return (session.versions.at(-1)?.n ?? 0) + 1;
}

export function restoreStudioVersion(session: StudioSession, versionN: number): StudioSession {
  if (!session.versions.some((item) => item.n === versionN)) throw new Error("That version is not on this conversion.");
  return { ...session, currentVersion: versionN };
}

export function defaultSaveSection(kind: StudioKind): StudioSection {
  return kind === "coa" || kind === "tds" ? "negotiation" : "execution";
}

export function saveDocId(kind: StudioKind, otherName?: string) {
  if (kind === "coa" || kind === "tds" || kind === "final_coa" || kind === "final_tds") return kind;
  if (kind === "other") {
    const slug = (otherName || "other").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
    return `custom-${slug || "other"}`;
  }
  return kind;
}

export function saveAllowed(kind: StudioKind, section: StudioSection) {
  return Boolean(kind) && (section === "negotiation" || section === "execution");
}

export function latestStudioVersion(session: Pick<StudioSession, "versions">) {
  return session.versions.reduce<(typeof session.versions)[number] | null>((latest, item) => (!latest || item.n > latest.n ? item : latest), null);
}

export function sameSave(saved: StudioSave | null | undefined, next: { section: StudioSection; dealId: string; docId: string; version: number }) {
  return Boolean(saved && saved.section === next.section && saved.dealId === next.dealId && saved.docId === next.docId && saved.version === next.version);
}

export function mimeFromBytes(bytes: Uint8Array, filename: string, fallback: string) {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "application/pdf";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return "image/webp";
  }
  const name = filename.toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return fallback || "application/pdf";
}

export function calendarDate(now = new Date()) {
  return now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function resolveRelativeDates(text: string, now = new Date()) {
  const today = calendarDate(now);
  const yesterday = calendarDate(new Date(now.getTime() - 86_400_000));
  const tomorrow = calendarDate(new Date(now.getTime() + 86_400_000));
  return text
    .replace(/\btoday\b/gi, today)
    .replace(/\byesterday\b/gi, yesterday)
    .replace(/\btomorrow\b/gi, tomorrow);
}

export function applyResolvedDates<T extends { fields: { label: string; value: string }[]; body: string; tables?: StudioTable[] }>(version: T, now = new Date()): T {
  return {
    ...version,
    body: resolveRelativeDates(version.body, now),
    fields: version.fields.map((field) => ({ ...field, value: resolveRelativeDates(field.value, now) })),
    tables: version.tables?.map((table) => ({
      ...table,
      title: table.title ? resolveRelativeDates(table.title, now) : table.title,
      headers: table.headers.map((header) => resolveRelativeDates(header, now)),
      rows: table.rows.map((row) => row.map((cell) => resolveRelativeDates(cell, now))),
    })),
  };
}

export function studioBusy(session: Pick<StudioSession, "busyAt">, now = Date.now()) {
  if (!session.busyAt) return false;
  const started = Date.parse(session.busyAt);
  return Number.isFinite(started) && now - started < 120_000;
}
