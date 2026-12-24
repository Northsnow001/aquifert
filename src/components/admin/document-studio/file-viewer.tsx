"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type SupplierViewFile = {
  href: string;
  filename: string;
  contentType?: string;
};

function downloadHref(href: string) {
  return href.includes("?") ? `${href}&download=1` : `${href}?download=1`;
}

function kindOf(file: SupplierViewFile) {
  const type = (file.contentType || "").toLowerCase();
  const name = file.filename.toLowerCase();
  if (type.includes("pdf") || name.endsWith(".pdf")) return "pdf";
  if (type.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/.test(name)) return "image";
  return "file";
}

/** Full-width file view on the same page. Escape and the close button dismiss it. */
export function SupplierFileViewer({
  title,
  files,
  onClose,
}: {
  title: string;
  files: SupplierViewFile[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const file = files[index] ?? files[0];
  const kind = file ? kindOf(file) : "file";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") setIndex((current) => Math.max(0, current - 1));
      if (event.key === "ArrowRight") setIndex((current) => Math.min(files.length - 1, current + 1));
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [files.length, onClose]);

  if (!file || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-navy/60 p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-paper">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <p className="text-sm font-bold text-ink">{title}</p>
          <div className="flex flex-wrap items-center gap-2">
            {files.length > 1 ? (
              <>
                <button type="button" className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold" disabled={index <= 0} onClick={() => setIndex((current) => Math.max(0, current - 1))}>
                  Previous
                </button>
                <span className="text-xs text-ink-muted">{index + 1} of {files.length}</span>
                <button type="button" className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold" disabled={index >= files.length - 1} onClick={() => setIndex((current) => Math.min(files.length - 1, current + 1))}>
                  Next
                </button>
              </>
            ) : null}
            <a href={downloadHref(file.href)} className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold">
              Download
            </a>
            <button type="button" className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 bg-[#f4f6f8]">
          {kind === "image" ? (
            <img src={file.href} alt={file.filename} className="mx-auto block h-full max-h-full w-full object-contain" />
          ) : kind === "pdf" ? (
            <iframe title={file.filename} src={file.href} className="h-full w-full border-0 bg-white" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm font-semibold">{file.filename}</p>
              <p className="text-sm text-ink-muted">This file opens as a download.</p>
              <a href={downloadHref(file.href)} className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold">Download</a>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
