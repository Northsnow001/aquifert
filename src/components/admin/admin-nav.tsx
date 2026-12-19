"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  Anchor,
  BookOpen,
  Bot,
  CalendarClock,
  Calculator,
  ChartColumn,
  ChartLine,
  CircleHelp,
  FlaskConical,
  FolderTree,
  Gauge,
  Globe2,
  Import,
  Handshake,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Library,
  Newspaper,
  NotebookPen,
  Radio,
  Scale,
  Settings,
  ShieldBan,
  Ship,
  Table2,
  UserPlus,
  Users,
  Warehouse,
  Zap,
} from "lucide-react";
import { AquibotAvatar } from "@/components/app/aquibot-avatar";

export const ADMIN_ICONS = {
  zero: Zap,
  members: Users,
  banned: ShieldBan,
  settings: Settings,
  guide: CircleHelp,
  anchor: Anchor,
  calculator: Calculator,
  scale: Scale,
  aquibot: Bot,
  import: Import,
  dashboard: LayoutDashboard,
  telex: Radio,
  indicators: Gauge,
  hedge: Table2,
  freight: Ship,
  tools: BookOpen,
  library: Library,
  collections: FolderTree,
  inbox: Inbox,
  desk: Handshake,
  trade: Warehouse,
  access: KeyRound,
  analysis: NotebookPen,
  marketData: ChartLine,
  calls: CalendarClock,
  supplyDemand: ChartColumn,
  briefing: Newspaper,
  requests: UserPlus,
  nitrogen: FlaskConical,
  website: Globe2,
  aqAnalytics: Globe2,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ADMIN_ICONS; badge?: string | number };
export type NavGroup = { title: string; items: NavItem[] };

const GROUP_TONE: Record<string, string> = {
  Overview: "aq-chip-blue",
  Content: "aq-chip-blue",
  "AQ Modules": "aq-chip-blue",
  Calculators: "aq-chip-blue",
  Desk: "aq-chip-amber",
  "Trade book": "aq-chip-amber",
  "AQ Zero": "aq-chip-amber",
  "Aquifert Repository": "aq-chip-amber",
  Members: "aq-chip-rose",
};

export function isAdminActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/desk") {
    return pathname === "/admin/desk" || /^\/admin\/desk\/(?!negotiation(?:\/|$)|studio(?:\/|$))/.test(pathname);
  }
  if (href === "/admin/trade") return pathname === "/admin/trade";
  if (href === "/admin/aq-zero") return pathname === "/admin/aq-zero";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNavIcon({ item, tone = "", size = 26 }: { item: NavItem; tone?: string; size?: number }) {
  if (item.icon === "aquibot") return <AquibotAvatar size={size} />;
  const Icon = ADMIN_ICONS[item.icon];
  return (
    <span className={`aq-chip ${tone} inline-flex shrink-0 items-center justify-center rounded-[8px] text-white`} style={{ width: size, height: size }}>
      <Icon className="h-[13px] w-[13px]" strokeWidth={2.2} />
    </span>
  );
}

function activeGroup(pathname: string, groups: NavGroup[]) {
  return groups.find((group) => group.items.some((item) => isAdminActive(pathname, item.href)))?.title ?? null;
}

export function AdminNav({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const currentGroup = activeGroup(pathname, groups);
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentGroup ? [currentGroup] : []));

  useEffect(() => {
    if (!currentGroup) return;
    setOpen((current) => (current.has(currentGroup) ? current : new Set(current).add(currentGroup)));
  }, [currentGroup]);

  function toggle(title: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  return (
    <nav aria-label="Admin" className="flex flex-col gap-1 px-3 pb-4 pt-1">
      {groups.map((group) => {
        const expanded = open.has(group.title);
        return (
          <div key={group.title} className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => toggle(group.title)}
              aria-expanded={expanded}
              className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.14em] text-dim transition hover:bg-white/60 hover:text-ink"
            >
              {group.title}
              <ChevronDown className={`h-3.5 w-3.5 transition ${expanded ? "" : "-rotate-90"}`} />
            </button>
            {expanded
              ? group.items.map((item) => {
                  const active = isAdminActive(pathname, item.href);
                  const marked = item.badge !== undefined && item.badge !== 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`aq-nav-link flex items-center gap-2.5 rounded-xl px-2.5 py-[6px] text-[13.5px] no-underline transition-colors ${
                        active ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgb(16_38_59/0.08),0_4px_12px_-6px_rgb(16_38_59/0.12)]" : "font-medium text-mid hover:bg-white/70 hover:text-ink"
                      }`}
                    >
                      <AdminNavIcon item={item} tone={GROUP_TONE[group.title]} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {marked ? (
                        <span className={`shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums ${active ? "bg-blue-light text-blue" : "bg-black/[.05] text-mid"}`}>
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })
              : null}
          </div>
        );
      })}
    </nav>
  );
}
