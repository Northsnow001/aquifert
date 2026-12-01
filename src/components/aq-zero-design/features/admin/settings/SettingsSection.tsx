import type { ReactNode } from 'react';

interface SettingsSectionProps {
  id: string;
  num: number;
  title: string;
  sub?: string;
  action?: ReactNode;
  children: ReactNode;
}

/** Numbered settings card; `id` is the on-page anchor. */
export function SettingsSection({ id, num, title, sub, action, children }: SettingsSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 rounded-card border border-line bg-white p-5 md:p-6">
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-extrabold text-white" aria-hidden="true">{num}</span>
        <div className="flex-1">
          <h2 id={`${id}-h`} className="text-lg font-bold">{title}</h2>
          {sub ? <p className="text-[13px] text-ink-muted">{sub}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label + control + help line in a two-column row. */
export function SettingRow({ label, htmlFor, help, children }: { label: string; htmlFor: string; help: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-line-soft py-3.5 first:border-t-0 first:pt-0 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
      <label htmlFor={htmlFor} className="pt-2.5 text-sm font-bold">{label}</label>
      <div>{children}<p className="mt-1 text-xs text-ink-muted">{help}</p></div>
    </div>
  );
}
