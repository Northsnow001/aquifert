import { Download } from 'lucide-react';
import { AuditTimeline } from '@/components/trade-design/features/shared/AuditTimeline';
import { Button } from '@/components/trade-design/ui/button';
import { Card } from '@/components/trade-design/ui/card';
import { cn } from '@/components/trade-design/cn';
import type { AuditGroup } from '@/components/trade-design/types';

interface CloseTradeHistoryProps {
  reference: string;
  groups: AuditGroup[];
  people: { initials: string; name: string; role: string }[];
}

/** History and audit tab: grouped timeline, people involved and the CSV export. */
export function CloseTradeHistory({ reference, groups, people, onDownload }: CloseTradeHistoryProps & { onDownload?: () => void }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-5">
        {groups.map((group, i) => (
          <Card key={group.title} className="p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className={cn('flex size-8 items-center justify-center rounded-lg text-sm font-extrabold text-white', group.accent === 'blue' ? 'bg-blue' : 'bg-green')}>{i + 1}</span>
              <h2 className="font-bold">{group.title}</h2>
              <span className="text-xs text-ink-muted">{group.events.length} events</span>
            </div>
            <AuditTimeline events={group.events} />
          </Card>
        ))}
      </div>
      <aside className="flex flex-col gap-5">
        <Card className="p-5">
          <h2 className="text-eyebrow uppercase text-ink-muted">Who worked on this</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {people.map((p) => (
              <li key={p.name} className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-white" aria-hidden="true">{p.initials}</span>
                <span>
                  <span className="block text-sm font-bold">{p.name}</span>
                  <span className="block text-xs text-ink-muted">{p.role}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="text-eyebrow uppercase text-ink-muted">Audit export</h2>
          <p className="mt-2 text-sm text-ink-2">Every message, document version and price change on {reference}, with times and who did it.</p>
          <Button variant="secondary" className="mt-3 w-full" onClick={onDownload}><Download />Download audit log (CSV)</Button>
        </Card>
      </aside>
    </div>
  );
}
