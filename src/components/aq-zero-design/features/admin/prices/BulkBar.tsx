import { Button } from '@/components/aq-zero-design/ui/button';

interface BulkBarProps {
  count: number;
  onClear: () => void;
  /** Default actions (supplier prices). Ignored when children are given. */
  onAccept?: () => void;
  onReject?: () => void;
  /** Custom actions, e.g. on the admin catalogue. */
  children?: React.ReactNode;
}

/** Appears when one or more rows are selected. */
export function BulkBar({ count, onAccept, onReject, onClear, children }: BulkBarProps) {
  if (count === 0) return null;
  return (
    <div role="region" aria-label="Bulk actions" className="flex flex-wrap items-center gap-2 rounded-tile bg-navy px-4 py-3 text-white">
      <p className="mr-auto text-sm font-bold" aria-live="polite">{count} selected</p>
      {children ?? (
        <>
          <Button size="sm" variant="success" onClick={onAccept}>Accept selected</Button>
          <Button size="sm" variant="danger" onClick={onReject}>Reject selected</Button>
        </>
      )}
      <Button size="sm" variant="glass" onClick={onClear}>Clear</Button>
    </div>
  );
}
