import { PublishBoard } from "@/components/aq-zero/admin/publish-board";
import { PageHeader, Card, btnPrimary } from "@/components/admin/ui";
import { fromMinor, formatTonnePrice, priceMove } from "@/lib/aq-zero/money";
import { currentWeek, publishDraft, weekLabel } from "@/lib/aq-zero/store";
import { openWeekAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function PublishPage() {
  const week = await currentWeek();
  if (!week) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Review and publish" description="Open a price week, then choose the at-cost price for each line." />
        <form action={openWeekAction}><button className={btnPrimary} type="submit">Open price week</button></form>
      </div>
    );
  }
  const lines = await publishDraft(String(week.id));
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Review and publish" description={`${weekLabel(week)}. The published price is the total of the cost lines. No margin is added.`} />
      {lines.length === 0 ? (
        <Card className="p-5 text-[13.5px] text-mid">No accepted weekly price is ready. Accept a supplier quote, or add a manual price, then come back.</Card>
      ) : (
        <PublishBoard
          weekId={String(week.id)}
          lines={lines.map((line) => {
            const move = priceMove(line.productMinor, line.lastMinor);
            return {
              key: line.key,
              productLabel: line.productLabel,
              detail: `${line.basis || "Basis not set"} ${line.location} · ${line.supplierName}`,
              move: `Change versus last week: ${move.words}${move.direction === "flat" ? "" : ` ${formatTonnePrice(Math.abs(move.amountMinor), line.currency)} (${move.percent.toFixed(1)}%)`}${line.flagged ? ". Big move, please check." : ""}`,
              flagged: line.flagged,
              currency: line.currency,
              quoteId: line.quoteId,
              product: fromMinor(line.productMinor, line.currency).toFixed(2),
              minOrder: line.minOrder == null ? "" : String(line.minOrder),
              validUntil: line.validUntil ? line.validUntil.slice(0, 16) : "",
            };
          })}
        />
      )}
    </div>
  );
}
