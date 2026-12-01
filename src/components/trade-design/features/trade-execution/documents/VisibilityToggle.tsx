import { Switch } from '@/components/trade-design/ui/switch';
import { cn } from '@/components/trade-design/cn';

interface VisibilityToggleProps {
  id: string;
  documentName: string;
  checked: boolean;
  lockReason: string | null;
  onToggle: () => void;
}

/** "Shown in buyer's app" switch. Locked documents are disabled with the reason shown. */
export function VisibilityToggle({ id, documentName, checked, lockReason, onToggle }: VisibilityToggleProps) {
  const on = checked && !lockReason;
  const label = lockReason ? 'Locked' : on ? 'Visible' : 'Hidden';
  const note = lockReason ?? (on ? 'Buyer can view and download' : 'Only the desk can see it');
  return (
    <div className={cn('flex items-center gap-2.5', lockReason && 'opacity-55')}>
      <Switch id={id} checked={on} disabled={Boolean(lockReason)} onCheckedChange={onToggle} aria-label={`Show ${documentName} in the buyer's app`} aria-describedby={`${id}-note`} />
      <label htmlFor={id} className="flex flex-col">
        <span className={cn('text-[13px] font-bold', on ? 'text-green-text' : 'text-ink-2')}>{label}</span>
        <span id={`${id}-note`} className="text-[11px] text-ink-muted">{note}</span>
      </label>
    </div>
  );
}
