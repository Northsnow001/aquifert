import { ArrowRight } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Dialog, DialogContent, DialogDescription } from '@/components/aq-zero-design/ui/dialog';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';
import { cn } from '@/components/aq-zero-design/lib/utils';
import { BusinessFields, DashboardFields, MarketFields, UpdatesFields } from '../preferences/PreferenceSections';
import { ProductPicker } from '../preferences/ProductPicker';
import { StepHeading } from './StepHeading';
import { StepSummary } from './StepSummary';
import type { ProductOption } from '@/components/aq-zero-design/types';
import { StepWelcome } from './StepWelcome';
import { LAST_STEP } from './steps';
import { WelcomeRail } from './WelcomeRail';

interface WelcomeDialogProps {
  open: boolean;
  step: number;
  firstName: string;
  products: ProductOption[];
  onStepChange: (step: number) => void;
  /** Called on "Skip for now", closing, or "Go to my dashboard". */
  onClose: (completed: boolean) => void;
}

/**
 * AQ Zero welcome pop-up: shown the first time a subscriber signs in, and replayable.
 * Every question is multi-select and writes to the shared preferences.
 */
export function WelcomeDialog({ open, step, firstName, products, onStepChange, onClose }: WelcomeDialogProps) {
  const titleId = useId();
  const { completeOnboarding } = usePreferences();
  const finish = () => {
    // TODO: PUT /aq-zero/preferences and set onboardingCompletedAt.
    completeOnboarding();
    onClose(true);
  };

  const body = [
    <StepWelcome key={0} titleId={titleId} firstName={firstName} />,
    <div key={1}><StepHeading step={1} title="Tell us about your business" sub="Pick all that apply. This shapes the prices and updates you see." titleId={titleId} /><BusinessFields /></div>,
    <div key={2}><StepHeading step={2} title="Which products do you buy?" sub="Your price board will lead with these." titleId={titleId} /><ProductPicker products={products} /></div>,
    <div key={3}><StepHeading step={3} title="Markets and regions" sub="Where you buy from and where your cargo goes." titleId={titleId} /><MarketFields idPrefix="welcome" /></div>,
    <div key={4}><StepHeading step={4} title="Build your dashboard" sub="Choose what you want on your This week page." titleId={titleId} /><DashboardFields /></div>,
    <div key={5}><StepHeading step={5} title="Your weekly updates" sub="What we tell you about, and where." titleId={titleId} /><UpdatesFields /></div>,
    <StepSummary key={6} titleId={titleId} />,
  ][step];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(false); }}>
      <DialogContent aria-labelledby={titleId} className="grid max-h-[92vh] w-[calc(100%-1.5rem)] max-w-[1080px] grid-cols-1 overflow-hidden rounded-modal p-0 shadow-modal md:grid-cols-[280px_minmax(0,1fr)]">
        <DialogDescription className="sr-only">Set up AQ Zero in a few steps. Step {step + 1} of 7.</DialogDescription>
        <WelcomeRail step={step} />
        <div className="flex max-h-[92vh] min-h-0 flex-col">
          <div className="flex-1 overflow-y-auto px-6 pb-6 pt-6 md:px-10 md:pt-8">{body}</div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-white px-6 py-4 md:px-10">
            <div className="flex items-center gap-3">
              {step > 0 ? <Button variant="secondary" onClick={() => onStepChange(step - 1)}>Back</Button> : null}
              {step === 0 ? <Button variant="ghost" onClick={() => onClose(false)}>Skip for now</Button> : null}
            </div>
            {step > 0 && step < LAST_STEP ? (
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((i) => <span key={i} className={cn('h-2 rounded-full transition-all', i === step ? 'w-[26px]' : 'w-2', i <= step ? 'bg-navy' : 'bg-line-strong')} />)}
              </div>
            ) : null}
            {step < LAST_STEP ? (
              <Button onClick={() => onStepChange(step + 1)}>
                {step === 0 ? 'Personalise my dashboard' : step === 5 ? 'Finish' : 'Continue'} <ArrowRight />
              </Button>
            ) : (
              <Button variant="success" onClick={finish}>Go to my dashboard <ArrowRight /></Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
