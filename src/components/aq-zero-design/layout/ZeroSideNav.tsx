"use client";

import { CalendarDays, FileCheck2, LayoutGrid, ShoppingCart, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/aq-zero-design/lib/utils";

const ITEMS = [
  { id: "this-week", label: "This week", href: "/hub/aq-zero", icon: CalendarDays },
  { id: "catalogue", label: "Catalogue", href: "/hub/aq-zero/catalogue", icon: LayoutGrid },
  { id: "firm-offers", label: "Firm offers", href: "/hub/aq-zero/requests", icon: FileCheck2 },
  { id: "preferences", label: "Preferences", href: "/hub/aq-zero/preferences", icon: SlidersHorizontal },
  { id: "buy", label: "Buy fertiliser", href: "/hub/aq-zero/catalogue", icon: ShoppingCart },
] as const;

/** AQ Zero side menu. On phones it becomes a horizontal scroller. */
export function ZeroSideNav({ offerCount, nextRelease }: { offerCount: number; nextRelease: string }) {
  const path = usePathname();
  return (
    <nav aria-label="AQ Zero" className="flex flex-col gap-4 lg:sticky lg:top-6">
      <div className="hidden items-center gap-3 px-2 lg:flex">
        <span className="flex size-10 items-center justify-center rounded-xl bg-navy font-extrabold text-white" aria-hidden="true">Z</span>
        <span>
          <span className="block text-sm font-extrabold tracking-[0.08em]">AQ ZERO</span>
          <span className="block text-xs text-ink-muted">At-cost prices · no margin</span>
        </span>
      </div>
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {ITEMS.map((item) => {
          const active = item.id === "this-week" ? path === item.href : item.id !== "buy" && (path === item.href || path.startsWith(`${item.href}/`));
          const Icon = item.icon;
          return (
            <li key={item.id} className="shrink-0">
              <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-touch items-center gap-3 rounded-btn border px-2.5 text-sm transition-colors", active ? "border-line bg-white font-bold shadow-card" : "border-transparent font-medium hover:bg-white/60")}>
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-navy text-white" : "bg-slate-chip text-slate-deep")}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="flex-1 whitespace-nowrap">{item.label}</span>
                {item.id === "firm-offers" && offerCount > 0 ? <span className="rounded-full bg-orange px-2 text-xs font-bold text-white">{offerCount}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden rounded-card border border-line bg-white p-4 lg:block">
        <p className="text-eyebrow uppercase text-ink-muted">Next price release</p>
        <p className="mt-1 text-lg font-extrabold">{nextRelease || "To confirm"}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">Suppliers reply to this week’s WeChat request. The desk publishes at cost.</p>
        <Link href="/hub/aq-zero?welcome=1" className="mt-3 inline-block text-[13px] font-bold text-blue hover:underline">Replay the welcome tour →</Link>
      </div>
    </nav>
  );
}
