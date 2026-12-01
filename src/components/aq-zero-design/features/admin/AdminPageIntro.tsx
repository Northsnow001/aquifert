import type { ReactNode } from 'react';

interface AdminPageIntroProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

/** Title block used at the top of each AQ Zero admin page. */
export function AdminPageIntro({ title, description, actions }: AdminPageIntroProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-[30px]">{title}</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
