import { Power } from 'lucide-react';
import { Input } from '@/components/aq-zero-design/ui/input';
import { Select } from '@/components/aq-zero-design/ui/select';
import { Switch } from '@/components/aq-zero-design/ui/switch';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { AqZeroSettings } from '@/components/aq-zero-design/types';
import { ScheduleTimeline } from './ScheduleTimeline';
import { SettingRow, SettingsSection } from './SettingsSection';
import type { SettingsFormProps } from './SettingsTypes';

/** Sections 1 to 4: availability, schedule, pricing and alerts, plan labels. */
export function GeneralSections({ value: v, set }: SettingsFormProps) {
  return (
    <>
      <section id="availability" className="scroll-mt-6 flex items-center gap-4 rounded-card border border-line bg-white p-5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-extrabold text-white" aria-hidden="true">1</span>
        <Power className={cn('size-6', v.available ? 'text-green' : 'text-ink-subtle')} aria-hidden="true" />
        <div className="flex-1">
          <label htmlFor="avail" className="block text-lg font-bold">AQ Zero is available to members</label>
          <p className="text-[13px] text-ink-muted">{v.available ? 'Members can subscribe and see published prices.' : 'Hidden. Members cannot see or subscribe to AQ Zero.'}</p>
        </div>
        <Switch id="avail" checked={v.available} onCheckedChange={(on) => set({ available: on })} />
      </section>
      <SettingsSection id="schedule" num={2} title="Weekly schedule" sub="All times are UK time. Each week runs in this order.">
        <ScheduleTimeline times={v.times} onChange={(times) => set({ times })} />
      </SettingsSection>
      <SettingsSection id="pricing" num={3} title="Pricing and alerts" sub="How prices show and when subscribers get a price-move alert">
        <SettingRow label="Currency" htmlFor="currency" help="Used on every published price.">
          <div className="w-40">
            <Select id="currency" value={v.currency} onChange={(e) => set({ currency: e.target.value as AqZeroSettings['currency'] })}>
              <option>USD</option><option>EUR</option><option>GBP</option>
            </Select>
          </div>
        </SettingRow>
        <SettingRow label="Price alert percent" htmlFor="alert" help="Alert subscribers when a product moves by more than this.">
          <span className="flex items-center gap-2"><Input id="alert" inputMode="decimal" value={v.priceAlertPercent} onChange={(e) => set({ priceAlertPercent: e.target.value })} className="w-24 text-right" /><span className="text-sm font-bold">%</span></span>
        </SettingRow>
      </SettingsSection>
      <SettingsSection id="plans" num={4} title="Plan labels" sub="What the subscription page shows for AQ Zero">
        <SettingRow label="Plan price label" htmlFor="plan" help="For example, a monthly price.">
          <Input id="plan" value={v.planLabel} onChange={(e) => set({ planLabel: e.target.value })} placeholder="Set by the desk" className={cn('max-w-md', !v.planLabel.trim() && 'border-orange')} />
        </SettingRow>
        <SettingRow label="Annual price label" htmlFor="annual" help="Shown next to the plan price.">
          <Input id="annual" value={v.annualLabel} onChange={(e) => set({ annualLabel: e.target.value })} placeholder="Not set" className={cn('max-w-md', !v.annualLabel.trim() && 'border-orange')} />
        </SettingRow>
      </SettingsSection>
    </>
  );
}
