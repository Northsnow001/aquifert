"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Play, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { deleteStudioAction, startStudioSampleAction, startStudioUploadAction } from "@/app/admin/(console)/desk/studio/actions";
import { STUDIO_KIND_LABEL, type StudioKind } from "@/lib/document-studio/types";

const OTHER: StudioKind[] = ["final_coa", "final_tds", "purchase_order", "purchase_contract", "documentary_instructions", "packing_list", "other"];
const SAMPLES: { kind: StudioKind; label: string }[] = [
  { kind: "coa", label: "Supplier COA" },
  { kind: "tds", label: "Supplier TDS" },
  { kind: "purchase_order", label: "Purchase order" },
  { kind: "purchase_contract", label: "Purchase contract" },
  { kind: "documentary_instructions", label: "Documentary instructions" },
  { kind: "packing_list", label: "Packing list" },
];

export function DocumentStudioStart({
  greeting,
  recent,
}: {
  greeting: string;
  recent: { id: string; filename: string; kind: StudioKind; otherName?: string; updatedAt: string; saved: boolean; versions: number }[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<StudioKind>("coa");
  const [otherName, setOtherName] = useState("");
  const [text, setText] = useState("");
  const [attached, setAttached] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [pendingLabel, setPendingLabel] = useState("");
  const [removed, setRemoved] = useState<string[]>([]);
  const rows = recent.filter((session) => !removed.includes(session.id));

  const open = (id: string) => router.push(`/admin/desk/studio/${id}`);

  const remove = (id: string, filename: string) => {
    if (!window.confirm(`Delete ${filename}? This removes the conversion from Document Studio.`)) return;
    setPendingLabel("Deleting that conversion…");
    start(async () => {
      const result = await deleteStudioAction(id);
      setPendingLabel("");
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setRemoved((current) => [...current, id]);
      router.refresh();
    });
  };

  const attach = (file: File | null) => {
    if (!file) return;
    setAttached(file);
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const convert = (file: File | null, nextKind: StudioKind) => {
    const instruction = text.trim();
    if (file && !instruction) {
      setError("Write the instruction, then press play.");
      return;
    }
    const form = new FormData();
    form.set("kind", nextKind);
    form.set("otherName", otherName);
    form.set("instruction", instruction);
    if (file) form.set("file", file);
    setError("");
    setPendingLabel(file ? "Reading the supplier file and rebuilding the Aquifert version…" : "Reading that instruction…");
    start(async () => {
      const result = await startStudioUploadAction(form);
      setPendingLabel("");
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      open(result.id);
    });
  };

  const recentList = (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-dim">Recent conversions</p>
      {rows.length ? (
        <ul className="mt-3 max-h-[calc(100vh-12rem)] divide-y divide-border overflow-y-auto rounded-2xl border border-border bg-white">
          {rows.map((session) => (
            <li key={session.id} className="flex items-center gap-2 px-3 py-2">
              <button type="button" className="min-w-0 flex-1 py-1 text-left" onClick={() => open(session.id)}>
                <span className="block truncate text-[14px] font-semibold text-ink">{session.filename}</span>
                <span className="mt-0.5 block truncate text-[12px] text-mid">
                  {session.saved ? "Saved" : session.versions ? "Not saved yet" : "Waiting for a readable conversion"}
                  {" · "}
                  {session.kind === "other" && session.otherName ? session.otherName : STUDIO_KIND_LABEL[session.kind]}
                </span>
              </button>
              <button
                type="button"
                disabled={pending}
                aria-label={`Delete ${session.filename}`}
                className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#f3c9c5] bg-[#fdf2f1] px-2.5 py-1.5 text-[12px] font-semibold text-[#b42318] hover:bg-[#fde8e6] disabled:opacity-50"
                onClick={() => remove(session.id, session.filename)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl border border-border bg-white px-3 py-4 text-[13px] text-mid">No conversions yet.</p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-8 px-2 py-8 lg:flex-row lg:items-start">
      <aside className="hidden w-[340px] shrink-0 lg:sticky lg:top-0 lg:block">{recentList}</aside>
      <div className="mx-auto min-w-0 w-full max-w-5xl flex-1">
      <div className="text-center">
        <h1 className="text-[32px] font-semibold tracking-[-0.04em] text-ink">{greeting}</h1>
        <p className="mx-auto mt-2 max-w-xl text-[15px] leading-relaxed text-mid">
          Upload a supplier document, write the instruction, then press play.
          <br />
          I will rebuild it as an Aquifert version.
        </p>
        <p className="mt-3">
          <Link href="/admin/desk/studio/setup" className="text-[13px] font-semibold text-[#1f7a4d] no-underline">Document Studio setup</Link>
        </p>
      </div>

      <form
        className="mx-auto mt-8 flex max-w-3xl items-center gap-2 rounded-[22px] border border-border bg-white px-3 py-3 shadow-[0_16px_40px_-28px_rgb(16_38_59/0.45)]"
        onSubmit={(event) => {
          event.preventDefault();
          convert(attached, kind);
        }}
      >
        <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-ink" onClick={() => fileRef.current?.click()} aria-label="Attach a document">
          <Plus className="h-4 w-4" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => attach(event.target.files?.[0] ?? null)}
        />
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={attached ? "Write the instruction, then press play" : "Attach a COA, TDS or any supplier document, or ask me something"}
          className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-dim"
        />
        <button type="submit" disabled={pending} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1f7a4d] text-white disabled:opacity-50" aria-label="Start conversion">
          <Play className="h-4 w-4 fill-current" />
        </button>
      </form>
      {attached ? (
        <p className="mx-auto mt-3 max-w-3xl text-center text-[13px] text-mid">
          {attached.name} is attached. Write the instruction, then press play.
          <button type="button" className="ml-2 font-semibold text-ink" onClick={() => setAttached(null)}>
            Remove
          </button>
        </p>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <button type="button" disabled={pending} onClick={() => { setKind("coa"); fileRef.current?.click(); }} className="rounded-2xl border border-border bg-white p-5 text-left">
          <FileText className="h-5 w-5 text-[#1f7a4d]" />
          <p className="mt-4 text-[16px] font-semibold text-ink">Upload your COA and convert it to the Aquifert version</p>
          <p className="mt-2 text-[13px] leading-relaxed text-mid">Write the instruction for the Aquifert version. The conversion follows that instruction.</p>
        </button>
        <button type="button" disabled={pending} onClick={() => { setKind("tds"); fileRef.current?.click(); }} className="rounded-2xl border border-border bg-white p-5 text-left">
          <FileText className="h-5 w-5 text-[#1f7a4d]" />
          <p className="mt-4 text-[16px] font-semibold text-ink">Upload your TDS and convert it to the Aquifert version</p>
          <p className="mt-2 text-[13px] leading-relaxed text-mid">Write the instruction for the Aquifert version. The conversion follows that instruction.</p>
        </button>
        <div className="rounded-2xl border border-border bg-white p-5">
          <Upload className="h-5 w-5 text-[#1f7a4d]" />
          <p className="mt-4 text-[16px] font-semibold text-ink">Have another document you want to convert?</p>
          <p className="mt-2 text-[13px] text-mid">Pick the type, then choose your file.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {OTHER.map((item) => (
              <button
                key={item}
                type="button"
                disabled={pending}
                onClick={() => {
                  setKind(item);
                  if (item !== "other") fileRef.current?.click();
                }}
                className="rounded-full border border-border px-3 py-1.5 text-[12.5px] font-semibold text-ink"
              >
                {STUDIO_KIND_LABEL[item]}
              </button>
            ))}
          </div>
          {kind === "other" ? (
            <div className="mt-3 flex gap-2">
              <input value={otherName} onChange={(event) => setOtherName(event.target.value)} placeholder="Name this document" className="h-9 min-w-0 flex-1 rounded-full border border-border px-3 text-[13px] outline-none" />
              <button type="button" disabled={pending || !otherName.trim()} onClick={() => fileRef.current?.click()} className="rounded-full border border-border px-3 py-1.5 text-[12.5px] font-semibold text-ink disabled:opacity-50">
                Choose file
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <p className="mt-8 text-center text-[13px] text-mid">
        No file to hand? Try a sample:{" "}
        {SAMPLES.map((sample, index) => (
          <button
            key={sample.kind}
            type="button"
            disabled={pending}
            className="font-semibold text-[#1f7a4d]"
            onClick={() =>
              start(async () => {
                setError("");
                setPendingLabel("Reading the supplier file and rebuilding the Aquifert version…");
                const result = await startStudioSampleAction(sample.kind);
                setPendingLabel("");
                if (!result.ok) {
                  setError(result.message);
                  toast.error(result.message);
                  return;
                }
                open(result.id);
              })
            }
          >
            {index ? " · " : ""}
            {sample.label}
          </button>
        ))}
      </p>

      <div className="mt-10 lg:hidden">{recentList}</div>
      {pending && pendingLabel ? <p className="mt-4 text-center text-[13px] text-mid">{pendingLabel}</p> : null}
      {error ? <p className="mx-auto mt-4 max-w-xl rounded-xl border border-[#f2d9a0] bg-[#fffaf0] px-4 py-3 text-center text-[13.5px] text-[#7a5200]">{error}</p> : null}
      </div>
    </div>
  );
}
