import type { ReactNode } from 'react';

interface PreferenceSectionCardProps {
  num: number;
  title: string;
  sub: string;
  children: ReactNode;
}

/** Numbered section card on the Preferences page. */
export function PreferenceSectionCard({ num, title, sub, children }: PreferenceSectionCardProps) {
  const headingId = `pref-section-${num}`;
  return (
    <section aria-labelledby={headingId} className="rounded-card border border-line bg-white p-5 md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-extrabold text-white" aria-hidden="true">{num}</span>
        <div>
          <h2 id={headingId} className="text-lg font-bold">{title}</h2>
          <p className="text-[13px] text-ink-muted">{sub}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
