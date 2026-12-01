"use client";

import { Eye, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/aq-zero-design/ui/button";

const CRUMBS: { prefix: string; label: string }[] = [
  { prefix: "/admin/aq-zero/weeks", label: "Price weeks" },
  { prefix: "/admin/aq-zero/supplier-prices", label: "Supplier prices" },
  { prefix: "/admin/aq-zero/quotes", label: "Supplier quotes" },
  { prefix: "/admin/aq-zero/publish", label: "Review and publish" },
  { prefix: "/admin/aq-zero/prices", label: "Published prices" },
  { prefix: "/admin/aq-zero/products", label: "Product catalogue" },
  { prefix: "/admin/aq-zero/requests", label: "Firm offer requests" },
  { prefix: "/admin/aq-zero/settings", label: "Settings" },
];

/** Admin top bar: breadcrumb, search, subscriber view and hub. */
export function AdminTopbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const path = usePathname();
  const crumb = CRUMBS.find((item) => path.startsWith(item.prefix))?.label ?? "Overview";
  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur md:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label="Open navigation"><Menu className="size-5" /></Button>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1 truncate text-sm text-ink-muted">
        <Link href="/admin/aq-zero" className="font-semibold text-ink-2 hover:underline">AQ Zero</Link>
        <span aria-hidden="true"> / </span>
        <span className="font-bold text-ink" aria-current="page">{crumb}</span>
      </nav>
      <form action="/admin/aq-zero/supplier-prices" className="relative hidden md:block">
        <span className="sr-only">Jump to</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
        <input name="q" type="search" placeholder="Jump to a supplier or product" className="h-10 w-64 rounded-[10px] border border-line bg-surface-subtle pl-9 pr-3 text-sm" />
      </form>
      <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex"><Link href="/hub/aq-zero"><Eye />Subscriber view</Link></Button>
      <Button asChild variant="ghost" size="sm"><Link href="/hub">Hub ↗</Link></Button>
    </header>
  );
}
