"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "@/analytics-workspace/App";
import "@/analytics-workspace/index.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
});

export function AnalyticsHost() {
  return (
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}
