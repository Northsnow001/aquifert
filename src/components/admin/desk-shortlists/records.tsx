"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { convertTradeDocumentAction, createTradeDocumentAction, requestTradeDocumentAction, sendTradeDocumentAction, setBuyerDocumentVisibleAction, uploadTradeDocumentAction } from "@/app/admin/(console)/desk/actions";
import { buyerShareBlock, buyerShown } from "@/lib/desk-hitl/buyer-share";
import { documentThread, threadLabel } from "@/lib/desk-hitl/doc-thread";
import { auditRows, peopleOnTrade, tradeFiles, whenLondon, withDeskActivity, type TradeFile } from "@/components/admin/desk-shortlists/present";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export function DocumentsTab({ deal }: { deal: DeskDeal }) {
  const router = useRouter();
  const files = tradeFiles(deal).map((file) => withDeskActivity(deal, file));
  const [filter, setFilter] = useState<"All" | "Buyer" | "Supplier" | "Certificates">("All");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [party, setParty] = useState<"buyer" | "supplier">("supplier");
  const [pending, start] = useTransition();
  const rows = files.filter((file) => filter === "All" || file.group === filter);
  const downloadable = files.filter((file) => file.href);
  const create = () => {
    const name = title.trim();
    if (name.length < 2) { toast.error("Name the document."); return; }
    start(async () => {
      const result = await createTradeDocumentAction({ id: deal.id, title: name, party });
      if (!result.ok) { toast.error(result.message); return; }
      setTitle("");
      setCreating(false);
      toast.success("Document added. Open it to request or send it.");
      router.refresh();
    });
  };
  return (
    <section className="ds-card">
      <div className="ds-search">
        <div className="ds-tabs">{(["All", "Buyer", "Supplier", "Certificates"] as const).map((item) => <button key={item} type="button" className="ds-tab" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
        <div className="ds-doc-tools-end">
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => {
            if (!downloadable.length) { toast.error("No files on this trade yet."); return; }
            for (const file of downloadable) window.open(file.href!, "_blank", "noopener");
          }}>Download all</button>
          <button type="button" className="ds-btn" onClick={() => setCreating(true)}>Create a document</button>
        </div>
      </div>
      {creating ? (
        <div className="ds-mail-dialog" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setCreating(false); }}>
          <section className="ds-mail-card" role="dialog" aria-modal="true" aria-labelledby="create-doc-title">
            <h2 id="create-doc-title">Create a document</h2>
            <p className="ds-mail-to">Name it, then request it from the buyer or the supplier. The email includes the upload page, and the file they send appears on this row.</p>
            <label className="ds-field">Document name<input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Phytosanitary certificate" /></label>
            <div className="ds-doc-mail" style={{ marginTop: 14 }}>
              <span>From</span>
              <div className="ds-doc-pair">
                <button type="button" className="ds-doc-chip" aria-pressed={party === "buyer"} onClick={() => setParty("buyer")}>Buyer</button>
                <button type="button" className="ds-doc-chip" aria-pressed={party === "supplier"} onClick={() => setParty("supplier")}>Supplier</button>
              </div>
            </div>
            <div className="ds-mail-actions">
              <button type="button" className="ds-btn ds-btn-ghost" disabled={pending} onClick={() => setCreating(false)}>Cancel</button>
              <button type="button" className="ds-btn" disabled={pending || title.trim().length < 2} onClick={create}>{pending ? "Adding…" : "Add document"}</button>
            </div>
          </section>
        </div>
      ) : null}
      <div className="ds-table-wrap">
        <table>
          <thead><tr><th>DOCUMENT</th><th>REFERENCE</th><th>PARTY</th><th>DIRECTION</th><th>STATUS</th><th className="ds-show">SHOW</th><th>LAST ACTIVITY</th><th /></tr></thead>
          <tbody>
            {rows.map((file) => <FileRow key={file.id} deal={deal} file={file} />)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const BUYER_PRICE = new Set(["firm_offer", "proforma", "sales_contract", "commercial_invoice"]);
const SUPPLIER_COST = new Set(["purchase_order", "purchase_contract", "documentary_instructions"]);
const CONVERTIBLE = new Set(["coa", "tds", "proforma", "purchase_order", "commercial_invoice", "packing_list", "coo", "sgs", "bl", "sales_contract", "documentary_instructions"]);
const AQ_TEMPLATE = new Set(["coa", "tds", "proforma", "purchase_order", "commercial_invoice", "packing_list"]);

function canConvert(deal: DeskDeal, file: TradeFile) {
  if (!CONVERTIBLE.has(file.id)) return false;
  if (deal.manualFiles?.some((item) => item.docId === file.id)) return true;
  if (file.id !== "coa" && file.id !== "tds") return false;
  const offer = selectedOffer(deal);
  return Boolean(offer?.documents?.[file.id] || offer?.qualityAnswers?.[file.id]);
}

function partyOf(deal: DeskDeal, party: "buyer" | "supplier") {
  if (party === "buyer") {
    return { email: deal.buyerEmail?.trim() || "", name: deal.buyerName || deal.buyerCompany || "Buyer" };
  }
  const offer = selectedOffer(deal);
  return { email: offer?.supplierEmail?.trim() || "", name: offer?.supplierName || "Supplier" };
}

function letterFor(deal: DeskDeal, file: TradeFile, kind: "request" | "send") {
  const reference = displayRfqCode(deal.requestId);
  const product = deal.product || "this trade";
  const named = deal.product ? `${product}, specification ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}` : product;
  if (kind === "request") {
    return {
      subject: `Please send ${file.title} · ${reference}`,
      body: `Please send the ${file.title} for ${named} (${reference}). Use the upload page in this email.`,
    };
  }
  return {
    subject: `${file.title} · ${reference}`,
    body: `Please find the ${file.title} for ${named} (${reference}).`,
  };
}

function FileRow({ deal, file }: { deal: DeskDeal; file: TradeFile & { sentAt?: string | null } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ kind: "request" | "send"; party: "buyer" | "supplier"; subject: string; body: string; step: "edit" | "warn" } | null>(null);
  const thread = documentThread(deal, file.id);
  const upload = (chosen: File | undefined) => {
    if (!chosen) return;
    const body = new FormData();
    body.set("id", deal.id);
    body.set("docId", file.id);
    body.set("file", chosen);
    start(async () => {
      const result = await uploadTradeDocumentAction(body);
      if (!result.ok) { toast.error(result.message); return; }
      toast.success("Document uploaded.");
      router.refresh();
    });
  };
  const openMail = (kind: "request" | "send", party: "buyer" | "supplier") => {
    if (kind === "send" && party === "supplier" && BUYER_PRICE.has(file.id)) {
      toast.error("That document shows the buyer price, so it stays with the buyer.");
      return;
    }
    if (kind === "send" && party === "buyer" && SUPPLIER_COST.has(file.id)) {
      toast.error("That document shows the supplier cost, so it stays with the supplier.");
      return;
    }
    const who = partyOf(deal, party);
    if (!who.email.includes("@")) {
      toast.error(party === "buyer" ? "Add the buyer email on this trade first." : "Add the supplier email on the chosen quote first.");
      return;
    }
    const letter = letterFor(deal, file, kind);
    setDraft({ kind, party, subject: letter.subject, body: letter.body, step: "edit" });
  };
  const sendDraft = () => {
    if (!draft) return;
    const current = draft;
    start(async () => {
      const result = current.kind === "request"
        ? await requestTradeDocumentAction({ id: deal.id, docId: file.id, title: file.title, party: current.party, subject: current.subject, body: current.body })
        : await sendTradeDocumentAction({ id: deal.id, docId: file.id, title: file.title, party: current.party, subject: current.subject, body: current.body });
      if (!result.ok) { toast.error(result.message); return; }
      setDraft(null);
      toast.success(result.message);
      router.refresh();
    });
  };
  const who = draft ? partyOf(deal, draft.party) : null;
  return (
    <>
    <tr>
      <td>
        <button type="button" className="ds-doc-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          <span aria-hidden="true">{open ? "▾" : "▸"}</span>
          <span><strong>{file.title}</strong><span>{file.group}</span></span>
        </button>
      </td>
      <td className="ds-mono">{file.reference}</td>
      <td>{file.party}</td>
      <td>{file.direction}</td>
      <td>{file.status}</td>
      <td className="ds-show">
        <input
          type="checkbox"
          checked={buyerShown(deal, file.id)}
          disabled={pending}
          aria-label={`Show ${file.title} to the buyer`}
          title={buyerShareBlock(deal, file.id) || "Shown on the buyer's documents"}
          onChange={() => {
            const next = !buyerShown(deal, file.id);
            const block = next ? buyerShareBlock(deal, file.id) : "";
            if (block) { toast.error(block); return; }
            start(async () => {
              const result = await setBuyerDocumentVisibleAction({ id: deal.id, docId: file.id, visible: next });
              if (!result.ok) { toast.error(result.message); return; }
              toast.success(result.message);
              router.refresh();
            });
          }}
        />
      </td>
      <td>
        {file.at ? whenLondon(file.at) : "—"}
        {file.sentAt && file.sentAt !== file.at ? <div className="ds-doc-sent">Sent {whenLondon(file.sentAt)}</div> : null}
      </td>
      <td>
        <div className="ds-doc-actions">
          <div className="ds-doc-tools">
            {file.href ? <a className="ds-doc-chip" href={file.href} target="_blank" rel="noreferrer">View</a> : null}
            {deal.aquifertCopies?.some((item) => item.docId === file.id) ? <a className="ds-doc-chip" href={`/admin/desk/${deal.id}/aquifert-copy/${encodeURIComponent(file.id)}?download=1`}>Download</a> : null}
            {deal.aquifertCopies?.some((item) => item.docId === file.id) ? <a className="ds-doc-chip" href={`/admin/desk/${deal.id}/aquifert-copy/${encodeURIComponent(file.id)}`} target="_blank" rel="noreferrer">Aquifert copy</a> : null}
            {AQ_TEMPLATE.has(file.id) || canConvert(deal, file) ? <button type="button" className="ds-doc-chip" disabled={pending} onClick={() => {
              if (!canConvert(deal, file)) {
                toast.error("Request this from the supplier. When their upload is on this row, convert it to the Aquifert template.");
                return;
              }
              start(async () => {
                const result = await convertTradeDocumentAction({ id: deal.id, docId: file.id });
                if (!result.ok) { toast.error(result.message); return; }
                toast.success(result.message);
                router.refresh();
              });
            }}>{pending ? "Converting…" : AQ_TEMPLATE.has(file.id) ? "AQ template" : "Convert"}</button> : null}
            <label className="ds-doc-chip" style={{ cursor: pending ? "wait" : "pointer" }}>
              Upload
              <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" disabled={pending} hidden onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ""; }} />
            </label>
            <button type="button" className="ds-doc-chip" onClick={() => setOpen((value) => !value)}>{open ? "Hide thread" : "Thread"}</button>
          </div>
          <div className="ds-doc-mail">
            <span>Request</span>
            <div className="ds-doc-pair">
              <button type="button" className="ds-doc-chip" disabled={pending} onClick={() => openMail("request", "buyer")}>Buyer</button>
              <button type="button" className="ds-doc-chip" disabled={pending} onClick={() => openMail("request", "supplier")}>Supplier</button>
            </div>
          </div>
          <div className="ds-doc-mail">
            <span>Send</span>
            <div className="ds-doc-pair">
              <button type="button" className="ds-doc-chip" disabled={pending} onClick={() => openMail("send", "buyer")}>Buyer</button>
              <button type="button" className="ds-doc-chip" disabled={pending} onClick={() => openMail("send", "supplier")}>Supplier</button>
            </div>
          </div>
        </div>
        {draft && who ? (
          <div className="ds-mail-dialog" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setDraft(null); }}>
            <section className="ds-mail-card" role="dialog" aria-modal="true" aria-labelledby={`mail-${file.id}`}>
              <h2 id={`mail-${file.id}`}>{draft.kind === "request" ? "Request" : "Send"} {file.title}</h2>
              <p className="ds-mail-to">To the {draft.party}: {who.name} · {who.email}</p>
              {draft.step === "edit" ? (
                <>
                  <label className="ds-field">Subject<input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} /></label>
                  <label className="ds-field">Message<textarea rows={7} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></label>
                  {draft.kind === "send" ? <p className="ds-mail-note">The document is attached to this email.</p> : <p className="ds-mail-note">This email includes an upload page. The file they send appears on this document row.</p>}
                  <div className="ds-mail-actions">
                    <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setDraft(null)}>Cancel</button>
                    <button type="button" className="ds-btn" disabled={!draft.subject.trim() || !draft.body.trim()} onClick={() => setDraft({ ...draft, step: "warn" })}>Review before sending</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="ds-mail-preview">
                    <strong>{draft.subject}</strong>
                    <p>{draft.body}</p>
                  </div>
                  {draft.kind === "request" ? <p className="ds-mail-note">An upload button is added to this email. Their file shows on this row.</p> : null}
                  <p className="ds-mail-warn">This email will be sent to {who.email}. Accept to send it now. It cannot be taken back.</p>
                  <div className="ds-mail-actions">
                    <button type="button" className="ds-btn ds-btn-ghost" disabled={pending} onClick={() => setDraft({ ...draft, step: "edit" })}>Go back</button>
                    <button type="button" className="ds-btn" disabled={pending} onClick={sendDraft}>{pending ? "Sending…" : `Send to ${draft.party}`}</button>
                  </div>
                </>
              )}
            </section>
          </div>
        ) : null}
      </td>
    </tr>
    {open ? (
    <tr className="ds-doc-detail">
      <td colSpan={8}>
        <div className="ds-doc-panel">
          {thread.length ? (
            <ol className="ds-doc-thread">
              {thread.map((line) => (
                <li key={line.id}>
                  <div>
                    <strong>{threadLabel(line)}</strong>
                    <time dateTime={line.at}>{whenLondon(line.at)}</time>
                  </div>
                  {line.to ? <p className="ds-doc-who">{line.kind === "reply" ? "From" : "To"} {line.to}</p> : null}
                  {line.subject ? <p className="ds-doc-subject">{line.subject}</p> : null}
                  {line.body ? <p className="ds-doc-body">{line.body}</p> : null}
                </li>
              ))}
            </ol>
          ) : <p className="ds-doc-empty">Nothing has been requested or sent yet. A reply from the buyer or supplier will appear here.</p>}
          {AQ_TEMPLATE.has(file.id) && !canConvert(deal, file) ? <p className="ds-doc-empty">Request this from the supplier. When their upload is on this row, use AQ template.</p> : null}
        </div>
      </td>
    </tr>
    ) : null}
    </>
  );
}

