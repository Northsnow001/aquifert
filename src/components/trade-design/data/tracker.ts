import type { TrackerGroup, TrackerStepNumber } from '@/components/trade-design/types';

/**
 * The 10-step trade journey. Admin and buyer see the same names.
 * The tracker starts at step 1 when the buyer accepts the quote.
 */
export const TRACKER_STEPS: Record<TrackerStepNumber, string> = {
  1: 'Quote accepted',
  2: 'Trade confirmed',
  3: 'Contract and purchase order issued',
  4: 'Production and bagging',
  5: 'Inspection passed',
  6: 'Loading',
  7: 'In transit',
  8: 'Arrived and discharged',
  9: 'Balance paid',
  10: 'Trade closed',
};

export const TRACKER_GROUPS: TrackerGroup[] = [
  { name: 'Confirmation', from: 1, to: 3, accent: { bg: 'bg-blue', border: 'border-blue', text: 'text-blue' } },
  { name: 'Production', from: 4, to: 5, accent: { bg: 'bg-purple', border: 'border-purple', text: 'text-purple' } },
  { name: 'Shipping', from: 6, to: 8, accent: { bg: 'bg-teal', border: 'border-teal', text: 'text-teal' } },
  { name: 'Settlement', from: 9, to: 10, accent: { bg: 'bg-green', border: 'border-green', text: 'text-green' } },
];

export const TRACKER_LENGTH = 10;
