export const TRACKER_STEPS = [
  "Quote accepted",
  "Trade confirmed",
  "Contract and purchase order issued",
  "Production and bagging",
  "Inspection passed",
  "Loading",
  "In transit",
  "Arrived and discharged",
  "Balance paid",
  "Trade closed",
] as const;

export const TRACKER_GROUPS = [
  { name: "Confirmation", from: 1, to: 3 },
  { name: "Production", from: 4, to: 5 },
  { name: "Shipping", from: 6, to: 8 },
  { name: "Settlement", from: 9, to: 10 },
] as const;

export type TrackerStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export function isTrackerStep(value: number): value is TrackerStep {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

export function trackerName(step: number | null) {
  if (!isTrackerStep(step ?? 0)) return "Starts when the quote is accepted";
  return TRACKER_STEPS[step! - 1];
}

/** The highest recorded step. An execution trade with no events is already on step 1. */
export function effectiveStep(steps: number[], inExecution: boolean): TrackerStep | null {
  const valid = steps.filter(isTrackerStep);
  if (valid.length) return Math.max(...valid) as TrackerStep;
  return inExecution ? 1 : null;
}

/**
 * One step forward or back. A repeat of the current step is a no-op.
 * The tracker cannot skip a step, and it cannot start anywhere but step 1.
 */
export function planTrackerMove(current: TrackerStep | null, target: number): { error: string } | { write: TrackerStep[] } {
  if (!isTrackerStep(target)) return { error: "That step is outside the tracker." };
  if (current == null) {
    if (target !== 1) return { error: "The tracker starts at step 1, when the quote is accepted." };
    return { write: [1] };
  }
  if (target === current) return { write: [] };
  if (Math.abs(target - current) !== 1) return { error: "Move one step at a time." };
  return { write: [target] };
}

export function trackerCell(step: number, current: number | null): "done" | "now" | "pending" {
  if (current == null || step > current) return "pending";
  if (step < current) return "done";
  return "now";
}
