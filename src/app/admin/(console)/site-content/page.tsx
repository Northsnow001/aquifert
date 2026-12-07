import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { SiteContentEditor } from "@/components/admin/site-content/editor";
import { PageHeader } from "@/components/admin/ui";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content/defaults";
import { SITE_PAGE_KEYS, SITE_SCHEMA, type PageSchema, type SiteContentMeta, type SitePageKey } from "@/lib/site-content/schema";
import { getSiteContentForEdit } from "@/lib/site-content/store";

export const dynamic = "force-dynamic";

const AREAS = [
  { key: "site", label: "Public website" },
  { key: "hub", label: "Hub plan pages" },
  { key: "app", label: "App pages" },
] as const;

const stamp = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function SiteContentPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const pageKey: SitePageKey = SITE_PAGE_KEYS.includes(params.page as SitePageKey) ? (params.page as SitePageKey) : "home";
  const page = SITE_SCHEMA[pageKey];

  let loaded: Awaited<ReturnType<typeof getSiteContentForEdit>> | null = null;
  let loadError = "";
  try {
    loaded = await getSiteContentForEdit();
  } catch (error) {
    unstable_rethrow(error);
    loadError = error instanceof Error ? error.message : "The saved website content could not be read.";
  }
  const meta: SiteContentMeta = loaded?.meta ?? {};

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Content Management"
        description="Edit the wording on the public website, the hub plan pages, and every page inside the app. Hide or show a section, and reorder the sections on hub plan pages. Each save shows straight away. A single Telex, trade or published note keeps the text on that record."
      />

      <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-border" aria-label="Pages">
        {AREAS.map((area, areaIndex) => (
          <div key={area.key} className={`flex shrink-0 items-end gap-1 ${areaIndex ? "ml-3 border-l border-border pl-3" : ""}`}>
            <span className="mb-3 mr-1 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">{area.label}</span>
            {SITE_PAGE_KEYS.filter((key) => (SITE_SCHEMA[key] as PageSchema).area === area.key || (area.key === "site" && !(SITE_SCHEMA[key] as PageSchema).area)).map((key) => {
              const active = key === pageKey;
              const saved = meta[key];
              return (
                <Link
                  key={key}
                  href={`?page=${key}`}
                  aria-current={active ? "page" : undefined}
                  title={SITE_SCHEMA[key].description}
                  className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13.5px] font-semibold no-underline transition ${
                    active ? "border-blue text-blue" : "border-transparent text-mid hover:text-ink"
                  }`}
                >
                  {SITE_SCHEMA[key].label}
                  {saved ? <span className="rounded-full bg-[#eaf5f0] px-1.5 py-px font-mono text-[10.5px] text-[#2f6f57]">{stamp(saved.at)}</span> : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <p className="mb-4 text-[13px] text-mid">
        <span className="font-semibold text-ink">{page.label}</span>
        {page.path ? <span className="font-mono text-[12px] text-dim"> · {page.path}</span> : null} · {page.description}
      </p>

      {loaded ? (
        <SiteContentEditor
          key={pageKey}
          pageKey={pageKey}
          initial={loaded.content[pageKey]}
          defaults={DEFAULT_SITE_CONTENT[pageKey]}
          savedAt={meta[pageKey]?.at ?? null}
          savedBy={meta[pageKey]?.by ?? null}
        />
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-danger">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">The saved website content could not be loaded, so editing is paused to avoid overwriting it.</p>
            <p className="mt-0.5">{loadError} Check Settings › Data storage, then reload this page.</p>
          </div>
        </div>
      )}
    </div>
  );
}
