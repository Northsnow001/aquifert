"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminUploadAction, compareAction, flagAction, openStudioAction, saveEditsAction, setCurrentAction, verifyAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { firmOfferTerms } from "@/lib/trade-book/compare";
import { TERM_LABEL, type BookComparison, type BookDocument, type BookTrade, type BookVersion, type TermFields, type TermKey } from "@/lib/trade-book/types";

export function CompareDocument({ trade, doc, versions, comparisons }: { trade: BookTrade; doc: BookDocument; versions: BookVersion[]; comparisons: BookComparison[] }) {
  const router = useRouter();
  const current = versions.find((row) => row.id === doc.currentOriginalVersionId) ?? versions.at(-1);
  const rows = comparisons.filter((row) => row.versionId === current?.id);
  const offer = firmOfferTerms(trade, doc.counterparty);
  const [edits, setEdits] = useState<TermFields>({});
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const differs = rows.filter((row) => !row.match).length;
  const href = `/admin/desk/execution/${encodeURIComponent(trade.ref)}`;

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / {doc.name}</p>
      <div className="tb-top">
        <h1>Compare vs firm offer</h1>
        <Link className="tb-btn" href={href}>Back to workspace</Link>
      </div>
      <div className="tb-split">
        <section className="tb-card">
          <h2 style={{ marginTop: 0 }}>Versions</h2>
          {versions.map((version) => (
            <p key={version.id}>
              v{version.versionNo} {version.kind.replaceAll("_", " ")} {version.id === doc.currentOriginalVersionId ? "· CURRENT" : ""}
              {version.id !== doc.currentOriginalVersionId && version.kind !== "aquifert_converted" && version.kind !== "aquifert_edited" ? (
                <button type="button" className="tb-btn" onClick={() => start(async () => { await setCurrentAction(doc.id, version.id, trade.ref); router.refresh(); })}>Set current</button>
              ) : null}
            </p>
          ))}
          <p className="tb-muted">A new upload adds a version. The original stays beside every Aquifert copy.</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            form.set("ref", trade.ref);
            form.set("documentId", doc.id);
            start(async () => {
              const result = await adminUploadAction(form);
              if (!result.ok) toast.error(result.message);
              else router.refresh();
            });
          }}>
            <label className="tb-field">Upload received file<input type="file" name="file" required accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" /></label>
            <button type="submit" className="tb-btn" disabled={pending}>Upload</button>
          </form>
        </section>
        <section className="tb-card">
          <div className="tb-top">
            <h2 style={{ margin: 0 }}>{current ? `v${current.versionNo}` : "No file"}</h2>
            <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => { await compareAction(doc.id); router.refresh(); })}>Refresh comparison</button>
          </div>
          {!differs && rows.length ? <p>All terms in v{current?.versionNo} match the firm offer. Next, open it in Document Studio.</p> : null}
          <table className="tb-table">
            <thead><tr><th>Term</th><th>Firm offer</th><th>In this document</th><th>Match</th></tr></thead>
            <tbody>
              {(rows.length ? rows : (Object.keys(offer) as TermKey[]).map((term) => ({ term, firmOfferValue: offer[term], documentValue: "Not stated", match: false, versionId: "", editedValue: "", editedBy: "" }))).map((row) => (
                <tr key={row.term} className={row.match ? "" : "tb-diff"}>
                  <td>{TERM_LABEL[row.term]}</td>
                  <td>{row.firmOfferValue}</td>
                  <td>
                    {row.match ? row.documentValue : (
                      <>
                        <input value={edits[row.term] ?? row.documentValue} onChange={(event) => setEdits((currentEdits) => ({ ...currentEdits, [row.term]: event.target.value }))} />
                        <button type="button" className="tb-btn" onClick={() => setEdits((currentEdits) => ({ ...currentEdits, [row.term]: row.firmOfferValue }))}>Use firm offer value</button>
                      </>
                    )}
                  </td>
                  <td>{row.match ? "Match" : "Differs"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {Object.keys(edits).length ? (
            <div className="tb-actions">
              <button type="button" className="tb-btn" onClick={() => setEdits({})}>Discard</button>
              <button type="button" className="tb-btn teal" disabled={pending} onClick={() => start(async () => {
                const result = await saveEditsAction(doc.id, edits, trade.ref);
                if (!result.ok) toast.error(result.message);
                else {
                  toast.success("Saved as an edited Aquifert version. The original is unchanged.");
                  setEdits({});
                  router.refresh();
                }
              })}>Save changes</button>
            </div>
          ) : null}
          <label className="tb-field">Note<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
          <div className="tb-actions">
            <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => { await flagAction(doc.id, note, trade.ref); router.refresh(); })}>Flag discrepancy</button>
            <Link className="tb-btn" href={`${href}/request?party=${doc.counterparty}&doc=${doc.id}`}>Request revision</Link>
            <button type="button" className="tb-btn teal" disabled={pending} onClick={() => start(async () => {
              const result = await verifyAction(doc.id, note, trade.ref);
              if (!result.ok) toast.error(result.message);
              else router.refresh();
            })}>Mark verified</button>
            <button type="button" className="tb-btn" disabled={pending || !current} onClick={() => start(async () => {
              const result = await openStudioAction(doc.id, trade.ref);
              if (!result.ok) toast.error(result.message);
              else router.push(result.href);
            })}>Open in Document Studio</button>
          </div>
          {current ? <p><a href={`/admin/desk/execution/file/${current.id}`}>Preview {current.fileName}</a></p> : null}
        </section>
      </div>
    </div>
  );
}
