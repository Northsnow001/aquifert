import { Suspense } from "react";
import { AnalyticsHost } from "@/analytics-workspace/host";

export const dynamic = "force-dynamic";

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-dim">Loading AQ Analytics…</p>}>
      <AnalyticsHost />
    </Suspense>
  );
}
