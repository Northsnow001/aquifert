"use client";

import { Info } from "lucide-react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { SendRequestDialog } from "@/components/aq-zero-design/features/admin/weeks/SendRequestDialog";
import { WeekCard } from "@/components/aq-zero-design/features/admin/weeks/WeekCard";
import type { PriceWeek } from "@/components/aq-zero-design/types";
import { sendRequestAction } from "@/app/admin/aq-zero/actions";

export type WeekCardModel = PriceWeek & { id: string; current: boolean };

export function WeeksBoard({ weeks, message }: { weeks: WeekCardModel[]; message: string }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => Object.fromEntries(weeks.slice(0, 1).map((week) => [week.id, true])));
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const chosen = weeks.find((week) => week.id === confirm) ?? null;
  return (
    <>
      {weeks.length === 0 ? <p className="rounded-card border border-line bg-white p-5 text-sm text-ink-muted">No price week yet. Open one when you are ready to ask suppliers.</p> : null}
      {weeks.map((week) => (
        <WeekCard
          key={week.id}
          week={week}
          current={week.current}
          expanded={!!expanded[week.id]}
          onToggle={() => setExpanded((current) => ({ ...current, [week.id]: !current[week.id] }))}
          onSend={() => setConfirm(week.id)}
        />
      ))}
      <p className="flex gap-2 rounded-tile bg-blue-tint p-4 text-[13px] leading-relaxed text-ink-2">
        <Info className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
        <span>Each supplier with a WeChat contact receives only the products listed on their supplier record. Replies are saved in <Link href="/admin/aq-zero/quotes" className="font-bold text-blue hover:underline">Supplier quotes</Link> with kind Weekly. Times come from <Link href="/admin/aq-zero/settings" className="font-bold text-blue hover:underline">Settings</Link>. {pending ? "Sending…" : null}</span>
      </p>
      <SendRequestDialog
        week={chosen ? chosen.num : null}
        message={message}
        deadline={chosen?.deadline || "the deadline in Settings"}
        onCancel={() => setConfirm(null)}
        onSend={() => {
          if (!chosen) return;
          const data = new FormData();
          data.set("weekId", chosen.id);
          start(async () => {
            try {
              await sendRequestAction(data);
              setConfirm(null);
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "The request could not be sent.");
            }
          });
        }}
      />
    </>
  );
}
