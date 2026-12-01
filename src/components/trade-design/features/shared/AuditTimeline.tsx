import { Badge, type BadgeTone } from '@/components/trade-design/ui/badge';
import { cn } from '@/components/trade-design/cn';
import type { AuditEvent, Channel } from '@/components/trade-design/types';

const CHANNEL_TONE: Record<Channel, BadgeTone> = {
  WeChat: 'green',
  WhatsApp: 'green',
  Email: 'blue',
  System: 'neutral',
  Desk: 'purple',
};

/** Vertical event timeline used for History, History and audit, and buyer updates. */
export function AuditTimeline({ events, showArea = false }: { events: AuditEvent[]; showArea?: boolean }) {
  return (
    <ol className="ml-3.5 border-l-2 border-line">
      {events.map((event) => (
        <li key={event.id} className="relative pb-4 pl-6 last:pb-0">
          <span
            aria-hidden="true"
            className={cn(
              'absolute -left-[9px] top-1 size-4 rounded-full border-[3px] border-white ring-1 ring-line-strong',
              event.sample ? 'bg-ink-faint' : event.highlight ? 'bg-green' : 'bg-blue',
            )}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-mono">{event.at}</span>
            <Badge tone={CHANNEL_TONE[event.channel]} className="px-2 py-px">
              {event.channel}
            </Badge>
            <span>{event.actor}</span>
            {showArea && event.area ? <Badge tone="slate" className="px-2 py-px">{event.area}</Badge> : null}
            {event.sample ? <Badge tone="neutral" className="px-2 py-px">Sample</Badge> : null}
          </div>
          <p className="mt-1 text-sm font-semibold">{event.what}</p>
          {event.detail ? <p className="mt-0.5 text-[13px] text-ink-muted">{event.detail}</p> : null}
        </li>
      ))}
    </ol>
  );
}
