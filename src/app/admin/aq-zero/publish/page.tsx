import { PageHeader, Card, input, label, textarea, btnPrimary } from "@/components/admin/ui";
import { fromMinor, formatTonnePrice, priceMove } from "@/lib/aq-zero/money";
import { COST_KINDS } from "@/lib/aq-zero/rules";
import { currentWeek, publishDraft, weekLabel } from "@/lib/aq-zero/store";
import { openWeekAction, publishAction } from "@/app/admin/aq-zero/actions";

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
  const flagged = lines.some((line) => line.flagged);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Review and publish" description={`${weekLabel(week)}. The published price is the total of the cost lines. No margin is added.`} />
      {lines.length === 0 ? (
        <Card className="p-5 text-[13.5px] text-mid">No accepted weekly price is ready. Accept a supplier quote, or add a manual price, then come back.</Card>
      ) : (
        <form action={publishAction} className="flex flex-col gap-4">
          <input type="hidden" name="weekId" value={String(week.id)} />
          {lines.map((line, index) => {
            const move = priceMove(line.productMinor, line.lastMinor);
            return (
              <Card key={line.key} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink">{line.productLabel}</h2>
                    <p className="text-[13px] text-mid">{line.basis || "Basis not set"} {line.location} · {line.supplierName}</p>
                    <p className="mt-1 text-[13px] text-mid">Change versus last week: {move.words}{move.direction === "flat" ? "" : ` ${formatTonnePrice(Math.abs(move.amountMinor), line.currency)} (${move.percent.toFixed(1)}%)`}{line.flagged ? ". Big move, please check." : ""}</p>
                  </div>
                  <label className="flex items-center gap-2 text-[13px] font-medium text-ink">
                    <input type="checkbox" name={`include_${index}`} defaultChecked /> Include
                  </label>
                </div>
                <input type="hidden" name={`quote_${index}`} value={line.quoteId} />
                <input type="hidden" name={`currency_${index}`} value={line.currency} />
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {COST_KINDS.map((kind) => (
                    <label key={kind.kind} className={label}>{kind.label}
                      <input
                        className={`${input} mt-1`}
                        name={`${kind.kind}_${index}`}
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={kind.kind === "PRODUCT" ? fromMinor(line.productMinor, line.currency).toFixed(2) : "0.00"}
                        aria-label={`${kind.label} for ${line.productLabel}`}
                      />
                    </label>
                  ))}
                  <label className={label}>Other label<input className={`${input} mt-1`} name={`otherLabel_${index}`} /></label>
                  <label className={label}>Minimum order, tonnes<input className={`${input} mt-1`} name={`min_${index}`} type="number" min="0" step="1" defaultValue={line.minOrder ?? ""} /></label>
                  <label className={label}>Valid until<input className={`${input} mt-1`} name={`valid_${index}`} type="datetime-local" defaultValue={line.validUntil ? line.validUntil.slice(0, 16) : ""} /></label>
                </div>
              </Card>
            );
          })}
          <Card className="p-5">
            <label className={label}>Market note<textarea className={`${textarea} mt-1`} name="marketNote" rows={3} /></label>
            {flagged ? (
              <label className="mt-3 flex items-start gap-2 text-[13.5px] text-ink">
                <input className="mt-1" type="checkbox" name="flagsConfirmed" />
                I have checked the flagged prices.
              </label>
            ) : null}
            <button className={`${btnPrimary} mt-4`} type="submit">Publish prices</button>
          </Card>
        </form>
      )}
    </div>
  );
}
