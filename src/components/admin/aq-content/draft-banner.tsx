"use client";

import { btnSecondary } from "@/components/admin/ui";
import type { DraftRecord } from "@/lib/aq-view-drafts/rules";

export function DraftBanner({
  label,
  offer,
  conflict,
  versions,
  onRestore,
  onDismiss,
  onKeepMine,
  onKeepTheirs,
  onRestoreVersion,
  onDiscard,
}: {
  label: string;
  offer: DraftRecord | null;
  conflict: DraftRecord | null;
  versions: DraftRecord[];
  onRestore: () => void;
  onDismiss: () => void;
  onKeepMine: () => void;
  onKeepTheirs: () => void;
  onRestoreVersion: (version: number) => void;
  onDiscard: () => void;
}) {
  return (
    <div className="mb-4 space-y-2">
      {label ? <p className="text-[12.5px] text-mid">{label}</p> : null}
      {offer ? (
        <div className="rounded-xl border border-border bg-white px-3 py-2.5 text-[13px] text-ink">
          <p>
            A newer draft was saved {new Date(offer.updatedAt).toLocaleString("en-GB")} by {offer.author}.
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" className={btnSecondary} onClick={onRestore}>
              Restore draft
            </button>
            <button type="button" className={btnSecondary} onClick={onDismiss}>
              Keep published
            </button>
          </div>
        </div>
      ) : null}
      {conflict ? (
        <div className="rounded-xl border border-[#e2c48a] bg-[#fffaf0] px-3 py-2.5 text-[13px] text-ink">
          <p>
            This item was also saved {new Date(conflict.updatedAt).toLocaleString("en-GB")} by {conflict.author}. Choose which version to keep.
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" className={btnSecondary} onClick={onKeepMine}>
              Keep my version
            </button>
            <button type="button" className={btnSecondary} onClick={onKeepTheirs}>
              Keep the other version
            </button>
          </div>
        </div>
      ) : null}
      {versions.length ? (
        <details className="text-[12.5px] text-mid">
          <summary>Draft versions</summary>
          <ul className="mt-1 space-y-1">
            {versions.slice(0, 12).map((item) => (
              <li key={`${item.key}-${item.version}`} className="flex items-center justify-between gap-2">
                <span>
                  {new Date(item.updatedAt).toLocaleString("en-GB")} · {item.author}
                </span>
                <button type="button" className="font-semibold text-blue" onClick={() => onRestoreVersion(item.version)}>
                  Restore
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-2 font-semibold text-danger" onClick={onDiscard}>
            Discard draft
          </button>
        </details>
      ) : null}
    </div>
  );
}
