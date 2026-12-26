"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { openStudioAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { clock } from "@/lib/trade-book/cargo";
import { STATUS_LABEL, TERM_LABEL, type BookComparison, type BookDocument, type BookTrade, type BookVersion } from "@/lib/trade-book/types";

function kindLabel(kind: BookVersion["kind"]) {
  if (kind === "aquifert_converted" || kind === "aquifert_edited") return "Aquifert copy";
  if (kind === "signed") return "Signed copy";
  if (kind === "buyer_raw") return "Buyer original";
  if (kind === "supplier_raw") return "Supplier original";
  return "Uploaded by Aquifert";
}

function kindClass(kind: BookVersion["kind"]) {
  if (kind === "aquifert_edited") return "edited";
  if (kind === "buyer_raw") return "buyer";
  if (kind === "supplier_raw") return "supplier";
  return "aquifert";
}

function statusTone(status: string) {
  if (["verified", "converted", "ready_to_send", "sent", "signed", "signed_by_buyer"].includes(status)) return "ok";
  if (status === "requested" || status === "awaiting_signature") return "wait";
  if (status === "received" || status === "ready_to_sign") return "warn";
  if (status === "discrepancy") return "bad";
  return "";
}

export function DocumentDetails({ trade, doc, versions, comparisons }: { trade: BookTrade; doc: BookDocument; versions: BookVersion[]; comparisons: BookComparison[] }) {
  const router = useRouter();
  const originals = versions.filter((row) => row.kind !== "aquifert_converted" && row.kind !== "aquifert_edited");
  const copies = versions.filter((row) => row.kind === "aquifert_converted" || row.kind === "aquifert_edited");
  const [originalId, setOriginalId] = useState(doc.currentOriginalVersionId || originals.at(-1)?.id || "");
  const [copyId, setCopyId] = useState(doc.currentAquifertVersionId || copies.at(-1)?.id || "");
  const [mode, setMode] = useState<"both" | "original" | "copy">("both");
  const [pending, start] = useTransition();
  const original = versions.find((row) => row.id === originalId);
  const copy = versions.find((row) => row.id === copyId);
  const differs = comparisons.filter((row) => row.versionId === original?.id && !row.match);
  const href = `/admin/desk/execution/${encodeURIComponent(trade.ref)}`;
  const party = doc.counterparty === "buyer" ? trade.buyer : trade.supplier;
  const originLabel = doc.counterparty === "buyer" ? "Buyer original" : "Supplier original";
  const summary = copy
    ? `Aquifert copy v${copy.versionNo} was made ${clock(copy.createdAt)}${original ? ` from original v${original.versionNo}` : ""}.`
    : original
      ? `${originLabel} v${original.versionNo} was received ${clock(original.createdAt)}.`
      : "No file has been stored for this document yet.";

  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb"><Link href="/admin/desk/execution">Trade execution</Link> / <Link href={href}>{trade.ref}</Link> / <b>{doc.name}</b></p>
          <p className="tb-muted" style={{ marginTop: 10 }}>Document details · {doc.counterparty === "buyer" ? "Buyer" : "Supplier"}: {party.company}{party.contact ? ` · ${party.contact}` : ""}</p>
          <div className="tb-title-row" style={{ marginTop: 4 }}>
            <h1>{doc.name}</h1>
            <span className={`tb-stage ${statusTone(doc.status)}`}>{STATUS_LABEL[doc.status]}</span>
          </div>
          <p className="tb-meta">{summary}</p>
        </div>
        <div className="tb-actions">
          <Link className="tb-btn" href={href}>Back to workspace</Link>
          <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => {
            const result = await openStudioAction(doc.id, trade.ref);
            if (!result.ok) toast.error(result.message);
            else router.push(result.href);
          })}>Edit in Document Studio</button>
          <Link className="tb-btn primary" href={`${href}/send?party=${doc.clientAudience}`}>Send</Link>
        </div>
      </div>
      <div className="tb-pagehead">
        <div className="tb-seg" role="tablist" aria-label="Document view">
          <button type="button" aria-pressed={mode === "both"} onClick={() => setMode("both")}>Side by side</button>
          <button type="button" aria-pressed={mode === "original"} onClick={() => setMode("original")}>{originLabel}</button>
          <button type="button" aria-pressed={mode === "copy"} onClick={() => setMode("copy")}>Aquifert copy</button>
        </div>
      </div>
      <div className="tb-split" style={{ gridTemplateColumns: mode === "both" ? undefined : "1fr" }}>
        {mode !== "copy" ? (
          <section className="tb-card">
            <div className="tb-panehead">
              <div>
                <p className={`tb-kicker ${doc.counterparty}`}>{originLabel}</p>
                {original ? <p className="tb-muted" style={{ marginTop: 6 }}>{original.fileName} · received {clock(original.createdAt)}</p> : <p className="tb-muted" style={{ marginTop: 6 }}>Waiting for the original file.</p>}
              </div>
              <div className="tb-panetools">
                {originals.length ? (
                  <select className="tb-version" aria-label="Original version" value={originalId} onChange={(event) => setOriginalId(event.target.value)}>
                    {originals.map((version) => <option key={version.id} value={version.id}>v{version.versionNo}{version.id === doc.currentOriginalVersionId ? " · current" : ""}</option>)}
                  </select>
                ) : null}
                {original ? (
                  <>
                    <a className="tb-btn" href={`/admin/desk/execution/file/${original.id}`}>Open full size</a>
                    <a className="tb-btn" href={`/admin/desk/execution/file/${original.id}?download=1`}><Download size={15} /> Download</a>
                  </>
                ) : null}
              </div>
            </div>
            {differs.map((row) => <p key={row.term} className="tb-diff" style={{ marginTop: 8, padding: "8px 10px", borderRadius: 10 }}>{TERM_LABEL[row.term]} differs: {row.documentValue}</p>)}
            <div className="tb-preview">
              {original ? <iframe title="Original file" src={`/admin/desk/execution/file/${original.id}`} /> : (
                <div className="tb-blank">
                  <div className="tb-blank-icon"><FileText size={22} /></div>
                  <h3>No original file yet</h3>
                  <p className="tb-muted">The original appears here once it is uploaded or received through the secure link.</p>
                </div>
              )}
            </div>
          </section>
        ) : null}
        {mode !== "original" ? (
          <section className={copy ? "tb-card tb-copy" : "tb-card"}>
            <div className="tb-panehead">
              <div>
                <p className="tb-kicker">Aquifert copy</p>
                {copy ? <p className="tb-muted" style={{ marginTop: 6 }}>{copy.fileName} · made {clock(copy.createdAt)}</p> : <p className="tb-muted" style={{ marginTop: 6 }}>Not converted yet.</p>}
              </div>
              <div className="tb-panetools">
                {copies.length ? (
                  <select className="tb-version" aria-label="Aquifert version" value={copyId} onChange={(event) => setCopyId(event.target.value)}>
                    {copies.map((version) => <option key={version.id} value={version.id}>v{version.versionNo}{version.id === doc.currentAquifertVersionId ? " · current" : ""}</option>)}
                  </select>
                ) : null}
                {copy ? (
                  <>
                    <a className="tb-btn" href={`/admin/desk/execution/file/${copy.id}`}>Open full size</a>
                    <a className="tb-btn" href={`/admin/desk/execution/file/${copy.id}?download=1`}><Download size={15} /> Download</a>
                  </>
                ) : (
                  <button type="button" className="tb-btn teal" disabled={pending} onClick={() => start(async () => {
                    const result = await openStudioAction(doc.id, trade.ref);
                    if (!result.ok) toast.error(result.message);
                    else router.push(result.href);
                  })}>Convert in Studio</button>
                )}
              </div>
            </div>
            <div className="tb-preview">
              {copy ? <iframe title="Aquifert copy" src={`/admin/desk/execution/file/${copy.id}`} /> : (
                <div className="tb-blank">
                  <div className="tb-blank-icon"><FileText size={22} /></div>
                  <h3>No Aquifert copy yet</h3>
                  <p className="tb-muted">Convert the original in Document Studio to create the Aquifert copy.</p>
                </div>
              )}
            </div>
          </section>
        ) : null}
      </div>
      <section className="tb-card" style={{ marginTop: 16, padding: 0 }}>
        <div className="tb-cardhead" style={{ padding: "16px 18px 0" }}><h2>All versions of this document</h2></div>
        {versions.length ? (
          <div className="tb-scroll">
            <table className="tb-table fit">
              <thead><tr><th>Version</th><th>File</th><th>Received or made</th><th>Actions</th></tr></thead>
              <tbody>
                {[...versions].reverse().map((version) => (
                  <tr key={version.id}>
                    <td>
                      <strong>{kindLabel(version.kind)} v{version.versionNo}</strong>
                      <div style={{ marginTop: 4 }}><span className={`tb-badge ${kindClass(version.kind)}`}>{kindLabel(version.kind)}</span></div>
                    </td>
                    <td>{version.fileName}</td>
                    <td>{clock(version.createdAt)}</td>
                    <td>
                      <div className="tb-rowactions">
                        <a className="tb-btn" href={`/admin/desk/execution/file/${version.id}`}>View</a>
                        <a className="tb-btn" href={`/admin/desk/execution/file/${version.id}?download=1`}>Download</a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="tb-blank" style={{ paddingBottom: 24 }}>
            <div className="tb-blank-icon"><FileText size={22} /></div>
            <h3>No versions yet</h3>
            <p className="tb-muted">Uploads, conversions and signed copies will be listed here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
