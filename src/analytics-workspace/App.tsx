"use client";

import { useEffect } from "react";
import { useLocation, useNavigate } from "@/analytics-workspace/router";
import { AppShell } from "@/analytics-workspace/components/AppShell";
import { analyticsRouteKey, CmsActiveHeadingProvider } from "@/analytics-workspace/cms-headings";
import OverviewPage from "@/analytics-workspace/pages/OverviewPage";
import RankingsPage from "@/analytics-workspace/pages/RankingsPage";
import SeasonalPage from "@/analytics-workspace/pages/SeasonalPage";
import CountryReportPage from "@/analytics-workspace/pages/CountryReportPage";
import FreightPage from "@/analytics-workspace/pages/FreightPage";
import MarketTrackerPage from "@/analytics-workspace/pages/MarketTrackerPage";
import PricesPage from "@/analytics-workspace/pages/PricesPage";

function Screen() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (pathname === "/country") navigate("/country/TUR");
    if (pathname === "/tracker") navigate("/tracker/TUR");
  }, [pathname, navigate]);

  const page =
    pathname === "/" || pathname === "" ? <OverviewPage /> :
    pathname === "/exporters" ? <RankingsPage flow="exp" /> :
    pathname === "/importers" ? <RankingsPage flow="imp" /> :
    pathname === "/seasonal" ? <SeasonalPage /> :
    pathname.startsWith("/country/") ? <CountryReportPage /> :
    pathname === "/freight" ? <FreightPage /> :
    pathname.startsWith("/tracker/") ? <MarketTrackerPage /> :
    pathname === "/prices" ? <PricesPage /> :
    pathname === "/country" || pathname === "/tracker" ? null : (
      <div className="empty-state">
        <h1 className="font-semibold">Page not found</h1>
        <p className="mt-1">Choose a page from the analytics navigation.</p>
        <button type="button" className="button-primary mt-4" onClick={() => navigate("/")}>
          Back to Overview
        </button>
      </div>
    );
  return <CmsActiveHeadingProvider route={analyticsRouteKey(pathname)}>{page}</CmsActiveHeadingProvider>;
}

export default function App() {
  return (
    <AppShell>
      <Screen />
    </AppShell>
  );
}
