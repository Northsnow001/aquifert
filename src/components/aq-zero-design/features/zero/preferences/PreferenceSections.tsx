import { ChipGroup } from '@/components/aq-zero-design/ui/chip-toggle';
import { OptionCard } from '@/components/aq-zero-design/ui/option-card';
import { ALERT_TOPICS, CHANNELS, COMPANY_TYPES, COUNTRIES, DASHBOARD_MODULES, DIGESTS, ORIGINS, PORTS, REGIONS } from '@/components/aq-zero-design/data/preferences';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';
import type { PreferenceGroup } from '@/components/aq-zero-design/types';
import { useChoiceLists } from './choice-lists';
import { PortInput } from './PortInput';

/** Building blocks shared by the welcome pop-up and the Preferences page. */

function useGroup(group: PreferenceGroup) {
  const { isSelected, toggle } = usePreferences();
  return { isSelected: (k: string) => isSelected(group, k), onToggle: (k: string) => toggle(group, k) };
}

export function BusinessFields({ hints = true }: { hints?: boolean }) {
  const biz = useGroup('biz');
  const ctry = useGroup('ctry');
  const lists = useChoiceLists();
  return (
    <div className="flex flex-col gap-6">
      <ChipGroup legend="Company type" hint={hints ? 'Many buyers wear more than one hat.' : undefined} options={lists?.biz ?? COMPANY_TYPES} {...biz} />
      <ChipGroup legend="Countries you operate in" hint={hints ? 'We use this for delivery terms, currency and documents.' : undefined} options={lists?.ctry ?? COUNTRIES} {...ctry} />
    </div>
  );
}

export function MarketFields({ hints = true, idPrefix }: { hints?: boolean; idPrefix: string }) {
  const ports = useGroup('port');
  const orig = useGroup('orig');
  const reg = useGroup('reg');
  const { selection } = usePreferences();
  const lists = useChoiceLists();
  const origins = lists?.orig ?? ORIGINS;
  const regions = lists?.reg ?? REGIONS;
  const portChoices = lists?.port ?? PORTS;
  const portOptions = [...portChoices, ...selection.port.filter((p) => !portChoices.includes(p))];
  return (
    <div className="flex flex-col gap-6">
      <ChipGroup legend="Origins you buy from" hint={hints ? 'We show these supplier markets first on your price board.' : undefined} options={origins} {...orig} />
      <ChipGroup legend="Destination regions" hint={hints ? 'Used for freight, delivered prices and port news.' : undefined} options={regions} {...reg} />
      <ChipGroup legend="Destination ports or delivery towns" options={portOptions} icon="pin" {...ports}>
        <PortInput id={`${idPrefix}-port`} />
      </ChipGroup>
    </div>
  );
}

export function DashboardFields({ columns = 'md:grid-cols-2' }: { columns?: string }) {
  const { isSelected, toggle } = usePreferences();
  return (
    <div role="group" aria-label="Dashboard sections" className={`grid gap-3 ${columns}`}>
      {DASHBOARD_MODULES.map((m) => (
        <OptionCard key={m.id} label={m.label} desc={m.desc} glyph={m.glyph} selected={isSelected('mod', m.id)} onToggle={() => toggle('mod', m.id)} />
      ))}
    </div>
  );
}

export function UpdatesFields({ channelCards = true }: { channelCards?: boolean }) {
  const { isSelected, toggle } = usePreferences();
  const top = useGroup('top');
  const chan = useGroup('chan');
  const freq = useGroup('freq');
  const lists = useChoiceLists();
  const count = CHANNELS.filter((c) => isSelected('chan', c.id)).length;
  return (
    <div className="flex flex-col gap-6">
      <ChipGroup legend="Tell me when" options={lists?.top ?? ALERT_TOPICS} {...top} />
      {channelCards ? (
        <fieldset>
          <legend className="text-sm font-bold">Send updates by <span className="font-semibold text-ink-muted">· {count} selected</span></legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {CHANNELS.map((c) => (
              <OptionCard key={c.id} label={c.label} desc={c.desc} glyph={c.glyph} indicator="tick" selected={isSelected('chan', c.id)} onToggle={() => toggle('chan', c.id)} />
            ))}
          </div>
        </fieldset>
      ) : (
        <ChipGroup legend="Send updates by" options={CHANNELS.map((c) => c.id)} {...chan} />
      )}
      <ChipGroup legend="Weekly digest" options={lists?.freq ?? DIGESTS} {...freq} />
    </div>
  );
}
