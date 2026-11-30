import Link from "next/link";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AqZeroSideNav } from "@/components/aq-zero/portal/side-nav";
import "./aqz.css";

const sans = Inter({ subsets: ["latin"], variable: "--aqz-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--aqz-mono" });

const NAV = [
  { href: "/hub", label: "Dashboard" },
  { href: "/hub/tools", label: "Client suite" },
  { href: "/hub/tools/analytics", label: "AQ Analytics" },
  { href: "/hub/aq-zero", label: "AQ Zero", current: true },
  { href: "/hub/nitrogen-report", label: "Nitrogen report" },
  { href: "/hub/aq-zero/catalogue", label: "Order fertiliser" },
  { href: "/hub/community-call", label: "Market call" },
  { href: "/hub/trade", label: "Trades" },
  { href: "/hub/order-desk", label: "Trade desk" },
];

export function AqZeroShell({
  firstName,
  initial,
  dateLabel,
  nextRelease,
  offerCount,
  ticker,
  showTrades = false,
  children,
}: {
  firstName: string;
  initial: string;
  dateLabel: string;
  nextRelease: string;
  offerCount: number;
  ticker: { key: string; label: string }[];
  showTrades?: boolean;
  children: React.ReactNode;
}) {
  const nav = NAV.filter((item) => showTrades || item.href !== "/hub/trade");
  return (
    <div className={`aqz ${sans.variable} ${mono.variable}`}>
      <header className="aqz-top">
        <div className="aqz-wrap">
          <div className="aqz-bar">
            <Link className="aqz-logo" href="/hub" aria-label="Aquifert home">
              <svg width="24" height="32" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 1C12 1 2 14 2 21A10 10 0 0 0 22 21C22 14 12 1 12 1Z" fill="#2F86D6" /><path d="M5 22a7 7 0 0 0 7 7 7 7 0 0 0 5-2c-3 0-9-1-12-5Z" fill="#7FC9A0" opacity=".9" /></svg>
              aquifert
            </Link>
            <div className="aqz-tools">
              <form className="aqz-search" action="/hub/aq-zero/catalogue">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C3CCD9" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input type="search" name="q" placeholder="Search..." aria-label="Search" />
              </form>
              <Link className="aqz-ask" href="/hub/aquibot">Ask Aquibot</Link>
              <Link className="aqz-account" href="/hub/account" aria-label={`${firstName} account`}>{initial}</Link>
            </div>
          </div>
          <div className="aqz-title-row">
            <h1>AQ Zero</h1>
            <div className="aqz-title-meta">
              <span className="aqz-pill">BUYER PORTAL</span>
              <span className="aqz-date">{dateLabel}</span>
            </div>
          </div>
          <nav className="aqz-mainnav" aria-label="Main">
            {nav.map((item) => (
              <Link key={item.label} href={item.href} aria-current={item.current ? "page" : undefined}>{item.label.toUpperCase()}</Link>
            ))}
          </nav>
        </div>
        <div className="aqz-ticker">
          <div className="aqz-wrap" style={{ display: "flex", gap: 18, alignItems: "center", overflow: "auto" }}>
            <strong style={{ letterSpacing: "0.12em", color: "#9aa8bc", fontSize: 13 }}>MARKETS INDICATORS</strong>
            {ticker.length === 0 ? <span style={{ color: "#c3ccd9" }}>No market indicator is published this week.</span> : ticker.map((item) => <span key={item.key}>{item.label}</span>)}
          </div>
        </div>
      </header>
      <div className="aqz-wrap aqz-body">
        <AqZeroSideNav offerCount={offerCount} nextRelease={nextRelease} />
        <div className="aqz-content">{children}</div>
      </div>
    </div>
  );
}
