import { Button } from '@/components/aq-zero-design/ui/button';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface PublishBarProps {
  included: number;
  total: number;
  issues: number;
  dirty: boolean;
  weekLabel: string;
  liveWindow: string;
  onPublish: () => void;
}

export function PublishBar({ included, total, issues, dirty, weekLabel, liveWindow, onPublish }: PublishBarProps) {
  const cells = [
    { k: 'Lines included', v: `${included} of ${total}` },
    { k: 'Checks to fix', v: String(issues), cls: issues ? 'text-orange-soft' : 'text-green-soft' },
    { k: 'Status', v: dirty ? 'Unpublished changes' : 'Published', cls: dirty ? 'text-orange-soft' : 'text-green-soft' },
    { k: 'Live to subscribers', v: liveWindow },
  ];
  return (
    <div className="z-10 flex md:sticky md:top-2 flex-wrap items-center gap-x-8 gap-y-3 rounded-card bg-navy px-5 py-4 text-white shadow-lift">
      {cells.map((c) => (
        <div key={c.k}>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-rail-muted">{c.k}</p>
          <p className={cn('text-sm font-bold', c.cls)}>{c.v}</p>
        </div>
      ))}
      <Button variant="success" className="ml-auto" onClick={onPublish} disabled={included === 0}>{dirty ? `Publish ${weekLabel}` : `Publish ${weekLabel}`}</Button>
    </div>
  );
}
