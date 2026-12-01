import { Button } from '@/components/aq-zero-design/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/aq-zero-design/ui/dialog';

interface SendRequestDialogProps {
  week: number | null;
  message: string;
  deadline: string;
  onCancel: () => void;
  onSend: () => void;
}

/** Confirms sending the WeChat price request for a week. */
export function SendRequestDialog({ week, message, deadline, onCancel, onSend }: SendRequestDialogProps) {
  return (
    <Dialog open={week !== null} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <p className="text-[11px] font-extrabold tracking-[0.14em] text-wechat-text">WEEK {week} · WECHAT</p>
          <DialogTitle>Send the price request?</DialogTitle>
          <DialogDescription>Each supplier with a WeChat contact gets this message for the products on their record. Replies close {deadline}.</DialogDescription>
        </DialogHeader>
        <p className="rounded-tile bg-surface-subtle p-4 text-sm leading-relaxed text-ink-2">{message || "The WeChat message has not been written in Settings yet."}</p>
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button variant="success" onClick={onSend}>Send now</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