const PHASE_LABEL = { 1: "Enquiry", 2: "Firm offer", 3: "Execution" } as const;

function londonDay(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(date);
}

function londonClock(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(date);
}

export function HistoryTab({ deal }: { deal: DeskDeal }) {
  const rows = auditRows(deal);
  const people = peopleOnTrade(deal);
  const days: { label: string; items: typeof rows }[] = [];
  for (const row of rows) {
    const label = londonDay(row.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.items.push(row);
    else days.push({ label, items: [row] });
  }
  const download = () => {
    const header = ["time", "phase", "channel", "who", "what", "detail"];
    const body = rows.map((row) => [row.at, PHASE_LABEL[row.phase], row.channel, row.actor, row.what, row.detail]);
    const csv = [header, ...body].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${deal.requestId}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  let seenPhase = 0;
  return (
    <div className="ds-split">
      <section className="ds-card ds-audit">
        <div className="ds-head">
          <div>
            <h2>History</h2>
            <p className="ds-audit-lead">Oldest first, in London time.</p>
          </div>
          <p className="ds-audit-count">{rows.length === 1 ? "1 event" : `${rows.length} events`}</p>
        </div>
        {rows.length === 0 ? <p className="ds-audit-empty">No history on this trade yet.</p> : days.map((day) => (
          <section key={day.label} className="ds-audit-day">
            <h3>{day.label}</h3>
            <ol className="ds-timeline">
              {day.items.map((row) => {
                const phase = seenPhase === row.phase ? null : PHASE_LABEL[row.phase];
                seenPhase = row.phase;
                const titled = row.what !== "Message" && row.what !== "System note" && row.what !== "Supplier message";
                return (
                  <li key={row.id} data-channel={row.channel}>
                    <time dateTime={row.at}>{londonClock(row.at)}</time>
                    <div className="ds-timeline-rail" aria-hidden="true"><i /></div>
                    <article className="ds-timeline-card">
                      {phase ? <p className="ds-audit-phase">{phase}</p> : null}
                      <p className="ds-timeline-meta">
                        <span className="ds-audit-chip">{row.channel}</span>
                        <span>{row.actor}</span>
                        {titled ? <span className="ds-audit-what">{row.what}</span> : null}
                      </p>
                      <p className="ds-timeline-body">{row.detail}</p>
                    </article>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </section>
      <aside className="ds-card ds-people">
        <h2>People</h2>
        <ul>
          {people.map((person) => (
            <li key={`${person.role}-${person.name}`}>
              <strong>{person.name}</strong>
              <span>{person.role}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="ds-btn" onClick={download}>Download audit log</button>
      </aside>
    </div>
  );
}
