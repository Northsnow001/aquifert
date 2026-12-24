"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { openStudioAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import type { BookComparison, BookDocument, BookTrade, BookVersion } from "@/lib/trade-book/types";
import { TERM_LABEL } from "@/lib/trade-book/types";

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

  return (
    <div className="tb">
      <div className="tb-top">
        <div>
          <p className="tb-crumb">Trade execution / {trade.ref} / {doc.name}</p>
          <h1>{doc.name}</h1>
        </div>
        <div className="tb-actions">
          <Link className="tb-btn" href={href}>Back to workspace</Link>
          <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => {
            const result = await openStudioAction(doc.id, trade.ref);
            if (!result.ok) toast.error(result.message);
            else router.push(result.href);
          })}>Edit in Document Studio</button>
          <Link className="tb-btn teal" href={`${href}/send?party=${doc.clientAudience}`}>Send</Link>
        </div>
      </div>
      <div className="tb-tabs">
        <button type="button" className="tb-btn" aria-pressed={mode === "both"} onClick={() => setMode("both")}>Side by side</button>
        <button type="button" className="tb-btn" aria-pressed={mode === "original"} onClick={() => setMode("original")}>{doc.counterparty === "buyer" ? "Buyer original" : "Supplier original"}</button>
        <button type="button" className="tb-btn" aria-pressed={mode === "copy"} onClick={() => setMode("copy")}>Aquifert copy</button>
      </div>
      <div className="tb-split" style={{ marginTop: 16, gridTemplateColumns: mode === "both" ? "1fr 1fr" : "1fr" }}>
        {mode !== "copy" ? (
          <section className="tb-card">
            <label className="tb-field">Original version
              <select value={originalId} onChange={(event) => setOriginalId(event.target.value)}>
                {originals.map((version) => <option key={version.id} value={version.id}>v{version.versionNo} {version.fileName}</option>)}
              </select>
            </label>
            {differs.map((row) => <p key={row.term} className="tb-diff">{TERM_LABEL[row.term]} differs: {row.documentValue}</p>)}
            {original ? <iframe title="Original file" src={`/admin/desk/execution/file/${original.id}`} style={{ width: "100%", height: 480, border: "1px solid #e4e7e3" }} /> : <p>No original file yet.</p>}
            {original ? <p><a href={`/admin/desk/execution/file/${original.id}`}>Open full size</a> · <a href={`/admin/desk/execution/file/${original.id}?download=1`}>Download</a></p> : null}
          </section>
        ) : null}
        {mode !== "original" ? (
          <section className="tb-card">
            <label className="tb-field">Aquifert version
              <select value={copyId} onChange={(event) => setCopyId(event.target.value)}>
                {copies.map((version) => <option key={version.id} value={version.id}>v{version.versionNo} {version.fileName}</option>)}
              </select>
            </label>
            {copy ? <iframe title="Aquifert copy" src={`/admin/desk/execution/file/${copy.id}`} style={{ width: "100%", height: 480, border: "1px solid #e4e7e3" }} /> : <p>Not converted yet.</p>}
            {copy ? <p><a href={`/admin/desk/execution/file/${copy.id}`}>Open full size</a> · <a href={`/admin/desk/execution/file/${copy.id}?download=1`}>Download</a></p> : null}
          </section>
        ) : null}
      </div>
      <section className="tb-card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>All versions</h2>
        <table className="tb-table">
          <thead><tr><th>Version</th><th>File</th><th>Received or made</th><th></th></tr></thead>
          <tbody>
            {versions.map((version) => (
              <tr key={version.id}>
                <td>v{version.versionNo} {version.kind.replaceAll("_", " ")}</td>
                <td className="tb-ellipsis">{version.fileName}</td>
                <td>{new Date(version.createdAt).toLocaleString("en-GB")}</td>
                <td><a href={`/admin/desk/execution/file/${version.id}`}>View</a> · <a href={`/admin/desk/execution/file/${version.id}?download=1`}>Download</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
