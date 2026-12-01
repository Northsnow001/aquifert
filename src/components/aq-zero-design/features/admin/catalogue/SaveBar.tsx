import { Button } from '@/components/aq-zero-design/ui/button';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface SaveBarProps {
  dirtyCount: number;
  justSaved: boolean;
  savedText: string;
  onDiscard: () => void;
  onSave: () => void;
}

/** Sticky save/discard bar used by admin catalogue and settings. */
export function SaveBar({ dirtyCount, justSaved, savedText, onDiscard, onSave }: SaveBarProps) {
  const dirty = dirtyCount > 0;
  const text = dirty ? `${dirtyCount} unsaved change${dirtyCount > 1 ? 's' : ''}. Subscribers see them after you save.` : justSaved ? savedText : 'All changes saved.';
  return (
    <div className={cn('sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-card px-5 py-3.5 shadow-lift', dirty ? 'bg-navy text-white' : 'bg-green-soft text-green-text')}>
      <p role="status" className="flex-1 text-sm font-bold">{text}</p>
      {dirty ? (
        <>
          <Button variant="glass" onClick={onDiscard}>Discard</Button>
          <Button variant="success" onClick={onSave}>Save all changes</Button>
        </>
      ) : null}
    </div>
  );
}
