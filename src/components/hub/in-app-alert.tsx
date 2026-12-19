"use client";

import { useState } from "react";
import Link from "next/link";
import type { InAppAlert } from "@/lib/in-app-alerts/store";

export function InAppAlertPopup({ alerts }: { alerts: InAppAlert[] }) {
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const alert = alerts[index];
  if (hidden || !alert) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/30 p-4 pb-24 sm:items-center sm:pb-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-[0_24px_60px_-28px_rgb(16_38_59/0.55)]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">Aquifert</p>
        <h2 className="mt-2 text-[20px] font-semibold tracking-[-0.03em] text-ink">{alert.title}</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-mid">{alert.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {alert.href && alert.buttonLabel ? (
            <Link href={alert.href} className="inline-flex h-10 items-center rounded-full bg-navy-700 px-4 text-[13.5px] font-semibold text-white no-underline">
              {alert.buttonLabel}
            </Link>
          ) : null}
          <button
            type="button"
            className="inline-flex h-10 items-center rounded-full border border-border px-4 text-[13.5px] font-semibold text-ink"
            onClick={() => {
              if (index + 1 < alerts.length) setIndex(index + 1);
              else setHidden(true);
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
