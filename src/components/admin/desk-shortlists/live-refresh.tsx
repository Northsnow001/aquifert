"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/client";

/** Reloads the desk as supplier quotes land, without clearing unsaved firm-offer edits. */
export function DeskLiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refresh, 4000);
    window.addEventListener("focus", refresh);
    const client = createBrowserSupabase();
    const channel = client
      ?.channel("desk-quotes")
      .on("postgres_changes", { event: "*", schema: "public", table: "trade_quotes" }, refresh)
      .subscribe();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [router]);
  return null;
}
