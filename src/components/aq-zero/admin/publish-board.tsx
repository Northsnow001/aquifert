"use client";

import { useState } from "react";
import { publishAction } from "@/app/admin/aq-zero/actions";
import { Card, btnPrimary, input, label, textarea } from "@/components/admin/ui";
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

export function PublishBoard({ weekId, lines }: { weekId: string; lines: PublishLineView[] }) {
  const [amounts, setAmounts] = useState(() => lines.map((line) => COST_KINDS.map((kind) => (kind.kind === "PRODUCT" ? line.product : "0.00"))));
  const [included, setIncluded] = useState(() => lines.map(() => true));
  const total = (index: number) => amounts[index].reduce((sum, value) => sum + (Number(value) || 0), 0);
  return (
    <form
      action={publishAction}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        const count = included.filter(Boolean).length;
        const ok = window.confirm(`Publish ${count} ${count === 1 ? "price" : "prices"}? Subscribers will see each cost-line total. No margin is added.`);
        if (!ok) event.preventDefault();
      }}
    >
      <input type="hidden" name="weekId" value={weekId} />
      {lines.map((line, index) => (
        <Card key={line.key} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">{line.productLabel}</h2>
              <p className="text-[13px] text-mid">{line.detail}</p>
              <p className="mt-1 text-[13px] text-mid">{line.move}</p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-[13px] font-medium text-ink">
              <input type="checkbox" name={`include_${index}`} checked={included[index]} onChange={(event) => setIncluded((current) => current.map((value, item) => item === index ? event.target.checked : value))} /> Include
            </label>
          </div>
          <input type="hidden" name={`quote_${index}`} value={line.quoteId} />
          <input type="hidden" name={`currency_${index}`} value={line.currency} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COST_KINDS.map((kind, cost) => (
              <label key={kind.kind} className={label}>{kind.label}
                <input
                  className={`${input} mt-1`}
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
            <label className={label}>Other label<input className={`${input} mt-1`} name={`otherLabel_${index}`} /></label>
            <label className={label}>Minimum order, MT<input className={`${input} mt-1`} name={`min_${index}`} type="number" min="0" step="1" defaultValue={line.minOrder} /></label>
            <label className={label}>Valid until<input className={`${input} mt-1`} name={`valid_${index}`} type="datetime-local" defaultValue={line.validUntil} /></label>
          </div>
          <p className="mt-4 text-[15px] font-semibold text-ink">Total {total(index).toFixed(2)} {line.currency} / MT</p>
        </Card>
      ))}
      <Card className="p-5">
        <label className={label}>Market note<textarea className={`${textarea} mt-1`} name="marketNote" rows={3} /></label>
        {lines.some((line) => line.flagged) ? (
          <label className="mt-3 flex min-h-11 items-start gap-2 text-[13.5px] text-ink">
            <input className="mt-1" type="checkbox" name="flagsConfirmed" />
            I have checked the flagged prices.
          </label>
        ) : null}
        <button className={`${btnPrimary} mt-4 min-h-11`} type="submit">Publish prices</button>
      </Card>
    </form>
  );
}
