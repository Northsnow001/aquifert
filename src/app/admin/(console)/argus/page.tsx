"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ArgusAdminPage from "@/analytics-workspace/pages/ArgusAdminPage";
import "@/analytics-workspace/index.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
});

export default function ArgusIntakePage() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="aq-workspace rounded-lg bg-[var(--bg)] p-4 text-[var(--text)] sm:p-5">
        <ArgusAdminPage />
      </div>
    </QueryClientProvider>
  );
}
