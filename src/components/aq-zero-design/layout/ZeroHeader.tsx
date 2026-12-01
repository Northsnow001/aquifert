"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MarketTicker, type TickerItem } from "@/components/hub/market-ticker";
import { cn } from "@/components/aq-zero-design/lib/utils";
import { AquifertLogo } from "./AquifertLogo";

export function ZeroHeader({
  dateLabel,
  initial,
  name,
  menu,
  ticker,
}: {
  dateLabel: string;
  initial: string;
  name: string;
  menu: { href: string; label: string; exact?: boolean }[];
  ticker: TickerItem[];
}) {
  const path = usePathname();
  return (
    <header className="bg-navy text-white">
      <div className="mx-auto flex max-w-[1640px] items-center gap-3 px-4 py-4 md:px-10">
        <Link href="/hub" aria-label="Aquifert home"><AquifertLogo tone="light" /></Link>
        <div className="ml-auto flex items-center gap-2">
          <form action="/hub/aq-zero/catalogue" className="relative hidden lg:block">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/60" aria-hidden="true" />
            <input name="q" type="search" placeholder="Search..." className="h-11 w-72 rounded-full border border-white/15 bg-white/5 pl-9 pr-4 text-sm text-white placeholder:text-white/60" />
          </form>
          <Link href="/hub/aquibot" className="hidden min-h-touch items-center gap-2 rounded-full bg-aquibot px-4 text-sm font-bold sm:inline-flex">Ask Aquibot</Link>
          <Link href="/hub/account" className="flex size-11 items-center justify-center rounded-full bg-white/15 text-sm font-bold" aria-label={`Signed in as ${name}`}>{initial}</Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-2 px-4 py-4 md:px-10">
          <p className="text-2xl font-extrabold md:text-[30px]">Aquifert ONE</p>
          <p className="flex items-center gap-3">
            <span className="rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-white/70">Buyer portal</span>
            <span className="hidden text-sm text-white/80 sm:inline">{dateLabel}</span>
          </p>
        </div>
        <nav aria-label="Aquifert ONE" className="mx-auto max-w-[1640px] overflow-x-auto px-4 md:px-10">
          <ul className="flex min-w-max items-center text-sm font-bold uppercase tracking-[0.08em]">
            {menu.map((item) => {
              const onZero = path.startsWith("/hub/aq-zero");
              const active = item.href === "/hub/aq-zero"
                ? onZero
                : onZero && item.href.startsWith("/hub/aq-zero")
                  ? false
                  : item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
              return (
                <li key={item.label}>
                  <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-touch items-center gap-1 px-5 py-3", active ? "border-b-[3px] border-[#5FB08A]" : "text-white/90 hover:text-white")}>
                    {item.label}
                    {item.label === "Client suite" ? <ChevronDown className="size-4" aria-hidden="true" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      <MarketTicker items={ticker} />
    </header>
  );
}
