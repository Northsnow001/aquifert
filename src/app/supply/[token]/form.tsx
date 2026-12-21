"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitSupplierForm } from "@/app/supply/actions";
import { DOCX_MIME, FORM_SLOT_LABEL, SLOT_TEMPLATE, type FinalSlot, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";

type Slot = QualitySlot | FinalSlot | "firm_offer";

const HINT: Record<Slot, string> = {
  coa: "The laboratory certificate for this cargo.",
  tds: "The technical specification for the product.",
  photos: "Photos of the product, the packing and the label. You can choose more than one.",
  firm_offer: "Your firm price and terms, with the offer file attached.",
  final_coa: "The final laboratory certificate for this cargo.",
  final_tds: "The final technical specification for the product.",
};

const ACCEPT: Record<Slot, string> = {
  coa: `application/pdf,.pdf,${DOCX_MIME},.docx,image/jpeg,image/png,image/webp`,
  tds: `application/pdf,.pdf,${DOCX_MIME},.docx,image/jpeg,image/png,image/webp`,
  photos: "image/jpeg,image/png,image/webp,image/gif,application/pdf",
  firm_offer: "application/pdf,image/jpeg,image/png,image/webp",
  final_coa: `application/pdf,.pdf,${DOCX_MIME},.docx,image/jpeg,image/png,image/webp`,
  final_tds: `application/pdf,.pdf,${DOCX_MIME},.docx,image/jpeg,image/png,image/webp`,
};

const FILE_HINT: Record<Slot, string> = {
  coa: "PDF or Word (.docx), up to 4 MB",
  tds: "PDF or Word (.docx), up to 4 MB",
  photos: "Images or PDFs, up to 4 MB each",
  firm_offer: "PDF or image, up to 4 MB",
  final_coa: "PDF or Word (.docx), up to 4 MB",
  final_tds: "PDF or Word (.docx), up to 4 MB",
};

function isDocx(file: File) {
  return file.type === DOCX_MIME || file.name.toLowerCase().endsWith(".docx");
}

function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentPreview({ file, url }: { file: File; url: string | null }) {
  if (isDocx(file) || !url) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-navy-800 text-[11px] font-extrabold text-white">DOC</span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-navy-900">{file.name}</span>
          <span className="mt-0.5 block text-xs text-ink-muted">Word document · {fileSize(file.size)}</span>
        </span>
      </div>
    );
  }
  if (file.type.startsWith("image/")) {
    return <img src={url} alt={file.name} className="max-h-72 w-full rounded-xl border border-line bg-white object-contain" />;
  }
  if (isPdf(file)) {
    return <iframe title={file.name} src={url} className="h-80 w-full rounded-xl border border-line bg-white" />;
  }
  return (
    <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-navy-900">
      {file.name}
      <span className="mt-0.5 block text-xs font-medium text-ink-muted">{fileSize(file.size)}</span>
    </p>
  );
}

