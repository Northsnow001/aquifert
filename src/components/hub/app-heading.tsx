import type { ReactNode } from "react";
import { HubPageHeader } from "@/components/hub/kit";
import type { AppPageKey } from "@/lib/site-content/app-pages";
import { pageHeading } from "@/lib/site-content/page-heading";

/** Renders the heading saved in Content Management for this app page. */
export async function AppHeading({
  page,
  guide,
  actions,
  variant = "hub",
  description,
  title,
}: {
  page: AppPageKey;
  guide?: string;
  actions?: ReactNode;
  /** `hub` is the standard page header. `plain` is a smaller title used inside a tool. `intro` is the line under an account tab. */
  variant?: "hub" | "plain" | "intro";
  description?: ReactNode;
  title?: ReactNode;
}) {
  const heading = await pageHeading(page);
  const intro = description ?? heading.description;
  const name = title ?? heading.title;
  if (variant === "intro") {
    return (
      <div className="aq-rise flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {intro ? <p className="max-w-2xl text-[15.5px] leading-relaxed text-mid">{intro}</p> : null}
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    );
  }
  if (variant === "plain") {
    return (
      <div>
        {heading.eyebrow ? <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-dim">{heading.eyebrow}</p> : null}
        <h2 className="text-[28px] font-semibold tracking-[-0.02em]">{name}</h2>
        {intro ? <p className="max-w-2xl text-[14px] text-mid">{intro}</p> : null}
      </div>
    );
  }
  return (
    <HubPageHeader
      eyebrow={heading.eyebrow || undefined}
      title={name}
      description={intro || undefined}
      tip={heading.tip || undefined}
      guide={guide}
      actions={actions}
    />
  );
}
