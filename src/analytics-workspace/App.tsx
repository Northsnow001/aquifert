"use client";

import { useEffect } from "react";
import { useLocation, useNavigate } from "@/analytics-workspace/router";
import { AppShell } from "@/analytics-workspace/components/AppShell";
import OverviewPage from "@/analytics-workspace/pages/OverviewPage";
import RankingsPage from "@/analytics-workspace/pages/RankingsPage";
import SeasonalPage from "@/analytics-workspace/pages/SeasonalPage";
import CountryReportPage from "@/analytics-workspace/pages/CountryReportPage";
import FreightPage from "@/analytics-workspace/pages/FreightPage";
import MarketTrackerPage from "@/analytics-workspace/pages/MarketTrackerPage";
import PricesPage from "@/analytics-workspace/pages/PricesPage";
import ArgusAdminPage from "@/analytics-workspace/pages/ArgusAdminPage";

function Screen() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (pathname === "/country") navigate("/country/TUR");
    if (pathname === "/tracker") navigate("/tracker/TUR");
  }, [pathname, navigate]);

  if (pathname === "/" || pathname === "") return <OverviewPage />;
  if (pathname === "/exporters") return <RankingsPage flow="exp" />;
  if (pathname === "/importers") return <RankingsPage flow="imp" />;
  if (pathname === "/seasonal") return <SeasonalPage />;
  if (pathname.startsWith("/country/")) return <CountryReportPage />;
  if (pathname === "/freight") return <FreightPage />;
  if (pathname.startsWith("/tracker/")) return <MarketTrackerPage />;
  if (pathname === "/prices") return <PricesPage />;
  if (pathname === "/admin/argus") return <ArgusAdminPage />;
  if (pathname === "/country" || pathname === "/tracker") return null;
  return (
    <div className="empty-state">
      <h1 className="font-semibold">Page not found</h1>
      <p className="mt-1">Choose a page from the analytics navigation.</p>
      <button type="button" className="button-primary mt-4" onClick={() => navigate("/")}>
        Back to Overview
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AppShell>
      <Screen />
    </AppShell>
  );
}
