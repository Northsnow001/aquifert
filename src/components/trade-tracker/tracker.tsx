import "./tracker.css";
import { TRACKER_GROUPS, TRACKER_STEPS, trackerCell, trackerName } from "@/lib/trade-execution/tracker";

const TONES = ["c1", "c2", "c3", "c4"];

export function TradeTracker({ step, title = "Where your trade is" }: { step: number | null; title?: string }) {
  return (
    <section className="txk" aria-label="Trade tracker">
      <div className="txk-top">
        <div>
          <h2>{title}</h2>
          <p className="tb-muted">Updated by the desk at every step. You get an email each time it moves.</p>
        </div>
        <p className="txk-pill">{step == null ? "Starts when the quote is accepted" : `Step ${step} of 10 · ${trackerName(step)}`}</p>
      </div>
      <ol className="txk-groups">
        {TRACKER_GROUPS.map((group, groupIndex) => {
          const cells = TRACKER_STEPS.slice(group.from - 1, group.to).map((_, index) => trackerCell(group.from + index, step));
          const state = cells.some((cell) => cell === "now") ? "Now" : cells.every((cell) => cell === "done") ? "Done" : "";
          return (
            <li key={group.name} className={`txk-group ${TONES[groupIndex]}`}>
              <div className={step != null && step >= group.from ? "txk-line on" : "txk-line"} />
              <h3>{group.name} {group.from}–{group.to} {state}</h3>
              <ol className="txk-steps">
                {TRACKER_STEPS.slice(group.from - 1, group.to).map((label, index) => {
                  const n = group.from + index;
                  const cell = trackerCell(n, step);
                  return (
                    <li key={label} className={`txk-step is-${cell}`} aria-current={cell === "now" ? "step" : undefined}>
                      <span className="txk-mark">{cell === "done" ? "✓" : n}</span>
                      <span>{label}</span>
                      {cell === "now" ? <span className="txk-now">Now</span> : null}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
