import { AdminCycle } from "@/components/aq-zero-design/features/admin/AdminCycle";
import type { BadgeTone } from "@/components/aq-zero-design/ui/badge";
import type { CycleFocus, CycleStep } from "@/components/aq-zero-design/types";
import { weekStatusLabel } from "@/lib/aq-zero/labels";
import { currentWeek, listLivePrices, listWeeklyQuotes, weekLabel, weekWhen } from "@/lib/aq-zero/store";

/** The weekly cycle, from the open price week and the quotes already stored. */
export async function WeekCycle({ focus }: { focus: CycleFocus }) {
  const week = await currentWeek().catch(() => null);
  const [quotes, prices] = await Promise.all([
    listWeeklyQuotes(week ? String(week.id) : undefined).catch(() => []),
    listLivePrices().catch(() => []),
  ]);
  const when = week ? weekWhen(week) : null;
  const status = week ? String(week.status) : "";
  const needs = quotes.filter((quote) => quote.status === "received").length;
  const closed = ["reviewing", "scheduled", "published", "expired"].includes(status);
  const live = prices.length > 0 || status === "published";
  const steps: CycleStep[] = [
    { id: "open", label: "Week opened", sub: week ? weekLabel(week) : "Not opened", state: week ? "done" : "todo", to: "/admin/aq-zero/weeks" },
    { id: "request", label: "WeChat request", sub: when?.request && status !== "draft" ? when.request : "Not sent", state: week && status !== "draft" ? "done" : "todo", to: "/admin/aq-zero/weeks" },
    { id: "close", label: "Replies close", sub: when ? `${when.deadline} · ${quotes.length} replies` : "No deadline", state: closed ? "done" : "todo", to: "/admin/aq-zero/quotes" },
    { id: "check", label: "Check prices", sub: needs ? `${needs} still need a check` : "Nothing waiting", state: needs ? "warn" : quotes.length ? "done" : "todo", to: "/admin/aq-zero/supplier-prices" },
    { id: "publish", label: "Review and publish", sub: prices.length ? `${prices.length} live` : "Nothing published", state: live ? "done" : "todo", to: "/admin/aq-zero/publish" },
    { id: "live", label: "Live to subscribers", sub: when?.valid ? `Until ${when.valid}` : "Not live", state: live ? "done" : "todo", to: "/admin/aq-zero/prices" },
  ];
  const statusTone: BadgeTone = status === "published" ? "green" : needs > 0 ? "orange" : week ? "blue" : "neutral";
  return (
    <AdminCycle
      focus={focus}
      weekLabel={week ? weekLabel(week) : "No week open"}
      status={week ? weekStatusLabel(status) : "Not opened"}
      statusTone={statusTone}
      steps={steps}
      next={{
        title: week ? weekLabel(week) : "Open a price week",
        body: when ? `Request ${when.request}. Deadline ${when.deadline}. Publish ${when.publish}. Valid until ${when.valid}.` : "No price week is open yet.",
      }}
    />
  );
}
