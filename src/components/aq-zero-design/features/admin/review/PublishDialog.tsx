import { Button } from '@/components/aq-zero-design/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/aq-zero-design/ui/dialog';
import { lineTotalText } from '@/components/aq-zero-design/lib/pricing';
import type { PriceLine } from '@/components/aq-zero-design/types';

interface PublishDialogProps {
  open: boolean;
  lines: PriceLine[];
  issues: number;
  onCancel: () => void;
  onPublish: () => void;
}

export function PublishDialog({ open, lines, issues, onCancel, onPublish }: PublishDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <p className="text-[11px] font-extrabold tracking-[0.14em] text-ink-muted">WEEK 49, 2026</p>
          <DialogTitle>Publish {lines.length} prices to subscribers?</DialogTitle>
          <DialogDescription>They go live Mon 30 Nov 08:00 UK and stay valid until Fri 4 Dec 17:00 UK.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-line-soft rounded-tile border border-line">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm"><span>{l.name} · {l.basis} {l.location}</span><b className="font-mono">USD {lineTotalText(l.costs)}</b></li>
          ))}
        </ul>
        {issues > 0 ? <p className="mt-3 rounded-xl bg-orange-soft px-3 py-2 text-[13px] font-semibold text-orange-text">{issues} checks are still open. You can publish anyway, or fix them first.</p> : null}
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button variant="success" onClick={onPublish}>Publish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
