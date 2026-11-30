import "./tracker.css";
import { TRACKER_GROUPS, TRACKER_STEPS, trackerCell, trackerName } from "@/lib/trade-execution/tracker";

export function TradeTracker({ step }: { step: number | null }) {
  return (
    <section className="txk" aria-label="Trade tracker">
      <p className="txk-pill">{step == null ? "Starts when the quote is accepted" : `Step ${step} of 10 · ${trackerName(step)}`}</p>
      <div className="txk-groups">
        {TRACKER_GROUPS.map((group) => {
          const names = TRACKER_STEPS.slice(group.from - 1, group.to);
          const state = names.some((_, index) => trackerCell(group.from + index, step) === "now") ? "Now" : names.every((_, index) => trackerCell(group.from + index, step) === "done") ? "Done" : "";
          return (
            <div key={group.name} className="txk-group">
              <h3>{group.name}{state ? ` · ${state}` : ""}</h3>
              {names.map((label, index) => {
                const n = group.from + index;
                const cell = trackerCell(n, step);
                return (
                  <p key={label} className={`txk-step is-${cell}`}>
                    <span className="txk-mark" aria-hidden="true" />
                    <span><strong>{n}.</strong> {label}</span>
                  </p>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
