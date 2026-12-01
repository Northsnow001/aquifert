import { PartyPopper } from 'lucide-react';
import { DASHBOARD_MODULES } from '@/components/aq-zero-design/data/preferences';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';

/** Step 6: what we'll show the subscriber each week. */
export function StepSummary({ titleId }: { titleId: string }) {
  const { selection } = usePreferences();
  const moduleLabel = (id: string) => DASHBOARD_MODULES.find((m) => m.id === id)?.label ?? id;
  const groups = [
    { title: 'Products', items: selection.prod },
    { title: 'Origins', items: selection.orig },
    { title: 'Destinations', items: [...selection.reg, ...selection.port] },
    { title: 'Dashboard', items: selection.mod.map(moduleLabel) },
    { title: 'Updates', items: selection.top },
    { title: 'Channels', items: [...selection.chan, ...selection.freq] },
  ];
  return (
    <div>
      <span className="flex size-12 items-center justify-center rounded-2xl bg-green-soft text-green"><PartyPopper className="size-6" aria-hidden="true" /></span>
      <h2 id={titleId} className="mt-4 text-2xl font-extrabold tracking-tight">Your dashboard is ready</h2>
      <p className="mt-1 text-[15px] text-ink-2">Here’s what we’ll show you each week.</p>
      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.title} className="rounded-tile border border-line p-4">
            <dt className="text-eyebrow uppercase text-ink-muted">{g.title}</dt>
            <dd className="mt-2 flex flex-wrap gap-1.5">
              {g.items.length === 0 ? <span className="text-sm text-ink-subtle">Nothing selected</span> : null}
              {g.items.map((x) => <span key={x} className="rounded-full bg-slate-chip px-2.5 py-1 text-xs font-semibold text-slate-deep">{x}</span>)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
