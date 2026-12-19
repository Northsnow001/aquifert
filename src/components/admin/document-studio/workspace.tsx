"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { askStudioAction, saveStudioAction } from "@/app/admin/(console)/desk/studio/actions";
import { STUDIO_KIND_LABEL, type StudioSession, type StudioVersion } from "@/lib/document-studio/types";

function rowsOf(value: string) {
  return value
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter((parts) => parts[0]);
}

function Preview({ session, version }: { session: StudioSession; version: StudioVersion }) {
  const results = version.fields.find((field) => field.label === "Results" || field.label === "Specification")?.value ?? "";
  const rows = rowsOf(results);
  const flagged = version.issues.join(" ").toLowerCase();
  return (
    <article className="overflow-hidden rounded-2xl border border-[#9FC9AE] bg-white">
      <div className="h-1.5 bg-[#1f7a4d]" />
      <div className="px-6 py-5">
        <img src="/brand/logo-v2.png" alt="Aquifert" className="h-7" />
        <h2 className="mt-4 bg-[#0b1f33] px-4 py-2 text-center text-[15px] font-semibold text-white">
          {session.kind === "coa" ? "Independent Certificate of Analysis" : session.kind === "tds" ? "Technical Data Sheet" : STUDIO_KIND_LABEL[session.kind]}
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-[13px]">
          {version.fields
            .filter((field) => field.label !== "Results" && field.label !== "Specification" && field.label !== "Physical")
            .map((field) => (
              <div key={field.label} className="flex justify-between gap-3 border-b border-[#eef2f0] py-1">
                <dt className="text-mid">{field.label}</dt>
                <dd className={`font-semibold ${field.value ? "text-ink" : "text-[#b42318]"}`}>{field.value || "Not set"}</dd>
              </div>
            ))}
        </dl>
        {rows.length ? (
          <table className="mt-4 w-full text-left text-[12px]">
            <thead>
              <tr className="bg-[#0b1f33] text-white">
                <th className="px-2 py-1.5">No</th>
                <th className="px-2 py-1.5">Test item</th>
                <th className="px-2 py-1.5">Unit</th>
                <th className="px-2 py-1.5">Specification</th>
                {session.kind === "coa" ? <th className="px-2 py-1.5">Result</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((parts, index) => {
                const hot = flagged.includes(parts[0].toLowerCase()) || parts.some((part) => /singapore|449526/i.test(part));
                return (
                  <tr key={`${parts[0]}-${index}`} className={hot ? "bg-[#fde8e6]" : index % 2 ? "bg-[#f7faf8]" : ""}>
                    <td className="px-2 py-1.5">{index + 1}</td>
                    <td className="px-2 py-1.5">{parts[0]}</td>
                    <td className="px-2 py-1.5">{parts[1] || ""}</td>
                    <td className="px-2 py-1.5">{parts[2] || ""}</td>
                    {session.kind === "coa" ? <td className="px-2 py-1.5">{parts[3] || ""}</td> : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
        {version.body ? <pre className="mt-4 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink">{version.body}</pre> : null}
        <p className="mt-6 text-[11px] text-mid">www.aquifert.com · London office: 71 to 75 Shelton Street, London WC2H 9JQ, United Kingdom</p>
      </div>
    </article>
  );
}

export function DocumentStudioWorkspace({ session }: { session: StudioSession }) {
  const router = useRouter();
  const latest = session.versions.at(-1)?.n ?? 1;
  const [versionN, setVersionN] = useState(latest);
  const [side, setSide] = useState<"aquifert" | "original">("aquifert");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const version = useMemo(() => session.versions.find((item) => item.n === versionN) ?? session.versions.at(-1), [session.versions, versionN]);
  const suggestions = version?.suggestions ?? [];

  const ask = (instruction: string) => {
    const next = instruction.trim();
    if (!next) return;
    start(async () => {
      const result = await askStudioAction({ id: session.id, instruction: next });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setText("");
      router.refresh();
    });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.9fr)_minmax(360px,1.1fr)]">
      <section className="flex min-h-[70vh] flex-col">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-[13px] text-mid">Trade book / Document Studio</p>
          <Link href="/admin/desk/studio" className="rounded-full border border-border bg-white px-3 py-1.5 text-[13px] font-semibold text-ink no-underline">
            + New conversion
          </Link>
        </div>
        <div className="rounded-2xl border border-border bg-white px-4 py-3">
          <p className="text-[14px] font-semibold text-ink">{session.filename}</p>
          <p className="text-[12px] text-mid">Supplier original</p>
        </div>
        <ol className="mt-4 flex flex-1 flex-col gap-3">
          {session.messages.map((message, index) => (
            <li key={`${message.at}-${index}`} className={message.role === "user" ? "self-end rounded-2xl bg-[#eef3f1] px-3 py-2 text-[13.5px] text-ink" : "text-[13.5px] leading-relaxed text-ink"}>
              {message.text}
            </li>
          ))}
        </ol>
        {suggestions.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" disabled={pending} onClick={() => ask(suggestion)} className="rounded-full border border-border bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink">
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className="mt-4 flex items-center gap-2 rounded-[18px] border border-border bg-white px-3 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            ask(text);
          }}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border">
            <Plus className="h-4 w-4" />
          </span>
          <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Tell me what to change on this document" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
          <button type="submit" disabled={pending || !text.trim()} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1f7a4d] text-white disabled:opacity-50" aria-label="Send">
            <Upload className="h-4 w-4" />
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b1f33] px-4 text-[13px] font-semibold text-white"
            onClick={() =>
              start(async () => {
                const result = await saveStudioAction(session.id);
                if (!result.ok) toast.error(result.message);
                else {
                  toast.success(result.message);
                  router.refresh();
                }
              })
            }
          >
            <Save className="h-4 w-4" />
            Save into Aquifert system
          </button>
          <a href={`/admin/desk/studio/${session.id}/file?v=${versionN}&download=1`} className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-[13px] font-semibold text-ink no-underline">
            <Download className="h-4 w-4" />
            Download a copy
          </a>
        </div>
        <p className="mt-2 text-[12px] text-mid">
          Showing v{versionN} of {session.versions.length}
          {session.savedAt ? " · saved" : " · not saved yet"}
        </p>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex rounded-full border border-border bg-white p-1">
            <button type="button" onClick={() => setSide("aquifert")} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${side === "aquifert" ? "bg-[#eef3f1] text-ink" : "text-mid"}`}>
              Aquifert version
            </button>
            <button type="button" onClick={() => setSide("original")} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${side === "original" ? "bg-[#eef3f1] text-ink" : "text-mid"}`}>
              Supplier original
            </button>
          </div>
          <div className="flex items-center gap-1 text-[12.5px] text-mid">
            Versions
            {session.versions.map((item) => (
              <button key={item.n} type="button" onClick={() => setVersionN(item.n)} className={`h-7 min-w-7 rounded-full px-2 font-semibold ${item.n === versionN ? "bg-[#1f7a4d] text-white" : "bg-white text-ink"}`}>
                v{item.n}
              </button>
            ))}
          </div>
        </div>
        {side === "original" ? (
          <iframe title="Supplier original" src={`/admin/desk/studio/${session.id}/file?side=original`} className="h-[78vh] w-full rounded-2xl border border-border bg-white" />
        ) : version ? (
          <Preview session={session} version={version} />
        ) : (
          <p className="text-[14px] text-mid">This conversion did not finish. Start a new conversion from Document Studio.</p>
        )}
      </section>
    </div>
  );
}
