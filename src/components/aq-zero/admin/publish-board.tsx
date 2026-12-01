"use client";

import { useRef, useState } from "react";
import { publishAction } from "@/app/admin/aq-zero/actions";
import { PublishBar } from "@/components/aq-zero-design/features/admin/review/PublishBar";
import { COST_KINDS } from "@/lib/aq-zero/rules";

export type PublishLineView = {
  key: string;
  productLabel: string;
  detail: string;
  move: string;
  flagged: boolean;
  currency: string;
  quoteId: string;
  product: string;
  minOrder: string;
  validUntil: string;
};

export function PublishBoard({ weekId, weekLabel, liveWindow, lines }: { weekId: string; weekLabel: string; liveWindow: string; lines: PublishLineView[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [amounts, setAmounts] = useState(() => lines.map((line) => COST_KINDS.map((kind) => (kind.kind === "PRODUCT" ? line.product : "0.00"))));
  const [included, setIncluded] = useState(() => lines.map(() => true));
  const total = (index: number) => amounts[index].reduce((sum, value) => sum + (Number(value) || 0), 0);
  const issues = lines.filter((line, index) => included[index] && line.flagged).length;
  return (
    <form
      ref={form}
      action={publishAction}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        const count = included.filter(Boolean).length;
        const ok = window.confirm(`Publish ${count} ${count === 1 ? "price" : "prices"}? Subscribers will see each cost-line total. No margin is added.`);
        if (!ok) event.preventDefault();
      }}
    >
      <input type="hidden" name="weekId" value={weekId} />
      <PublishBar
        included={included.filter(Boolean).length}
        total={lines.length}
        issues={issues}
        dirty
        weekLabel={weekLabel}
        liveWindow={liveWindow}
        onPublish={() => form.current?.requestSubmit()}
      />
      {lines.map((line, index) => (
        <article key={line.key} className="rounded-card border border-line bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{line.productLabel}</h2>
              <p className="text-sm text-ink-muted">{line.detail}</p>
              <p className="mt-1 text-sm text-ink-2">{line.move}</p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
              <input type="checkbox" name={`include_${index}`} checked={included[index]} onChange={(event) => setIncluded((current) => current.map((value, item) => item === index ? event.target.checked : value))} /> Include
            </label>
          </div>
          <input type="hidden" name={`quote_${index}`} value={line.quoteId} />
          <input type="hidden" name={`currency_${index}`} value={line.currency} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COST_KINDS.map((kind, cost) => (
              <label key={kind.kind} className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted">{kind.label}
                <input
                  className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3 font-mono text-sm normal-case tracking-normal text-ink"
                  name={`${kind.kind}_${index}`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={amounts[index][cost]}
                  aria-label={`${kind.label} for ${line.productLabel}`}
                  onChange={(event) => setAmounts((current) => current.map((row, item) => item === index ? row.map((value, cell) => cell === cost ? event.target.value : value) : row))}
                />
              </label>
            ))}
            <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted">Other label<input className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3 text-sm normal-case tracking-normal" name={`otherLabel_${index}`} /></label>
            <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted">Minimum order, MT<input className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3 text-sm normal-case tracking-normal" name={`min_${index}`} type="number" min="0" step="1" defaultValue={line.minOrder} /></label>
            <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted">Valid until<input className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3 text-sm normal-case tracking-normal" name={`valid_${index}`} type="datetime-local" defaultValue={line.validUntil} /></label>
          </div>
          <p className="mt-4 text-base font-bold">Total {total(index).toFixed(2)} {line.currency} per MT</p>
        </article>
      ))}
      <section className="rounded-card border border-line bg-white p-5">
        <label className="text-sm font-bold">Market note<textarea className="mt-1 min-h-24 w-full rounded-btn border border-line-strong px-3 py-2 text-sm" name="marketNote" rows={3} /></label>
        {lines.some((line) => line.flagged) ? (
          <label className="mt-3 flex min-h-11 items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" name="flagsConfirmed" />
            I have checked the flagged prices.
          </label>
        ) : null}
      </section>
    </form>
  );
}
