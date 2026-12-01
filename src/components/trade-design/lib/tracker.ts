import { TRACKER_GROUPS, TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import type { StepState, TrackerPosition, TrackerStepNumber } from '@/components/trade-design/types';

export function stepLabel(step: TrackerPosition): string {
  return step === 0 ? 'Not started' : TRACKER_STEPS[step];
}

/** "Step 3 of 10 · Contract and purchase order issued", or the not-started message. */
export function trackerPill(step: TrackerPosition): string {
  return step === 0 ? 'Starts when the quote is accepted' : `Step ${step} of 10 · ${TRACKER_STEPS[step]}`;
}

export function stepState(step: TrackerStepNumber, current: TrackerPosition): StepState {
  if (step < current) return 'done';
  if (step === current) return 'now';
  return 'pending';
}

export function groupState(from: number, to: number, current: TrackerPosition): 'Done' | 'Now' | null {
  if (current > to) return 'Done';
  if (current >= from) return 'Now';
  return null;
}

export function clampStep(step: number): TrackerStepNumber {
  return Math.min(10, Math.max(1, Math.round(step))) as TrackerStepNumber;
}

export function stepsInGroup(from: TrackerStepNumber, to: TrackerStepNumber): TrackerStepNumber[] {
  const steps: TrackerStepNumber[] = [];
  for (let n = from; n <= to; n += 1) steps.push(n as TrackerStepNumber);
  return steps;
}

export { TRACKER_GROUPS };
