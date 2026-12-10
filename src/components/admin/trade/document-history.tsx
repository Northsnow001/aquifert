"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { renameRepositoryDocumentAction, resendBuyerDocumentAction } from "@/app/admin/(console)/trade/actions";
import { formatStamp } from "@/lib/content-types";
import type { HistoryDocument } from "@/lib/trade/document-history";

export function DocumentHistory({
  title,
  rows,
  resendTo,
}: {
  title: string;
  rows: HistoryDocument[];
  resendTo?: string;
}) {
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  return (
    <section className="mb-4 rounded-2xl border border-border bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-[13.5px] text-mid">No documents yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-dim">
                <th className="py-1 pr-3 font-semibold">Document</th>
                <th className="py-1 pr-3 font-semibold">Type</th>
                <th className="py-1 pr-3 font-semibold">Trade</th>
                <th className="py-1 pr-3 font-semibold">Date</th>
                <th className="py-1 font-semibold"> </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const shown = names[row.id] || row.name;
                return (
                <tr key={row.id} className="border-t border-border">
                  <td className="py-2 pr-3">
                    {editing === row.id ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (!row.fileId) return;
                          start(async () => {
                            const result = await renameRepositoryDocumentAction({ fileId: row.fileId!, name: draft });
                            if (!result.ok) { toast.error(result.error); return; }
                            setNames((current) => ({ ...current, [row.id]: draft.trim() }));
                            setEditing("");
                            toast.success("Display name saved.");
                          });
                        }}
                      >
                        <input value={draft} onChange={(event) => setDraft(event.target.value)} className="h-8 w-40 rounded border border-border px-2" aria-label="Display name" />
                        <button type="submit" className="font-semibold text-blue" disabled={pending}>Save</button>
                        <button type="button" className="text-mid" onClick={() => setEditing("")}>Cancel</button>
                      </form>
                    ) : (
                      <>
                        {shown}
                        {row.product ? <span className="block text-[11px] text-dim">{row.product}</span> : null}
                      </>
                    )}
                  </td>
                  <td className="py-2 pr-3">{row.type}</td>
                  <td className="py-2 pr-3">{row.trade}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{row.at ? formatStamp(row.at) : ""}</td>
                  <td className="py-2 whitespace-nowrap">
                    {row.fileId ? (
                      <button type="button" className="font-semibold text-blue" onClick={() => { setEditing(row.id); setDraft(shown); }}>Rename</button>
                    ) : null}
                    {" "}
                    <a href={row.href} target="_blank" rel="noreferrer" className="font-semibold text-blue no-underline">View</a>
                    {" "}
                    <a href={row.href.includes("?") ? `${row.href}&download=1` : `${row.href}?download=1`} className="font-semibold text-blue no-underline">Download</a>
                    {row.resend && resendTo ? (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="font-semibold text-blue"
                          disabled={pending && busyId === row.id}
                          onClick={() => {
                            if (!window.confirm(`Send ${row.name} to ${resendTo}?`)) return;
                            setBusyId(row.id);
                            start(async () => {
                              const result = await resendBuyerDocumentAction({ to: resendTo, filename: row.resend!.filename, storageId: row.resend!.storageId, storedName: row.resend!.storedName, contentType: row.resend!.contentType, dealId: row.resend!.dealId });
                              if (!result.ok) { toast.error(result.error); return; }
                              toast.success(`Sent ${row.name} to ${resendTo}.`);
                            });
                          }}
                        >
                          Send again
                        </button>
                      </>
                    ) : null}
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
