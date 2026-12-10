import { Check, Lock } from "lucide-react";
import { ALLOWANCE_LABEL, PLAN_ORDER, type Allowances } from "@/components/hub/plans/shared";
import { MODULES, PLAN_LABEL, PLAN_RANK, type AccessRules, type ModuleKey } from "@/lib/aq-modules/types";
import type { Plan } from "@/lib/session-shared";

const ALLOWANCE_KEYS = Object.keys(ALLOWANCE_LABEL) as (keyof Allowances)[];

export type CompareRows = {
  feature: string;
  yourPlan: string;
  hubRow: string;
  costRow: string;
  modules: string;
  nitrogen: string;
  saved: string;
  freight: string;
  netback: string;
  aquibot: string;
  unlimited: string;
};

const DEFAULT_ROWS: CompareRows = {
  feature: "Feature",
  yourPlan: "Your plan",
  hubRow: "AQ ONE hub, Telex, analysis and library",
  costRow: "Cost-to-cost quotes (no margin)",
  modules: "AQ Analytics modules",
  nitrogen: ALLOWANCE_LABEL.nitrogen,
  saved: ALLOWANCE_LABEL.saved,
  freight: ALLOWANCE_LABEL.freight,
  netback: ALLOWANCE_LABEL.netback,
  aquibot: ALLOWANCE_LABEL.aquibot,
  unlimited: "Unlimited",
};

const Included = () => <Check className="mx-auto h-4 w-4 text-teal-600" aria-label="Included" />;
const Excluded = () => <Lock className="mx-auto h-4 w-4 text-[#b8c3ce]" aria-label="Not included" />;

const rowHead = "sticky left-0 z-[1] w-[42%] px-3 shadow-[1px_0_0_var(--color-border)] sm:w-auto sm:px-5 sm:shadow-none";
const cell = "px-1.5 sm:px-4";

/** Plan-by-plan table of allowances and AQ Analytics modules, read from the desk's current settings. */
export function ComparePlans({
  plan,
  allowances,
  access,
  className = "",
  title = "Compare plans",
  sub = "Modules and allowances come straight from the desk’s current settings.",
  rows = DEFAULT_ROWS,
}: {
  plan: Plan | null;
  allowances: Record<Plan, Allowances>;
  access: AccessRules;
  className?: string;
  title?: string;
  sub?: string;
  rows?: CompareRows;
}) {
  const includedIn = (tier: Plan, key: ModuleKey) => PLAN_RANK[tier] >= PLAN_RANK[access[key]];
  const allowanceName: Record<keyof Allowances, string> = {
    nitrogen: rows.nitrogen,
    saved: rows.saved,
    freight: rows.freight,
    netback: rows.netback,
    aquibot: rows.aquibot,
  };
  const shown = (limit: number) => (limit > 0 ? limit.toLocaleString("en-GB") : rows.unlimited);

  return (
    <section className={`aq-card overflow-hidden ${className}`} aria-labelledby="compare-title">
      <header className="border-b border-border px-5 py-3.5">
        <h2 id="compare-title" className="text-[16.5px] font-semibold text-ink">
          {title}
        </h2>
        {sub ? <p className="text-[13px] text-dim">{sub}</p> : null}
      </header>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[340px] text-left text-[13.5px] sm:min-w-[560px] sm:text-[14.5px]">
          <thead>
            <tr className="border-b border-border bg-s2/70">
              <th scope="col" className={`${rowHead} bg-s2 py-3 font-semibold text-ink`}>
                {rows.feature}
              </th>
              {PLAN_ORDER.map((tier) => (
                <th key={tier} scope="col" className={`${cell} py-3 text-center font-semibold ${tier === plan ? "text-teal-700" : "text-ink"}`}>
                  {PLAN_LABEL[tier]}
                  {tier === plan ? <span className="block text-[11.5px] font-bold uppercase tracking-[0.08em]">{rows.yourPlan}</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <th scope="row" className={`${rowHead} bg-white py-2.5 font-medium text-ink`}>
                {rows.hubRow}
              </th>
              {PLAN_ORDER.map((tier) => (
                <td key={tier} className={`${cell} py-2.5 text-center`}>
                  <Included />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className={`${rowHead} bg-white py-2.5 font-medium text-ink`}>
                {rows.costRow}
              </th>
              {PLAN_ORDER.map((tier) => (
                <td key={tier} className={`${cell} py-2.5 text-center`}>
                  {tier === "enterprise" ? <Included /> : <Excluded />}
                </td>
              ))}
            </tr>
            {ALLOWANCE_KEYS.map((key) => (
              <tr key={key}>
                <th scope="row" className={`${rowHead} bg-white py-2.5 font-medium text-ink`}>
                  {allowanceName[key]}
                </th>
                {PLAN_ORDER.map((tier) => (
                  <td key={tier} className={`${cell} py-2.5 text-center tabular-nums ${allowances[tier][key] === 0 ? "font-semibold text-teal-700" : "text-ink"}`}>
                    {shown(allowances[tier][key])}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-s2/50">
              <th scope="row" colSpan={4} className="px-3 py-2 text-[12px] font-bold uppercase sm:px-5 tracking-[0.12em] text-teal-700">
                {rows.modules}
              </th>
            </tr>
            {MODULES.map((item) => (
              <tr key={item.key}>
                <th scope="row" className={`${rowHead} bg-white py-2.5 font-medium text-ink`}>
                  {item.label}
                </th>
                {PLAN_ORDER.map((tier) => (
                  <td key={tier} className={`${cell} py-2.5 text-center`}>
                    {includedIn(tier, item.key) ? <Included /> : <Excluded />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
