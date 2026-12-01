import { Download } from 'lucide-react';
import { AuditTimeline } from '@/components/trade-design/features/shared/AuditTimeline';
import { Button } from '@/components/trade-design/ui/button';
import { Card } from '@/components/trade-design/ui/card';
import type { AuditEvent } from '@/components/trade-design/types';

export function HistoryTab({ events }: { events: AuditEvent[] }) {
  return (
    <Card className="p-6">
      <AuditTimeline events={events} showArea />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
        <p className="text-xs text-ink-subtle">Times are shown as recorded on the desk.</p>
        <Button variant="secondary"><Download />Download audit log (CSV)</Button>
      </div>
    </Card>
  );
}
