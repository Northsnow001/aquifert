/** The 10-step trade tracker, shared by the admin and the buyer portal. */
export type TrackerStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** 0 means the tracker has not started (the trade is still in Close trade). */
export type TrackerPosition = 0 | TrackerStepNumber;

export interface TrackerGroup {
  name: string;
  from: TrackerStepNumber;
  to: TrackerStepNumber;
  /** Tailwind classes for this group's accent. */
  accent: { bg: string; border: string; text: string };
}

export type StepState = 'done' | 'now' | 'pending';
