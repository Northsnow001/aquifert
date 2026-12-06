"use client";

import { ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/aq-zero-design/lib/utils";
import { AquifertLogo } from "./AquifertLogo";

const GROUPS = [
  { label: "Overview", href: "/admin" },
  { label: "Content Management", href: "/admin/site-content" },
  { label: "Publishing", href: "/admin/telex" },
  { label: "Library", href: "/admin/library" },
  { label: "AQ modules", href: "/admin/aq-access" },
  { label: "Calculators", href: "/admin/freight-calculator" },
  { label: "Trade Negotiation", href: "/admin/desk" },
] as const;

const BOTTOM = [
  { label: "Trade book", href: "/admin/trade" },
  { label: "Aquifert repository", href: "/admin/trade/documents" },
  { label: "Assistant", href: "/admin/aquibot" },
  { label: "Members", href: "/admin/members" },
  { label: "Move", href: "/admin/import" },
] as const;

export type AdminCounts = { needs: number; live: number; catalogue: number; settings: number };

function badge(count: number, suffix = "") {
  if (count <= 0) return null;
  return suffix ? `${count} ${suffix}` : String(count);
}

/** Admin sidebar. Existing groups stay collapsed and open the matching admin page. */
export function AdminSidebar({ user, counts, onNavigate }: { user: { name: string; email: string; initial: string }; counts: AdminCounts; onNavigate?: () => void }) {
  const path = usePathname();
  const sections = [
    {
      title: "Weekly cycle",
      items: [
        { id: "overview", label: "Overview", mark: "•", href: "/admin/aq-zero", exact: true },
        { id: "weeks", label: "Price weeks", mark: "1", href: "/admin/aq-zero/weeks" },
        { id: "prices", label: "Supplier prices", mark: "2", href: "/admin/aq-zero/supplier-prices", badge: badge(counts.needs), tone: "warn" as const },
        { id: "review", label: "Review and publish", mark: "3", href: "/admin/aq-zero/publish" },
        { id: "published", label: "Published prices", mark: "4", href: "/admin/aq-zero/prices", badge: badge(counts.live, "live"), tone: "ok" as const },
      ],
    },
    {
      title: "Books",
      items: [
        { id: "quotes", label: "Supplier quotes", mark: "Q", href: "/admin/aq-zero/quotes" },
        { id: "offers", label: "Firm offer requests", mark: "F", href: "/admin/aq-zero/requests" },
      ],
    },
    {
      title: "Set-up",
      items: [
        { id: "catalogue", label: "Product catalogue", mark: "P", href: "/admin/aq-zero/products", badge: badge(counts.catalogue), tone: "warn" as const },
        { id: "settings", label: "Settings", mark: "S", href: "/admin/aq-zero/settings", badge: badge(counts.settings), tone: "warn" as const },
      ],
    },
  ];
  const tone = { warn: "bg-orange text-white", info: "bg-brand text-white", ok: "bg-green text-white" };
  return (
    <nav aria-label="Admin" className="flex h-full flex-col bg-sidebar px-4 py-5 text-white">
      <div className="px-2 pb-4">
        <Link href="/admin" onClick={onNavigate}><AquifertLogo tone="light" size="sm" /></Link>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">Admin</p>
      </div>
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {GROUPS.map((group) => (
          <Link key={group.label} href={group.href} onClick={onNavigate} className="flex min-h-10 items-center justify-between rounded-lg px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/55 hover:bg-white/5 hover:text-white/80">
            {group.label}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ))}
        <div className="my-2 rounded-2xl bg-white/5 p-2">
          <p className="flex items-center gap-2 px-2 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em]">
            <span className="flex size-6 items-center justify-center rounded-md bg-brand text-xs" aria-hidden="true">Z</span>AQ Zero
          </p>
          {sections.map((section) => (
            <div key={section.title} className="mt-2">
              <p className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">{section.title}</p>
              <ul className="mt-1 flex flex-col gap-0.5">
                {section.items.map((item) => {
                  const active = "exact" in item && item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
                  return (
                    <li key={item.id}>
                      <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("flex min-h-touch items-center gap-2.5 rounded-btn px-2 text-sm transition-colors", active ? "bg-white font-bold text-navy shadow-sidebar" : "font-medium text-[#D7DEE8] hover:bg-white/10")}>
                        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold", active ? "bg-navy text-white" : "bg-white/10 text-[#C3CCD9]")} aria-hidden="true">{item.mark}</span>
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge ? <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", tone[item.tone ?? "info"])}>{item.badge}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {BOTTOM.map((group) => (
          <Link key={group.label} href={group.href} onClick={onNavigate} className="flex min-h-10 items-center justify-between rounded-lg px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/55 hover:bg-white/5 hover:text-white/80">
            {group.label}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <Link href="/hub" onClick={onNavigate} className="mt-3 flex min-h-touch items-center justify-between rounded-btn bg-white/10 px-3 text-sm font-bold hover:bg-white/15">Open the hub <span aria-hidden="true">↗</span></Link>
      <div className="mt-3 flex items-center gap-2.5 border-t border-white/10 pt-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-white/15 text-xs font-bold" aria-hidden="true">{user.initial}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{user.name}</span>
          <span className="block truncate text-xs text-white/55">{user.email}</span>
        </span>
        <form action="/api/logout" method="post">
          <button type="submit" className="flex size-9 items-center justify-center rounded-lg hover:bg-white/10" aria-label="Sign out"><LogOut className="size-4" /></button>
        </form>
      </div>
    </nav>
  );
}
