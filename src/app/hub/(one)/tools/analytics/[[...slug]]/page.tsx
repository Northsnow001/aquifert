import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { AnalyticsHost } from "@/analytics-workspace/host";
import type { CmsHeading } from "@/components/cms-preview";
import type { AppPageKey } from "@/lib/site-content/app-pages";
import type { SiteContentMeta } from "@/lib/site-content/schema";
import { getSiteContent, getSiteContentForEdit } from "@/lib/site-content/store";

export const dynamic = "force-dynamic";

const ROUTES: { route: string; page: AppPageKey }[] = [
  { route: "/", page: "hubReports" },
  { route: "/freight", page: "hubFreightBoard" },
  { route: "/tracker", page: "hubMarket" },
  { route: "/exporters", page: "hubProducers" },
  { route: "/importers", page: "hubMarketAlerts" },
  { route: "/prices", page: "hubPlansAccess" },
];

function headingOf(content: Awaited<ReturnType<typeof getSiteContent>>, key: AppPageKey): CmsHeading {
  const heading = content[key].heading;
  return { eyebrow: heading.eyebrow, title: heading.title, description: heading.description, tip: heading.tip };
}

export default async function AnalyticsPage() {
  let content = await getSiteContent();
  let meta: SiteContentMeta = {};
  try {
    const stored = await getSiteContentForEdit();
    content = stored.content;
    meta = stored.meta;
  } catch (error) {
    unstable_rethrow(error);
    meta = {};
  }
  const headings: Record<string, CmsHeading> = {};
  for (const item of ROUTES) {
    if (meta[item.page]) headings[item.route] = headingOf(content, item.page);
  }
  const mapSaved = meta.hubMap?.at ?? "";
  const overviewSaved = meta.hubReports?.at ?? "";
  const home: AppPageKey | null = mapSaved || overviewSaved ? (mapSaved > overviewSaved ? "hubMap" : "hubReports") : null;
  if (home) headings["/"] = headingOf(content, home);
  return (
    <Suspense fallback={<p className="text-sm text-dim">Loading AQ Analytics…</p>}>
      <AnalyticsHost headings={headings} />
    </Suspense>
  );
}
