"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SIDE = [
  { id: "this-week", href: "/hub/aq-zero", label: "This week" },
  { id: "catalogue", href: "/hub/aq-zero/catalogue", label: "Catalogue" },
  { id: "firm-offers", href: "/hub/aq-zero/requests", label: "Firm offers" },
  { id: "preferences", href: "/hub/aq-zero/preferences", label: "Preferences" },
  { id: "buy", href: "/hub/aq-zero/catalogue", label: "Buy fertiliser" },
];

export function AqZeroSideNav({ offerCount, nextRelease }: { offerCount: number; nextRelease: string }) {
  const path = usePathname();
  const active = path.startsWith("/hub/aq-zero/catalogue") ? "catalogue" : path.startsWith("/hub/aq-zero/requests") ? "firm-offers" : path.startsWith("/hub/aq-zero/preferences") || path.startsWith("/hub/aq-zero/onboarding") ? "preferences" : "this-week";
  return (
    <aside className="aqz-side">
      <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "0 10px 14px" }}>
        <span style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#0C1A2E,#22508A)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>Z</span>
        <span><strong style={{ letterSpacing: "0.08em" }}>AQ ZERO</strong><br /><span style={{ color: "var(--aqz-muted)", fontSize: 12 }}>At-cost prices · no margin</span></span>
      </div>
      <nav aria-label="AQ Zero" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {SIDE.map((item) => (
          <Link key={item.id} className="aqz-nav" href={item.id === "buy" ? "/hub/aq-zero/catalogue" : item.href} aria-current={item.id === active ? "page" : undefined}>
            <span style={{ flex: 1 }}>{item.label}</span>
            {item.id === "firm-offers" && offerCount > 0 ? <span style={{ background: "#E8873A", color: "#fff", borderRadius: 999, fontSize: 12, fontWeight: 700, padding: "2px 8px" }}>{offerCount}</span> : null}
          </Link>
        ))}
      </nav>
      <div style={{ marginTop: 22, borderRadius: 14, padding: 18, background: "linear-gradient(160deg,#0C1A2E,#1A3557)", color: "#fff" }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", color: "#7FC9A0" }}>NEXT PRICE RELEASE</div>
        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6 }}>{nextRelease || "Date to confirm"}</div>
        <p style={{ fontSize: 13, color: "#c3ccd9", marginTop: 8 }}>Suppliers reply to this week’s WeChat request. The desk publishes at cost.</p>
        <Link href="/hub/aq-zero?welcome=1" style={{ color: "#fff", fontWeight: 700, textDecoration: "none", display: "inline-block", marginTop: 10 }}>Replay the welcome tour →</Link>
      </div>
    </aside>
  );
}
