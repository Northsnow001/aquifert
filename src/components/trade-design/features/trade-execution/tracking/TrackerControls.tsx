import { Button } from '@/components/trade-design/ui/button';
import type { TrackerStepNumber } from '@/components/trade-design/types';

interface TrackerControlsProps {
  step: TrackerStepNumber;
  onBack: () => void;
  onNext: () => void;
}

/** Desk-only controls under the tracker. Moving a step emails the buyer. */
export function TrackerControls({ step, onBack, onNext }: TrackerControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-ink-2">The buyer sees the same tracker in “Where your trade is”. Moving a step emails the buyer an update.</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={onBack} disabled={step <= 1}>← Back a step</Button>
        <Button variant="blue" size="sm" onClick={onNext} disabled={step >= 10}>Mark step {step} done →</Button>
      </div>
    </div>
  );
}
