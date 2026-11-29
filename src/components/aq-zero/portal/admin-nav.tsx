"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin/aq-zero", label: "Overview", countKey: "" },
  { href: "/admin/aq-zero/weeks", label: "Price weeks", countKey: "" },
  { href: "/admin/aq-zero/supplier-prices", label: "Supplier prices", countKey: "needs" },
  { href: "/admin/aq-zero/quotes", label: "Supplier quotes", countKey: "needs" },
  { href: "/admin/aq-zero/publish", label: "Review and publish", countKey: "" },
  { href: "/admin/aq-zero/prices", label: "Published prices", countKey: "live" },
  { href: "/admin/aq-zero/products", label: "Product catalogue", countKey: "catalogue" },
  { href: "/admin/aq-zero/requests", label: "Firm offer requests", countKey: "" },
  { href: "/admin/aq-zero/settings", label: "Settings", countKey: "settings" },
];

export function AdminAqZeroNav({ counts }: { counts: { needs: number; live: number; catalogue: number; settings: number } }) {
  const path = usePathname();
  return (
    <aside className="aqz-side" style={{ minHeight: "100vh" }}>
      <div style={{ padding: "0 10px 14px" }}>
        <strong style={{ letterSpacing: "0.08em" }}>AQ ZERO</strong>
        <div style={{ color: "var(--aqz-muted)", fontSize: 12 }}>Desk</div>
      </div>
      <nav aria-label="AQ Zero admin" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {ITEMS.map((item) => {
          const current = item.href === "/admin/aq-zero" ? path === item.href : path.startsWith(item.href);
          const count = item.countKey ? counts[item.countKey as keyof typeof counts] : 0;
          return (
            <Link key={item.href} className="aqz-nav" href={item.href} aria-current={current ? "page" : undefined}>
              <span style={{ flex: 1 }}>{item.label}</span>
              {count > 0 ? <span style={{ background: "#E8873A", color: "#fff", borderRadius: 999, fontSize: 12, fontWeight: 700, padding: "2px 8px" }}>{count}</span> : null}
            </Link>
          );
        })}
      </nav>
      <Link href="/admin" style={{ display: "inline-flex", minHeight: 44, alignItems: "center", marginTop: 18, fontWeight: 700 }}>Back to admin</Link>
    </aside>
  );
}
