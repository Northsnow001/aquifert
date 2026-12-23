"use client";

import type { ReactNode } from "react";
import type { TickerItem } from "@/components/hub/market-ticker";
import { ZeroHeader } from "./ZeroHeader";
import { ZeroSideNav } from "./ZeroSideNav";

/** AQ Zero subscriber page shell: portal header, side menu and content. */
export function ZeroShell({
  dateLabel,
  initial,
  name,
  menu,
  ticker,
  offerCount,
  nextRelease,
  children,
}: {
  dateLabel: string;
  initial: string;
  name: string;
  menu: { href: string; label: string; exact?: boolean }[];
  ticker: TickerItem[];
  offerCount: number;
  nextRelease: string;
  children: ReactNode;
}) {
  return (
    <div className="aq-zero min-h-screen max-w-full overflow-x-clip bg-[#f4f6f8]">
      <ZeroHeader dateLabel={dateLabel} initial={initial} name={name} menu={menu} ticker={ticker} />
      <div className="mx-auto grid w-full max-w-[1640px] grid-cols-1 items-start gap-6 px-4 pb-20 pt-6 md:px-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:pt-8">
        <aside className="min-w-0 rounded-2xl border border-black/[.06] bg-[#eef1f4] p-3 lg:sticky lg:top-6">
          <ZeroSideNav offerCount={offerCount} nextRelease={nextRelease} />
        </aside>
        <main id="main" className="flex min-w-0 flex-col gap-6">
          {children}
        </main>
      </div>
    </div>
  );
}
