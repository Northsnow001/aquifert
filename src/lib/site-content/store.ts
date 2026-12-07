import "server-only";

import { unstable_rethrow } from "next/navigation";
import { headers } from "next/headers";
import { readDocument, updateDocument } from "@/lib/data/documents";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content/defaults";
import { normalizePage, normalizeSiteContent } from "@/lib/site-content/normalize";
import { SITE_PAGE_KEYS, type SiteContent, type SiteContentMeta, type SitePageKey } from "@/lib/site-content/schema";

type Stored = { content: SiteContent; meta: SiteContentMeta };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function parse(raw: unknown): Stored {
  const value = isRecord(raw) ? raw : {};
  const meta = isRecord(value.meta) ? value.meta : {};
  return {
    content: normalizeSiteContent(value),
    meta: Object.fromEntries(
      SITE_PAGE_KEYS.flatMap((key) => {
        const entry = meta[key];
        return isRecord(entry) && typeof entry.at === "string" ? [[key, { at: entry.at, by: typeof entry.by === "string" ? entry.by : "" }]] : [];
      }),
    ),
  };
}

/**
 * Read on the request, not during the static pass. `connection()` stalls that pass and the
 * page error boundary then shows it as a failed load. `headers()` waits for the same moment
 * and lets the page continue.
 */
async function liveRead(): Promise<unknown> {
  await headers();
  return readDocument("site-content");
}

/** Each call reads storage. A shared cache here would hand the admin refresh the copy from before the save. */
async function load(): Promise<Stored> {
  return parse(await liveRead());
}

/** For the admin editor: throws when storage cannot be read, so an outage is never shown as the defaults. */
export function getSiteContentForEdit() {
  return load();
}

/** For the public site: falls back to the launch wording rather than failing the page. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    return parse(await liveRead()).content;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[site-content] Could not read the saved website content, showing the defaults.", error);
    return DEFAULT_SITE_CONTENT;
  }
}

export async function saveSitePage<K extends SitePageKey>(key: K, value: unknown, by: string) {
  const page = normalizePage(key, value);
  const at = new Date().toISOString();
  await updateDocument("site-content", (raw) => {
    const current = isRecord(raw) ? raw : {};
    const meta = isRecord(current.meta) ? current.meta : {};
    return { ...current, [key]: page, meta: { ...meta, [key]: { at, by } } };
  });
  const stored = parse(await readDocument("site-content"));
  if (stored.meta[key]?.at !== at) throw new Error("The save did not reach the live page. Try again.");
  return { page: stored.content[key], at };
}
