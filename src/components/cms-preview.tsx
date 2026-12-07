"use client";

import Link from "next/link";
import { useEffect, useState, type ElementType, type ReactNode } from "react";
import { InfoTip } from "@/components/app/info-tip";

export type CmsHeading = { eyebrow: string; title: string; description: string; tip: string };

/** The Content Management preview posts the draft heading into this frame. Outside that frame this stays null, so the published page is unchanged. */
export function useCmsPreviewOverride(): CmsHeading | null {
  const [override, setOverride] = useState<CmsHeading | null>(null);
  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== "aq-cms-preview") return;
      const row = event.data.heading;
      if (!row || typeof row !== "object") {
        setOverride(null);
        return;
      }
      setOverride({
        eyebrow: typeof row.eyebrow === "string" ? row.eyebrow : "",
        title: typeof row.title === "string" ? row.title : "",
        description: typeof row.description === "string" ? row.description : "",
        tip: typeof row.tip === "string" ? row.tip : "",
      });
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "aq-cms-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return override;
}

/** Draft section fields posted with the heading. Null outside the Content Management preview. */
export function useCmsSections(): Record<string, Record<string, string>> | null {
  const [sections, setSections] = useState<Record<string, Record<string, string>> | null>(null);
  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== "aq-cms-preview") return;
      const raw = event.data.sections;
      if (!raw || typeof raw !== "object") {
        setSections(null);
        return;
      }
      const next: Record<string, Record<string, string>> = {};
      for (const [key, section] of Object.entries(raw as Record<string, unknown>)) {
        if (!section || typeof section !== "object" || Array.isArray(section)) continue;
        const fields: Record<string, string> = {};
        for (const [field, value] of Object.entries(section as Record<string, unknown>)) {
          if (typeof value === "string") fields[field] = value;
        }
        next[key] = fields;
      }
      setSections(next);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "aq-cms-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return sections;
}

export function useCmsSectionValue(section: string | undefined, field: string, text: string) {
  const sections = useCmsSections();
  if (!section || !sections?.[section]) return text;
  const value = sections[section][field];
  return typeof value === "string" ? value : text;
}

/** A link whose address and label follow the unsaved draft while this page is the Content Management preview. */
export function CmsLink({ href, label, section, className, children }: { href: string; label: string; section?: string; className?: string; children?: ReactNode }) {
  const nextHref = useCmsSectionValue(section, "link", href);
  const nextLabel = useCmsSectionValue(section, "button", label);
  return (
    <Link href={nextHref || href} className={className}>
      {nextLabel || label}
      {children}
    </Link>
  );
}

/** One field from a named section, using the unsaved draft while this page is the Content Management preview. */
export function CmsSectionField({ section, field, text, as, className, tokens }: { section: string; field: string; text: string; as?: ElementType; className?: string; tokens?: Record<string, string> }) {
  let value = useCmsSectionValue(section, field, text);
  if (tokens) for (const [key, replacement] of Object.entries(tokens)) value = value.split(`{${key}}`).join(replacement);
  if (!value) return null;
  const Tag = as ?? "span";
  return <Tag className={className}>{value}</Tag>;
}

/** Renders one saved heading field, swapping in the unsaved draft while this page is the Content Management preview. */
export function CmsField({ field, text, as, className }: { field: keyof CmsHeading; text: string; as?: ElementType; className?: string }) {
  const override = useCmsPreviewOverride();
  const value = override ? override[field] : text;
  if (!value) return null;
  const Tag = as ?? "span";
  return <Tag className={className}>{value}</Tag>;
}

export function CmsTip({ text, label, href = "/hub/guide" }: { text: string; label: string; href?: string }) {
  const override = useCmsPreviewOverride();
  const value = override ? override.tip : text;
  if (!value) return null;
  return <InfoTip label={override?.title || label} text={value} href={href} />;
}
