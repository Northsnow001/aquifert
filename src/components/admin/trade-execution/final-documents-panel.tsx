"use client";

import { cancelFinalCertificatesAction, requestFinalCertificatesAction, saveCertificateAction } from "@/app/admin/(console)/desk/execution/actions";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { finalAnswer, finalDocumentStatus } from "@/lib/trade-execution/final-documents";
import type { CertificateRow } from "@/lib/trade-execution/persist";

export function FinalDocumentsPanel({
  deal,
  certs,
  run,
}: {
  deal: DeskDeal;
  certs: CertificateRow[];
  run: (work: () => Promise<{ ok: boolean; message?: string }>) => void;
}) {
  const offer = selectedOffer(deal);
  const coa = finalAnswer(offer, "final_coa");
  const tds = finalAnswer(offer, "final_tds");
  const coaRow = certs.find((row) => row.cert_type === "FINAL_COA");
  const tdsRow = certs.find((row) => row.cert_type === "FINAL_TDS");
  const converted = coaRow?.state === "approved" && tdsRow?.state === "approved";
  const sent = Boolean(deal.buyerVisible?.final_coa && deal.buyerVisible?.final_tds);
  const status = finalDocumentStatus({
    request: offer?.finalQualityRequest,
    cancelled: Boolean(offer?.finalQualityCancelledAt),
    coa,
    tds,
    converted,
    sent,
  });
  const requested = Boolean(offer?.finalQualityRequest);

  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-teal-700">Final documents</p>
      <h2 className="mt-1 text-lg font-bold text-navy-900">Final TDS and Final COA</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-2">
        These are a second set, separate from the Typical TDS and Typical COA asked for during Trade Negotiation. The supplier uploads them on one link. The buyer only receives the Aquifert copies.
      </p>
      <p className="mt-3 text-sm font-semibold text-navy-900">Status: {status}</p>
      <ul className="mt-3 grid gap-2 text-sm text-ink-2 sm:grid-cols-2">
        <li>Final COA: {coa ? `Supplier file received · ${coaRow?.state === "approved" ? "Aquifert copy approved" : "Aquifert copy waiting for review"}` : "Not uploaded"}</li>
        <li>Final TDS: {tds ? `Supplier file received · ${tdsRow?.state === "approved" ? "Aquifert copy approved" : "Aquifert copy waiting for review"}` : "Not uploaded"}</li>
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {!requested ? (
          <button type="button" className="rounded-xl bg-navy-800 px-4 py-2 text-sm font-bold text-white" onClick={() => run(() => requestFinalCertificatesAction(deal.id))}>
            Request Final TDS and Final COA
          </button>
        ) : (
          <>
            <button type="button" className="rounded-xl bg-navy-800 px-4 py-2 text-sm font-bold text-white" onClick={() => run(() => requestFinalCertificatesAction(deal.id, true))}>
              Send the same link again
            </button>
            <button type="button" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-900" onClick={() => run(() => cancelFinalCertificatesAction(deal.id))}>
              Cancel request
            </button>
          </>
        )}
        {offer && coa ? (
          <a className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-900 no-underline" href={`/admin/desk/${deal.id}/supply-file/${offer.id}/final_coa?brand=aquifert`} target="_blank" rel="noreferrer">
            Open Aquifert Final COA
          </a>
        ) : null}
        {offer && tds ? (
          <a className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-900 no-underline" href={`/admin/desk/${deal.id}/supply-file/${offer.id}/final_tds?brand=aquifert`} target="_blank" rel="noreferrer">
            Open Aquifert Final TDS
          </a>
        ) : null}
        {coa && coaRow?.state !== "approved" ? (
          <button type="button" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-900" onClick={() => run(() => saveCertificateAction({ id: deal.id, type: "FINAL_COA", state: "approved", rulesJson: "[]" }))}>
            Approve Final COA for the buyer
          </button>
        ) : null}
        {tds && tdsRow?.state !== "approved" ? (
          <button type="button" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-900" onClick={() => run(() => saveCertificateAction({ id: deal.id, type: "FINAL_TDS", state: "approved", rulesJson: "[]" }))}>
            Approve Final TDS for the buyer
          </button>
        ) : null}
      </div>
      <p className="mt-3 text-xs text-ink-muted">Send the approved Aquifert copies from the Send tab. Typical TDS and Typical COA are not attached to this request.</p>
    </section>
  );
}
