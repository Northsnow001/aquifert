"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Play, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askStudioAction, deleteStudioAction, keepStudioCorrectionAction, listStudioTradesAction, saveStudioAction, selectStudioVersionAction } from "@/app/admin/(console)/desk/studio/actions";
import { saveStudioToTradeAction } from "@/app/admin/(console)/desk/execution/book-actions";
import { currentStudioVersion, defaultSaveSection, saveAllowed, shownStudioBackground, studioKindLabel, versionHasContent } from "@/lib/document-studio/rules";
import { splitBodyTables } from "@/lib/document-studio/tables";
import type { StudioSection, StudioSession, StudioTable, StudioVersion } from "@/lib/document-studio/types";

function StudioTableView({ table }: { table: StudioTable }) {
  return (
    <div className="mt-4 overflow-x-auto">
      {table.title ? <p className="mb-2 text-[13px] font-semibold text-ink">{table.title}</p> : null}
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="bg-[#0b1f33] text-white">
            {table.headers.map((header) => (
              <th key={header} className="px-2 py-1.5 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={`${row.join("-")}-${index}`} className={index % 2 ? "bg-[#f7faf8]" : ""}>
              {table.headers.map((_, cell) => (
                <td key={`${index}-${cell}`} className="px-2 py-1.5 align-top">
                  {row[cell] || ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Preview({ session, version }: { session: StudioSession; version: StudioVersion }) {
  const background = shownStudioBackground(session, version);
  return (
    <article className="overflow-hidden rounded-2xl border border-[#9FC9AE]" style={{ backgroundColor: background }}>
      <div className="h-1.5 bg-[#1f7a4d]" />
      <div className="px-6 py-5">
        <img src="/brand/logo-v2.png" alt="Aquifert" className="h-7" />
        <h2 className="mt-4 text-[16px] font-semibold text-ink">{studioKindLabel(session.kind, session.otherName)}</h2>
        {version.fields.length ? (
          <dl className="mt-4 grid gap-y-2 text-[13px]">
            {version.fields.map((field) => (
              <div key={field.label} className="border-b border-[#eef2f0] py-1">
                <dt className="text-mid">{field.label}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap font-semibold text-ink">{field.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {splitBodyTables(version.body).map((block, index) =>
          block.type === "table" ? (
            <StudioTableView key={`body-table-${index}`} table={block.table} />
          ) : (
            <pre key={`body-text-${index}`} className="mt-4 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink">
              {block.text}
            </pre>
          ),
        )}
        {(version.tables ?? []).map((table, index) => (
          <StudioTableView key={`table-${index}`} table={table} />
        ))}
        <p className="mt-6 text-[11px] text-mid">www.aquifert.com · London office: 71 to 75 Shelton Street, London WC2H 9JQ, United Kingdom</p>
      </div>
    </article>
  );
}

export function DocumentStudioWorkspace({ session, trade = null }: { session: StudioSession; trade?: { tradeRef: string; documentId: string; sourceVersionId: string; returnTo: string } | null }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(session);
  const [attached, setAttached] = useState<File | null>(null);
  const latest = currentStudioVersion(live)?.n ?? 1;
  const [versionN, setVersionN] = useState(latest);
  const [side, setSide] = useState<"aquifert" | "original">("aquifert");
  const [text, setText] = useState("");
  const [pendingAsk, setPendingAsk] = useState("");
  const [pending, start] = useTransition();
  const [pendingLabel, setPendingLabel] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [section, setSection] = useState<StudioSection>(defaultSaveSection(live.kind));
  const [dealId, setDealId] = useState(live.dealId || live.saved?.dealId || "");
  const [trades, setTrades] = useState<{ id: string; reference: string; product: string; buyer: string; status: string; stage: StudioSection }[]>([]);
  const [tradeQuery, setTradeQuery] = useState("");
  const [needsReplace, setNeedsReplace] = useState(false);
  const [tradeSaved, setTradeSaved] = useState("");
  const version = useMemo(() => live.versions.find((item) => item.n === versionN) ?? currentStudioVersion(live), [live, versionN]);
  const suggestions = version?.suggestions ?? [];
  const ready = Boolean(version && versionHasContent(version));

  useEffect(() => {
    const unsaved = live.versions.length > 0 && !live.savedAt;
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!unsaved) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [live.savedAt, live.versions.length]);

  const ask = (instruction: string) => {
    const next = instruction.trim();
    if (!next || pending) return;
    const form = new FormData();
    form.set("id", live.id);
    form.set("instruction", next);
    if (attached) form.set("file", attached);
    setPendingAsk(attached ? `${next}\nAttached: ${attached.name}` : next);
    setPendingLabel("Reading the supplier file and updating the Aquifert version…");
    setText("");
    start(async () => {
      const result = await askStudioAction(form);
      setPendingAsk("");
      setPendingLabel("");
      if (!result.ok) {
        setText(next);
        toast.error(result.message);
        return;
      }
      setAttached(null);
      setLive(result.session);
      setVersionN(currentStudioVersion(result.session)?.n ?? result.session.versions.at(-1)?.n ?? 1);
    });
  };

  const openSave = () => {
    setSaveOpen(true);
    setNeedsReplace(false);
    const nextSection = live.saved?.section ?? defaultSaveSection(live.kind);
    setSection(saveAllowed(live.kind, nextSection) ? nextSection : "execution");
    setDealId(live.saved?.dealId || live.dealId || "");
    start(async () => {
      const result = await listStudioTradesAction();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setTrades(result.trades);
    });
  };

  const sendShownVersion = () => {
    const tradeId = live.dealId || live.saved?.dealId || "";
    if (!tradeId) {
      openSave();
      return;
    }
    setPendingLabel(`Sending v${versionN} to Trade Negotiation…`);
    start(async () => {
      let result = await saveStudioAction({ id: live.id, section: "negotiation", dealId: tradeId, version: versionN });
      if (!result.ok && result.needsReplace) {
        if (!window.confirm(`This trade already has a buyer copy. Replace it with v${versionN}?`)) {
          setPendingLabel("");
          return;
        }
        result = await saveStudioAction({ id: live.id, section: "negotiation", dealId: tradeId, version: versionN, replace: true });
      }
      setPendingLabel("");
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setLive(result.session);
      toast.success(result.message);
      router.push(result.href);
    });
  };

  const shownTrades = trades.filter((trade) => trade.stage === section && `${trade.reference} ${trade.product} ${trade.buyer}`.toLowerCase().includes(tradeQuery.trim().toLowerCase()));
  const negotiationOpen = saveAllowed(live.kind, "negotiation");
  const saveToTrade = () => {
    if (!trade) return;
    setPendingLabel("Saving the Aquifert copy to the trade…");
    start(async () => {
      const result = await saveStudioToTradeAction({ sessionId: live.id, version: versionN, documentId: trade.documentId, sourceVersionId: trade.sourceVersionId, ref: trade.tradeRef });
      setPendingLabel("");
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setTradeSaved(`Saved to ${trade.tradeRef} as Aquifert copy v${result.version}, linked to the original. Status set to Converted.`);
      toast.success("Saved to the trade.");
    });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.9fr)_minmax(360px,1.1fr)]">
      {trade ? (
        <div className={`xl:col-span-2 rounded-2xl px-4 py-3 text-[13.5px] ${tradeSaved ? "bg-[#e8f3ee] text-[#1f6b52]" : "bg-[#eef4fb] text-[#13263a]"}`}>
          {tradeSaved || `Opened from Trade Execution · ${trade.tradeRef} · saving sends it straight back to this trade.`}
          <div className="mt-2 flex gap-3">
            {tradeSaved ? <Link href={trade.returnTo} className="font-semibold">Return to trade workspace</Link> : <Link href={trade.returnTo} className="font-semibold">Back to trade without saving</Link>}
          </div>
        </div>
      ) : null}
      <section className="flex min-h-[70vh] flex-col">
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className="text-[13px] text-mid">Trade book / Document Studio</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-[13px] font-semibold text-ink disabled:opacity-50"
              onClick={() => {
                if (!window.confirm(`Delete ${live.filename}? This removes the conversion from Document Studio.`)) return;
                setPendingLabel("Deleting that conversion…");
                start(async () => {
                  const result = await deleteStudioAction(live.id);
                  setPendingLabel("");
                  if (!result.ok) {
                    toast.error(result.message);
                    return;
                  }
                  router.push("/admin/desk/studio");
                  router.refresh();
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
            <Link href="/admin/desk/studio" className="rounded-full border border-border bg-white px-3 py-1.5 text-[13px] font-semibold text-ink no-underline">
              + New conversion
            </Link>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-white px-4 py-3">
          <p className="text-[14px] font-semibold text-ink">{live.filename}</p>
          <p className="text-[12px] text-mid">Supplier original</p>
        </div>
        <ol className="mt-4 flex flex-1 flex-col gap-3">
          {live.messages.map((message, index) => (
            <li key={`${message.at}-${index}`} className={message.role === "user" ? "self-end rounded-2xl bg-[#eef3f1] px-3 py-2 text-[13.5px] text-ink" : "text-[13.5px] leading-relaxed text-ink"}>
              {message.text}
            </li>
          ))}
          {pendingAsk ? <li className="self-end rounded-2xl bg-[#eef3f1] px-3 py-2 text-[13.5px] text-ink">{pendingAsk}</li> : null}
          {pending && pendingLabel ? <li className="text-[13.5px] leading-relaxed text-mid">{pendingLabel}</li> : null}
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
          <button type="button" disabled={pending} className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-ink disabled:opacity-50" onClick={() => fileRef.current?.click()} aria-label="Attach a document">
            <Plus className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setAttached(file);
              event.target.value = "";
            }}
          />
          <input value={text} onChange={(event) => setText(event.target.value)} placeholder={attached ? "Write the instruction, then press play" : "Tell me what to change on this document"} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
          <button type="submit" disabled={pending || !text.trim()} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1f7a4d] text-white disabled:opacity-50" aria-label="Start conversion">
            <Play className="h-4 w-4 fill-current" />
          </button>
        </form>
        {attached ? (
          <p className="mt-2 text-[12.5px] text-mid">
            {attached.name} is attached. Write the instruction, then press play.
            <button type="button" className="ml-2 font-semibold text-ink" onClick={() => setAttached(null)}>
              Remove
            </button>
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {trade ? (
            <button type="button" disabled={pending || !ready} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b1f33] px-4 text-[13px] font-semibold text-white disabled:opacity-50" onClick={saveToTrade}>
              <Save className="h-4 w-4" />
              Save to trade and return
            </button>
          ) : live.dealId && negotiationOpen ? (
            <button type="button" disabled={pending || !ready} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b1f33] px-4 text-[13px] font-semibold text-white disabled:opacity-50" onClick={() => sendShownVersion()}>
              <Save className="h-4 w-4" />
              Send v{versionN} to Trade Negotiation
            </button>
          ) : (
            <button type="button" disabled={pending || !ready} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b1f33] px-4 text-[13px] font-semibold text-white disabled:opacity-50" onClick={openSave}>
              <Save className="h-4 w-4" />
              Save into Aquifert system
            </button>
          )}
          {live.dealId ? (
            <button type="button" disabled={pending || !ready} className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-[13px] font-semibold text-ink disabled:opacity-50" onClick={openSave}>
              Choose another trade
            </button>
          ) : null}
          <a href={`/admin/desk/studio/${live.id}/file?download=1&v=${versionN}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-[13px] font-semibold text-ink no-underline">
            <Download className="h-4 w-4" />
            Download a copy
          </a>
          <form action={keepStudioCorrectionAction}>
            <input type="hidden" name="id" value={live.id} />
            <input type="hidden" name="rule" value={[...live.messages].reverse().find((message) => message.role === "user")?.text || ""} />
            <button type="submit" className="inline-flex h-10 items-center rounded-full border border-border bg-white px-4 text-[13px] font-semibold text-ink">Keep last correction as a rule</button>
          </form>
          <Link href="/admin/desk/studio/setup" className="inline-flex h-10 items-center rounded-full px-3 text-[13px] font-semibold text-[#1f7a4d] no-underline">Setup</Link>
        </div>
        <p className="mt-2 text-[12px] text-mid">
          {live.versions.length ? `Showing v${versionN} of ${live.versions.length}` : "No Aquifert version yet"}
          {live.savedAt ? " · saved" : " · not saved yet"}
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
            {live.versions.map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => {
                  setVersionN(item.n);
                  start(async () => {
                    const result = await selectStudioVersionAction({ id: live.id, version: item.n });
                    if (!result.ok) {
                      toast.error(result.message);
                      return;
                    }
                    setLive(result.session);
                  });
                }}
                className={`h-7 min-w-7 rounded-full px-2 font-semibold ${item.n === versionN ? "bg-[#1f7a4d] text-white" : "bg-white text-ink"}`}
              >
                v{item.n}
              </button>
            ))}
          </div>
        </div>
        {side === "original" ? (
          <iframe title="Supplier original" src={`/admin/desk/studio/${live.id}/file?side=original`} className="h-[78vh] w-full rounded-2xl border border-border bg-white" />
        ) : version && versionHasContent(version) ? (
          <Preview session={live} version={version} />
        ) : (
          <p className="text-[14px] text-mid">The supplier file is still attached. Tell Document Studio what to change, and the Aquifert version will appear here.</p>
        )}
      </section>

      {saveOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0b1f33]/40 p-4 sm:items-center">
          <div role="dialog" aria-labelledby="studio-save-title" className="w-full max-w-lg rounded-2xl border border-border bg-white p-5 shadow-[0_24px_60px_-28px_rgb(16_38_59/0.55)]">
            <h2 id="studio-save-title" className="text-[18px] font-semibold text-ink">Send v{versionN} to the trade</h2>
            <p className="mt-2 text-[13.5px] text-mid">Choose the stage the trade is in, then the RFQ. Version {versionN} goes back onto that trade. On Trade Negotiation it becomes the buyer copy, beside the supplier original. The supplier original stays.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!negotiationOpen}
                onClick={() => {
                  setSection("negotiation");
                  setDealId("");
                  setNeedsReplace(false);
                }}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50 ${section === "negotiation" ? "bg-[#1f7a4d] text-white" : "border border-border bg-white text-ink"}`}
              >
                Trade Negotiation
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection("execution");
                  setDealId("");
                  setNeedsReplace(false);
                }}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${section === "execution" ? "bg-[#1f7a4d] text-white" : "border border-border bg-white text-ink"}`}
              >
                Trade Execution
              </button>
            </div>
            <p className="mt-3 text-[13px] text-mid">{section === "execution" ? "Only trades already in Trade execution are listed. The saved copy appears on that trade’s Documents tab." : "Only trades still in Trade Negotiation are listed. The saved copy appears on that trade’s Documents tab."}</p>
            <input value={tradeQuery} onChange={(event) => setTradeQuery(event.target.value)} placeholder="Find a trade" className="mt-4 h-10 w-full rounded-xl border border-border px-3 text-[13.5px] outline-none" />
            <ul className="mt-3 max-h-56 overflow-auto divide-y divide-border rounded-xl border border-border">
              {shownTrades.map((trade) => (
                <li key={trade.id}>
                  <button type="button" onClick={() => setDealId(trade.id)} className={`flex w-full items-start justify-between px-3 py-2 text-left ${dealId === trade.id ? "bg-[#eef3f1]" : "bg-white"}`}>
                    <span>
                      <span className="block text-[13.5px] font-semibold text-ink">{trade.reference}</span>
                      <span className="block text-[12px] text-mid">{trade.product} · {trade.buyer}</span>
                    </span>
                    <span className="text-[12px] text-mid">{trade.status}</span>
                  </button>
                </li>
              ))}
            </ul>
            {needsReplace ? <p className="mt-3 text-[13px] text-[#7a5200]">This trade already has a buyer copy. Replace it with v{versionN}, or keep the existing copy.</p> : null}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" className="rounded-full border border-border px-4 py-2 text-[13px] font-semibold text-ink" onClick={() => setSaveOpen(false)}>
                Cancel
              </button>
              {needsReplace ? (
                <button
                  type="button"
                  disabled={pending}
                  className="rounded-full bg-[#0b1f33] px-4 py-2 text-[13px] font-semibold text-white"
                  onClick={() =>
                    start(async () => {
                      const result = await saveStudioAction({ id: live.id, section, dealId, replace: true, version: versionN });
                      if (!result.ok) {
                        toast.error(result.message);
                        return;
                      }
                      setLive(result.session);
                      setSaveOpen(false);
                      toast.success(result.message);
                      router.push(result.href);
                    })
                  }
                >
                  Replace existing
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending || !dealId || !saveAllowed(live.kind, section)}
                  className="rounded-full bg-[#0b1f33] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
                  onClick={() =>
                    start(async () => {
                      if (!section) {
                        toast.error("Choose Trade Negotiation or Trade Execution.");
                        return;
                      }
                      if (!dealId) {
                        toast.error("Choose the trade.");
                        return;
                      }
                      const result = await saveStudioAction({ id: live.id, section, dealId, version: versionN });
                      if (!result.ok) {
                        if (result.needsReplace) setNeedsReplace(true);
                        toast.error(result.message);
                        return;
                      }
                      setLive(result.session);
                      setSaveOpen(false);
                      toast.success(result.message);
                      router.push(result.href);
                    })
                  }
                >
                  Send v{versionN}
                </button>
              )}
            </div>
            {live.saved?.href ? (
              <p className="mt-3 text-[12.5px] text-mid">
                Saved document: <Link href={live.saved.href} className="font-semibold text-[#1f7a4d]">Open the trade</Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
