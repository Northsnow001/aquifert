import { Lock, Mail } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card } from '@/components/trade-design/ui/card';
import { Segmented } from '@/components/trade-design/ui/segmented';
import { Switch } from '@/components/trade-design/ui/switch';
import { cn } from '@/components/trade-design/cn';
import type { Cadence } from '@/components/trade-design/types';

interface CadenceCardProps {
  cadence: Cadence;
  onToggle: (enabled: boolean) => void;
  onFrequency: (frequency: string) => void;
}

/** One scheduled email cadence (supplier status requests or buyer updates). */
export function CadenceCard({ cadence, onToggle, onFrequency }: CadenceCardProps) {
  const switchId = `cadence-${cadence.id}`;
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl font-extrabold text-white', cadence.id === 'supplier' ? 'bg-orange' : 'bg-blue')} aria-hidden="true">
          {cadence.id === 'supplier' ? 'S' : 'B'}
        </span>
        <div className="flex-1">
          <h3 className="font-bold">{cadence.title}</h3>
          <p className="text-[13px] text-ink-muted">{cadence.to}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={switchId} className="text-xs font-semibold text-ink-muted">{cadence.enabled ? 'On' : 'Off'}</label>
          <Switch id={switchId} checked={cadence.enabled} onCheckedChange={onToggle} aria-label={`${cadence.title} on or off`} />
        </div>
      </div>
      {cadence.locked ? (
        <p className="flex items-center gap-2 rounded-xl bg-blue-tint px-3 py-2.5 text-[13px] text-slate-deep">
          <Lock className="size-4 shrink-0" aria-hidden="true" />
          Buyers get an update every 2 days, plus an email at every step change.
        </p>
      ) : (
        <Segmented label={`${cadence.title} frequency`} look="solid" value={cadence.frequency} onChange={onFrequency} options={cadence.frequencies.map((f) => ({ value: f, label: f }))} />
      )}
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="text-ink-muted">Next send</span>
        <b>{cadence.enabled ? cadence.nextRun : 'Paused'}</b>
        {cadence.onStepChange ? <Badge tone="green">Also on every step change</Badge> : null}
      </div>
      <div className="rounded-xl border border-line bg-surface-subtle p-3.5">
        <p className="flex items-center gap-2 font-mono text-xs font-bold"><Mail className="size-3.5" aria-hidden="true" />{cadence.subject}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{cadence.body}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {/* TODO: template editor and immediate send via the jobs API. */}
        <Button variant="secondary" size="sm">Edit template</Button>
        <Button variant="secondary" size="sm">Send update now</Button>
      </div>
    </Card>
  );
}
