import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/aq-zero-design/ui/button';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';
import { cn } from '@/components/aq-zero-design/lib/utils';

/** Sticky save bar: shows whether there are unsaved changes. */
export function PreferencesSaveBar() {
  const { saved, savedOnce, save, reset } = usePreferences();
  const message = !saved ? 'You have unsaved changes.' : savedOnce ? 'Saved. This week now follows these answers.' : 'All changes saved.';
  const onSave = () => {
    // TODO: PUT /aq-zero/preferences, then show an error banner if it fails.
    save();
  };
  return (
    <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-card border border-line bg-white/95 px-5 py-3.5 shadow-lift backdrop-blur">
      <p role="status" className={cn('flex flex-1 items-center gap-2 text-sm font-semibold', saved ? 'text-green-text' : 'text-orange-text')}>
        {saved ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <span className="size-2 rounded-full bg-orange" aria-hidden="true" />}
        {message}
      </p>
      <Button variant="ghost" onClick={reset} disabled={saved && !savedOnce}>Undo changes</Button>
      <Button onClick={onSave} disabled={saved}>Save preferences</Button>
    </div>
  );
}
