"use client";

import { useEffect } from "react";

/** Tells the desk this member opened the note. One report per browser session; the server keeps one person. */
export function AnalysisReadBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `aq-view-read:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      /* private mode still reports */
    }
    fetch(`/hub/analysis/${encodeURIComponent(slug)}/read`, { method: "POST", keepalive: true })
      .then((response) => {
        if (!response.ok) return;
        try {
          sessionStorage.setItem(key, "1");
        } catch {
          /* the server already kept the person */
        }
      })
      .catch(() => undefined);
  }, [slug]);
  return null;
}
