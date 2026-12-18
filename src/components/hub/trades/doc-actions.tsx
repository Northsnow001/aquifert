"use client";

import type { MemberDoc } from "@/lib/buyer-trades/member";

export function DocActions({ doc }: { doc: MemberDoc }) {
  return (
    <div className="flex items-center gap-3">
      <a href={doc.href} target="_blank" rel="noreferrer" className="text-[12.5px] font-semibold text-blue no-underline">
        View
      </a>
      <a href={downloadHref(doc.href)} className="text-[12.5px] font-semibold text-ink no-underline">
        Download PDF
      </a>
    </div>
  );
}

export function DownloadAll({ hrefs, className }: { hrefs: string[]; className?: string }) {
  if (!hrefs.length) return null;
  return (
    <button
      type="button"
      className={className ?? "rounded-full border border-border bg-white px-4 py-2 text-[13.5px] font-semibold text-ink"}
      onClick={() => {
        for (const href of hrefs) {
          const link = document.createElement("a");
          link.href = downloadHref(href);
          document.body.appendChild(link);
          link.click();
          link.remove();
        }
      }}
    >
      Download all
    </button>
  );
}

function downloadHref(href: string) {
  if (href.includes("download=")) return href;
  return `${href}${href.includes("?") ? "&" : "?"}download=1`;
}
