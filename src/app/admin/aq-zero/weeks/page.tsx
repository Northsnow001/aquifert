import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { WeeksBoard, type WeekCardModel } from "@/components/aq-zero/admin/weeks-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import { Button } from "@/components/aq-zero-design/ui/button";
import type { Tone } from "@/components/aq-zero-design/types";
import { openWeekAction } from "@/app/admin/aq-zero/actions";
import { weekStatusLabel } from "@/lib/aq-zero/labels";
import { currentWeek, listPriceWeeks, listWeeklyQuotes, loadSettings, weekLabel, weekWhen } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

function toneOf(status: string): Tone {
  if (status === "published") return "green";
  if (status === "reviewing" || status === "scheduled") return "orange";
  if (status === "collecting" || status === "draft") return "blue";
  return "neutral";
}

export default async function PriceWeeksPage() {
  const [weeks, quotes, settings, open] = await Promise.all([listPriceWeeks(), listWeeklyQuotes(), loadSettings(), currentWeek()]);
  const cards: WeekCardModel[] = weeks.map((week) => {
    const id = String(week.id);
    const when = weekWhen(week);
    const mine = quotes.filter((quote) => quote.weekId === id);
    const accepted = mine.filter((quote) => quote.status === "firm").length;
    const needsCheck = mine.filter((quote) => quote.status === "received").length;
    const status = String(week.status);
    return {
      id,
      num: Number(week.iso_week) || 0,
      title: weekLabel(week),
      range: when.valid ? `Prices valid until ${when.valid}` : "Validity not set",
      status: weekStatusLabel(status),
      tone: toneOf(status),
      deadline: when.deadline || "Not set",
      replies: `${mine.length} ${mine.length === 1 ? "reply" : "replies"}`,
      canSend: status === "draft" || status === "collecting",
      accepted,
      needsCheck,
      published: status === "published" ? accepted : 0,
      hasLinks: mine.length > 0,
      current: open ? String(open.id) === id : false,
      milestones: [
        { label: "Request", value: when.request || "Not set", note: "UK time", done: status !== "draft" },
        { label: "Deadline", value: when.deadline || "Not set", note: "UK time", done: ["reviewing", "scheduled", "published", "expired"].includes(status) },
        { label: "Publish", value: when.publish || "Not set", note: "UK time", done: status === "published" },
        { label: "Valid until", value: when.valid || "Not set", note: "UK time", done: status === "published" },
      ],
    };
  });
  return (
    <>
      <AdminPageIntro
        title="Price weeks"
        description="A week collects supplier replies, then you publish one at-cost price per product line. Nothing goes to suppliers until you press Send."
        actions={<form action={openWeekAction}><Button type="submit">Open next week</Button></form>}
      />
      <WeekCycle focus="open" />
      <WeeksBoard weeks={cards} message={settings.settings.wechatRequest} />
    </>
  );
}
