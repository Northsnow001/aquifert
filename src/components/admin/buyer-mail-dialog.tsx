"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { X } from "lucide-react";
import { prepareBuyerMailAction, previewBuyerMailAction, sendBuyerMailAction, type MailBuyer } from "@/app/admin/(console)/distribute/actions";
import { btnPrimary, btnSecondary, input, label, textarea } from "@/components/admin/ui";
import type { ShareKind } from "@/lib/share-links";

export function BuyerMailDialog({ kind, shareKey, onClose }: { kind: ShareKind; shareKey: string; onClose: () => void }) {
  const [buyers, setBuyers] = useState<MailBuyer[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [subject, setSubject] = useState("aquifert weekly report");
  const [body, setBody] = useState("");
  const [html, setHtml] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [loading, startLoad] = useTransition();
  const [pending, startSend] = useTransition();

  useEffect(() => {
    startLoad(async () => {
      const draft = await prepareBuyerMailAction({ kind, key: shareKey });
      if (!draft.ok) {
        setError(draft.message);
        return;
      }
      setBuyers(draft.buyers);
      setSubject(draft.subject);
      setBody(draft.body);
      const preview = await previewBuyerMailAction({ kind, key: shareKey, subject: draft.subject, body: draft.body });
      if (preview.ok) setHtml(preview.html);
    });
  }, [kind, shareKey]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return buyers;
    return buyers.filter((buyer) => `${buyer.name} ${buyer.company} ${buyer.email}`.toLowerCase().includes(q));
  }, [buyers, query]);

  const allPicked = shown.length > 0 && shown.every((buyer) => picked.has(buyer.id));

  const toggleAll = () => {
    setPicked((current) => {
      const next = new Set(current);
      if (allPicked) shown.forEach((buyer) => next.delete(buyer.id));
      else shown.forEach((buyer) => next.add(buyer.id));
      return next;
    });
  };

  const toggle = (id: string) => {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const refreshPreview = () => {
    setError(null);
    startLoad(async () => {
      const preview = await previewBuyerMailAction({ kind, key: shareKey, subject, body });
      if (!preview.ok) {
        setError(preview.message);
        return;
      }
      setHtml(preview.html);
    });
  };

  const ask = (ids: string[]) => {
    if (!ids.length) {
      setError("Choose at least one buyer.");
      return;
    }
    setError(null);
    setConfirmIds(ids);
  };

  const send = () => {
    if (!confirmIds?.length) return;
    const ids = confirmIds;
    setError(null);
    setNote(null);
    startSend(async () => {
      const result = await sendBuyerMailAction({ kind, key: shareKey, buyerIds: ids, subject, body });
      setConfirmIds(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const failed = result.failed ? ` ${result.failed} could not be sent.` : "";
      const held = result.held ? ` ${result.held} stayed in the outbox.` : "";
      setNote(`Sent to ${result.sent} of ${result.recipients} buyers.${failed}${held}`);
    });
  };

  const confirming = confirmIds ? buyers.filter((buyer) => confirmIds.includes(buyer.id)) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Send buyers via mail">
      <div className="my-4 flex w-full max-w-6xl flex-col gap-4 rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-ink">Send buyers via mail</h2>
            <p className="mt-1 text-[13px] text-mid">The email title is aquifert weekly report. Edit it, choose buyers, then send. Each greeting uses that buyer’s name.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-mid hover:bg-s2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? <p className="rounded-xl bg-[#fdecec] px-3 py-2 text-[13px] text-[#9b2c2c]">{error}</p> : null}
        {note ? <p className="rounded-xl bg-[#e8f7ee] px-3 py-2 text-[13px] text-[#178a4c]">{note}</p> : null}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <input type="checkbox" checked={allPicked} onChange={toggleAll} disabled={!shown.length} />
                Select all{query.trim() ? " shown" : ""} ({picked.size} of {buyers.length})
              </label>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search buyers" aria-label="Search buyers" className={`${input} max-w-[220px]`} />
            </div>
            <ul className="max-h-[420px] overflow-y-auto rounded-xl border border-border">
              {loading && !buyers.length ? <li className="px-3 py-6 text-[13px] text-mid">Loading buyers…</li> : null}
              {!loading && !shown.length ? <li className="px-3 py-6 text-[13px] text-mid">No buyers match.</li> : null}
              {shown.map((buyer) => (
                <li key={buyer.id} className="flex items-center gap-3 border-b border-border px-3 py-2 last:border-0">
                  <input type="checkbox" checked={picked.has(buyer.id)} onChange={() => toggle(buyer.id)} aria-label={`Select ${buyer.name}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{buyer.name}</p>
                    <p className="truncate text-[12px] text-mid">{buyer.company ? `${buyer.company} · ` : ""}{buyer.email}</p>
                  </div>
                  <button type="button" className={btnSecondary} disabled={pending} onClick={() => ask([buyer.id])}>
                    Send
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex min-w-0 flex-col gap-3">
            <label className={label}>
              Email title
              <input value={subject} onChange={(event) => setSubject(event.target.value)} className={`${input} mt-1`} />
            </label>
            <label className={label}>
              Email text
              <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={8} className={`${textarea} mt-1`} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSecondary} disabled={loading} onClick={refreshPreview}>
                {loading ? "Updating…" : "Update preview"}
              </button>
              <button type="button" className={btnPrimary} disabled={pending || picked.size === 0} onClick={() => ask([...picked])}>
                {pending ? "Sending…" : `Send to ${picked.size} ${picked.size === 1 ? "buyer" : "buyers"}`}
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-border bg-s2">
              <p className="border-b border-border px-3 py-2 text-[12px] font-semibold text-mid">Preview · greeting shows “Buyer” here and the real name when sent</p>
              {html ? (
                <iframe title="Email preview" sandbox="" srcDoc={html} className="h-[420px] w-full bg-white" />
              ) : (
                <p className="px-3 py-8 text-[13px] text-mid">{loading ? "Preparing the preview…" : "Update the preview to see the email."}</p>
              )}
            </div>
          </section>
        </div>
        {confirmIds ? (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="mail-confirm-title">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
              <h3 id="mail-confirm-title" className="text-[18px] font-bold text-ink">Send this report?</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-mid">
                <span className="font-semibold text-ink">{subject.trim() || "aquifert weekly report"}</span> will be emailed to {confirming.length === 1 ? "this buyer" : `these ${confirming.length} buyers`}.
              </p>
              <ul className="mt-3 max-h-40 overflow-y-auto rounded-xl border border-border">
                {confirming.slice(0, 8).map((buyer) => (
                  <li key={buyer.id} className="border-b border-border px-3 py-2 last:border-0">
                    <p className="text-[13px] font-semibold text-ink">{buyer.name}</p>
                    <p className="text-[12px] text-mid">{buyer.email}</p>
                  </li>
                ))}
                {confirming.length > 8 ? <li className="px-3 py-2 text-[12px] text-mid">and {confirming.length - 8} more</li> : null}
              </ul>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className={btnSecondary} disabled={pending} onClick={() => setConfirmIds(null)}>Go back</button>
                <button type="button" className={btnPrimary} disabled={pending} onClick={send}>{pending ? "Sending…" : "Send now"}</button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
