"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { SiteContent } from "@/lib/site-content/schema";

const TOOLS: { href: string; label: string; id: string }[] = [
  { href: "/hub/tools", label: "World Map", id: "world" },
  { href: "/hub/tools?view=calc", label: "Cost Calculator", id: "calc" },
  { href: "/hub/tools?view=how", label: "How It's Made", id: "how" },
  { href: "/hub/tools?view=glossary", label: "Glossary", id: "glossary" },
];

const ANALYTICS: { href: string; label: string; id: string }[] = [
  { href: "/hub/tools/analytics", label: "Overview", id: "overview" },
  { href: "/hub/tools/analytics/exporters", label: "Exporters", id: "exporters" },
  { href: "/hub/tools/analytics/importers", label: "Importers", id: "importers" },
  { href: "/hub/tools/analytics/seasonal", label: "Seasonal Trends", id: "seasonal" },
  { href: "/hub/tools/analytics/country/TUR", label: "Country Report", id: "country" },
  { href: "/hub/tools/analytics/freight", label: "Freight", id: "freight" },
  { href: "/hub/tools/analytics/tracker/TUR", label: "Market Tracker", id: "tracker" },
  { href: "/hub/tools/analytics/prices", label: "Prices", id: "prices" },
];

function analyticsId(pathname: string) {
  if (pathname.startsWith("/hub/tools/analytics/exporters")) return "exporters";
  if (pathname.startsWith("/hub/tools/analytics/importers")) return "importers";
  if (pathname.startsWith("/hub/tools/analytics/seasonal")) return "seasonal";
  if (pathname.startsWith("/hub/tools/analytics/country")) return "country";
  if (pathname.startsWith("/hub/tools/analytics/freight")) return "freight";
  if (pathname.startsWith("/hub/tools/analytics/tracker")) return "tracker";
  if (pathname.startsWith("/hub/tools/analytics/prices")) return "prices";
  return "overview";
}

function TabRow({ items, current }: { items: { href: string; label: string; id: string }[]; current: string }) {
  return (
    <div className="flex items-end gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const on = item.id === current;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium no-underline ${
              on ? "border-blue text-blue" : "border-transparent text-mid hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

export function ToolsTabs({ labels }: { labels?: SiteContent["hubTools"]["tabs"] }) {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const current = view === "calc" || view === "how" || view === "glossary" ? view : "world";
  const items = labels
    ? [
        { href: "/hub/tools", label: labels.map, id: "world" },
        { href: "/hub/tools?view=calc", label: labels.calc, id: "calc" },
        { href: "/hub/tools?view=how", label: labels.how, id: "how" },
        { href: "/hub/tools?view=glossary", label: labels.glossary, id: "glossary" },
      ]
    : TOOLS;
  return <TabRow items={items} current={pathname.startsWith("/hub/tools/analytics") ? "" : current} />;
}

/** Secondary destinations inside AQ Analytics. The workspace sidebar is the one shown on those pages. */
export function AnalyticsTabs() {
  const pathname = usePathname();
  return <TabRow items={ANALYTICS} current={analyticsId(pathname)} />;
}

export function ToolsHeading({ title = "AQ Trader Tools" }: { title?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight text-ink md:text-3xl">{title}</h1>
      <span className="rounded-full border border-border bg-s2 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-mid">Beta</span>
    </div>
  );
}
