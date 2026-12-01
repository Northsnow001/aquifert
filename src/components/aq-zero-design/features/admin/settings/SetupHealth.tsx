import { Button } from '@/components/aq-zero-design/ui/button';
import { ProgressRing } from '@/components/aq-zero-design/ui/progress-ring';
import { cn } from '@/components/aq-zero-design/lib/utils';

export interface HealthItem { label: string; ok: boolean; href: string }

const ON_PAGE = [
  ['availability', 'Availability'], ['schedule', 'Weekly schedule'], ['pricing', 'Pricing and alerts'], ['plans', 'Plan labels'],
  ['offers', 'Firm offers'], ['publishing', 'Publishing controls'], ['wechat', 'WeChat price request'], ['onboarding', 'Welcome questions'],
] as const;

interface SetupHealthProps {
  items: HealthItem[];
  dirty: boolean;
  saved: boolean;
  onSave: () => void;
}

/** Right column: set-up health ring, missing fields, on-page navigation and the save box. */
export function SetupHealth({ items, dirty, saved, onSave }: SetupHealthProps) {
  const done = items.filter((h) => h.ok).length;
  const pct = Math.round((done / items.length) * 100);
  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-6">
      <div className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-4">
          <ProgressRing pct={pct} size={58} stroke={6} colorClass={pct === 100 ? 'stroke-green' : 'stroke-orange'} label="Set-up done" />
          <div><p className="font-bold">{pct === 100 ? 'Set-up complete' : `Set-up ${pct}% done`}</p><p className="text-xs text-ink-muted">{items.length - done} empty fields left</p></div>
        </div>
        <ul className="mt-4 flex flex-col gap-1.5">
          {items.map((h) => (
            <li key={h.label}>
              <a href={h.href} className={cn('flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:underline', h.ok ? 'bg-surface-subtle' : 'bg-orange-tint')}>
                <span className={cn('flex size-5 items-center justify-center rounded-full text-[11px] font-extrabold text-white', h.ok ? 'bg-green' : 'bg-orange')} aria-hidden="true">{h.ok ? '✓' : '!'}</span>
                {h.label}<span className="sr-only">{h.ok ? ', done' : ', empty'}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <nav aria-label="On this page" className="rounded-card border border-line bg-white p-5">
        <p className="text-eyebrow uppercase text-ink-muted">On this page</p>
        <ul className="mt-2 flex flex-col">
          {ON_PAGE.map(([id, label], i) => <li key={id}><a href={`#${id}`} className="block rounded-md px-1 py-1.5 text-sm text-ink-2 hover:text-blue">{i + 1} · {label}</a></li>)}
        </ul>
      </nav>
      <div className={cn('rounded-card p-4', dirty ? 'bg-navy text-white' : 'bg-green-soft text-green-text')}>
        <p role="status" className="text-sm font-bold">{dirty ? 'You have unsaved changes.' : saved ? 'Saved.' : 'All settings saved.'}</p>
        {dirty ? <Button variant="success" className="mt-3 w-full" onClick={onSave}>Save settings</Button> : null}
      </div>
    </aside>
  );
}
