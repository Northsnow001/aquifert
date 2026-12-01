import { Eye } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/trade-design/ui/button';

interface VisibilityBarProps {
  buyerName: string;
  reference: string;
  visibleCount: number;
  onShowAll: () => void;
  previewHref: string;
}

/** Summary of what the buyer can currently see in their portal. */
export function VisibilityBar({ buyerName, reference, visibleCount, onShowAll, previewHref }: VisibilityBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-card border border-line bg-white px-4 py-3.5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue">
        <Eye className="size-5" aria-hidden="true" />
      </span>
      <p className="min-w-[260px] flex-1 text-sm leading-relaxed text-ink-2" aria-live="polite">
        <b className="text-ink">{visibleCount} documents visible to {buyerName}</b> in Trades › {reference} on the buyer portal. Switch a document on to let the buyer
        view and download it. Supplier-cost documents and unapproved certificates can’t be switched on.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onShowAll}>Show all ready documents</Button>
        <Button asChild variant="secondary">
          <Link href={previewHref}>Preview as buyer</Link>
        </Button>
      </div>
    </div>
  );
}