export function SupplierForm({
  token,
  kind,
  product,
  quantity,
  received,
}: {
  token: string;
  kind: "quality" | "firm_offer" | "final_quality";
  product: string;
  reference: string;
  quantity: string;
  received: Slot[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<Partial<Record<Slot, { file: File; url: string | null }>>>({});
  const [photos, setPhotos] = useState<{ file: File; url: string | null }[]>([]);
  const previewUrls = useRef<string[]>([]);
  const slots: Slot[] = kind === "quality" ? ["coa", "tds", "photos"] : kind === "final_quality" ? ["final_coa", "final_tds"] : ["firm_offer"];

  useEffect(() => () => {
    for (const url of previewUrls.current) URL.revokeObjectURL(url);
  }, []);

  const chooseFile = (slot: Slot, file: File | null) => {
    const previous = picked[slot]?.url;
    if (previous) URL.revokeObjectURL(previous);
    if (!file) {
      setPicked((current) => ({ ...current, [slot]: undefined }));
      return;
    }
    const url = isDocx(file) ? null : URL.createObjectURL(file);
    if (url) previewUrls.current.push(url);
    setPicked((current) => ({ ...current, [slot]: { file, url } }));
  };

  if (done) {
    return (
      <div className="px-2 py-8 text-center sm:py-14" role="status">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-green-soft text-3xl text-green-text" aria-hidden="true">✓</span>
        <h2 className="mt-5 font-serif text-3xl text-navy-900">Received</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-2">Aquifert has what you sent. You can close this page.</p>
        <ul className="mx-auto mt-6 max-w-sm divide-y divide-line-soft rounded-2xl border border-line bg-white text-left">
          {done.map((name) => (
            <li key={name} className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-navy-900">
              {name}
              <span className="text-xs font-bold text-green-text">Sent</span>
            </li>
          ))}
        </ul>
        <button type="button" className="mt-6 text-sm font-bold text-navy-700 underline-offset-2 hover:underline" onClick={() => { setDone(null); router.refresh(); }}>
          Send another file on this link
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        start(async () => {
          const received: string[] = [];
          try {
            for (const slot of slots) {
              const files = form.getAll(slot).filter((item): item is File => item instanceof File && item.size > 0);
              if (files.length === 0) continue;
              const batches = slot === "photos" ? files.map((file) => [file]) : [files];
              for (const batch of batches) {
                const body = new FormData();
                body.set("token", token);
                for (const file of batch) body.append(slot, file);
                for (const [key, value] of form.entries()) {
                  if (key.startsWith(`${slot}:`)) body.set(key, value);
                }
                const result = await submitSupplierForm(body);
                if (!result.ok) {
                  setNote(received.length ? `${received.join(" and ")} received. ${FORM_SLOT_LABEL[slot]} was not received. ${result.message}` : result.message);
                  if (received.length) router.refresh();
                  return;
                }
                if (!received.includes(FORM_SLOT_LABEL[slot])) received.push(FORM_SLOT_LABEL[slot]);
              }
            }
          } catch {
            setNote(received.length ? `${received.join(" and ")} received. The next file was not received. Send that file again on its own.` : "The file could not be sent. Try again with one file.");
            if (received.length) router.refresh();
            return;
          }
          if (received.length === 0) {
            setNote("Add at least one file. You can come back to this same link for the others.");
            return;
          }
          setNote("");
          setDone(received);
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }}
    >
      {slots.map((slot, index) => {
        const chosen = picked[slot];
        return (
        <section key={slot} className="rounded-2xl border border-line bg-surface-muted p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-800 text-sm font-bold text-white">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-navy-900">{FORM_SLOT_LABEL[slot]}</h2>
                {received.includes(slot) ? <span className="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-bold text-green-text">Received</span> : null}
              </div>
              <p className="mt-1 text-sm text-ink-muted">{HINT[slot]}</p>
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-line-strong bg-white px-4 py-5 text-center">
            <span className="text-sm font-bold text-navy-800">{slot === "photos" ? (photos.length ? "Choose different photos" : "Choose photos") : chosen ? "Replace the file" : "Choose a file"}</span>
            <span className="mt-1 text-xs text-ink-subtle">{slot === "photos" ? (photos.length ? `${photos.length} selected` : FILE_HINT[slot]) : chosen?.file.name || FILE_HINT[slot]}</span>
            <input
              name={slot}
              type="file"
              multiple={slot === "photos"}
              accept={ACCEPT[slot]}
              className="mt-3 max-w-full text-xs text-ink-2 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-navy-800"
              onChange={(event) => {
                if (slot !== "photos") {
                  chooseFile(slot, event.target.files?.[0] ?? null);
                  return;
                }
                const next = [...(event.target.files ?? [])].map((file) => {
                  const url = isDocx(file) ? null : URL.createObjectURL(file);
                  if (url) previewUrls.current.push(url);
                  return { file, url };
                });
                setPhotos(next);
              }}
            />
          </label>
          {slot === "photos" ? (
            photos.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {photos.map((item) => (
                  <DocumentPreview key={item.file.name + item.file.size} file={item.file} url={item.url} />
                ))}
              </div>
            ) : null
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {chosen ? (
                <div className="sm:col-span-2">
                  <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-subtle">Review</p>
                  <DocumentPreview file={chosen.file} url={chosen.url} />
                </div>
              ) : null}
              {SLOT_TEMPLATE[slot].map((label) => {
                const starting = label === "Product" ? product : label === "Quantity" || label === "Quantity MT" ? quantity : "";
                const long = label === "Results" || label === "Composition" || label === "Payment terms";
                return (
                  <label key={label} className={long ? "grid gap-1.5 text-xs font-bold text-ink-muted sm:col-span-2" : "grid gap-1.5 text-xs font-bold text-ink-muted"}>
                    {label}
                    {long ? (
                      <textarea name={`${slot}:${label}`} rows={3} defaultValue={starting} className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
                    ) : (
                      <input name={`${slot}:${label}`} defaultValue={starting} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
                    )}
                  </label>
                );
              })}
              <label className="grid gap-1.5 text-xs font-bold text-ink-muted sm:col-span-2">
                Note, if you have one
                <input name={`${slot}:note`} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
              </label>
            </div>
          )}
        </section>
        );
      })}
      <button type="submit" disabled={pending} className="min-h-12 rounded-xl bg-navy-800 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-60">
        {pending ? "Sending…" : "Send to Aquifert"}
      </button>
      {note ? <p role="alert" className="rounded-xl bg-red-soft px-4 py-3 text-sm text-red-text">{note}</p> : <p className="text-center text-xs text-ink-subtle">You can leave a document for later and come back to this same link.</p>}
    </form>
  );
}
