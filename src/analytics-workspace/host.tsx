"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "@/analytics-workspace/App";
import { CmsHeadingMapProvider } from "@/analytics-workspace/cms-headings";
import type { CmsHeading } from "@/components/cms-preview";
import "@/analytics-workspace/index.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
});

export function AnalyticsHost({ headings = {} }: { headings?: Record<string, CmsHeading> }) {
  return (
    <QueryClientProvider client={queryClient}>
      <CmsHeadingMapProvider value={headings}>
        <App />
      </CmsHeadingMapProvider>
    </QueryClientProvider>
  );
}
