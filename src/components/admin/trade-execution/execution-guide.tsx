"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  confirmGeneratedAction,
  editBuyerPriceAction,
  logPaymentAction,
  markStudioAction,
  recordDocCheckAction,
  recordSupplierKycAction,
  saveLcWordingAction,
  saveSopRecordAction,
  sendSopMailAction,
  setSopStepAction,
  uploadSopFileAction,
} from "@/app/admin/(console)/desk/execution/sop-actions";
import { Button } from "@/components/trade-design/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/trade-design/ui/card";
import { Field, Input, Textarea } from "@/components/trade-design/ui/input";
import { Segmented } from "@/components/trade-design/ui/segmented";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import {
  aquifertHref,
  buyerCalculation,
  dateGap,
  docStatus,
  formatMoney,
  hardGateForStep,
  kycBlocks,
  matchesFilter,
  originalHref,
  paymentDueDate,
  priceSource,
  sopOf,
  SOP_DOCS,
  SOP_STEPS,
  stepStatus,
  supplierCalculation,
  XERO_BLOCKER,
  xeroConnected,
  type SopFilter,
  type SopKyc,
  type SopStatus,
} from "@/lib/trade-execution/sop";

type Compose = { docId: string; party: "buyer" | "supplier"; kind: "request" | "send" };

const STATUS_LABEL: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  complete: "Complete",
  not_applicable: "Not applicable",
  reopened: "Reopened",
  blocked: "Blocked",
  not_requested: "Not requested",
  requested: "Requested",
  received: "Received",
  in_document_studio: "In Document Studio",
  converted: "Converted",
  checked: "Checked",
  sent_to_buyer: "Sent to buyer",
  approved: "Approved",
};

export function ExecutionGuide({ deal, kyc, composeRequest, onComposeHandled }: { deal: DeskDeal; kyc: SopKyc; composeRequest?: { docId: string; action: "Request" | "Send" | "Chase" } | null; onComposeHandled?: () => void }) {
  const router = useRouter();
  const sop = sopOf(deal);
  const [step, setStep] = useState(0);
  const [filter, setFilter] = useState<SopFilter>("all");
  const [reason, setReason] = useState("");
  const [compose, setCompose] = useState<Compose | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (!composeRequest) return;
    const doc = SOP_DOCS.find((item) => item.id === composeRequest.docId);
    const party = composeRequest.action === "Send" ? (doc?.sentTo === "supplier" ? "supplier" : "buyer") : (doc?.requestedFrom === "buyer" ? "buyer" : "supplier");
    setCompose({ docId: composeRequest.docId, party, kind: composeRequest.action === "Send" ? "send" : "request" });
    onComposeHandled?.();
    // The parent clears the request after this open. Re-running on the callback identity would reopen the composer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composeRequest]);
  const offer = selectedOffer(deal);
  const reference = displayRfqCode(deal.requestId);
  const buyerCalc = buyerCalculation(deal);
  const supplierCalc = supplierCalculation(deal);
  const source = priceSource(deal);
  const due = paymentDueDate(sop.clearance?.blDate || "", deal.execution?.paymentTerms || deal.firmOffer?.order.payment_terms || "");
  const gap = dateGap(sop.clearance?.expectedDate || "", sop.clearance?.blDate || "");
  const missingKyc = kycBlocks(kyc);
  const gate = hardGateForStep(step, deal, kyc);
  const docs = useMemo(() => SOP_DOCS.filter((doc) => matchesFilter(doc, filter)), [filter]);

  const run = (work: () => Promise<{ ok: boolean; message?: string; studioId?: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message || "That did not work."); return; }
    toast.success(result.message || "Saved.");
    if (result.studioId) router.push(`/admin/desk/studio/${result.studioId}`);
    else router.refresh();
  });

  if (!deal.quoteAcceptedAt) {
    return (
      <Card>
        <CardHeader><CardTitle>Execution guide</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-ink">Trade execution starts only after the buyer has accepted the firm offer.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Execution guide · steps 0-15</CardTitle>
          <p className="text-[13px] text-ink-muted">The shipment tracker stays as it is. This guide records the SOP steps, gates and checklist for {reference}.</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {missingKyc.length ? <p className="rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-sm text-ink">{missingKyc.join(" ")} Unblock by completing KYC on step 0.</p> : null}
          {!xeroConnected() ? <p className="rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-sm text-ink">{XERO_BLOCKER}</p> : null}
          {gap ? <p className="rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-sm text-ink">{gap}</p> : null}
          <div className="flex flex-wrap gap-2">
            {SOP_STEPS.map((item) => (
              <Button key={item.step} size="sm" variant={step === item.step ? "blue" : "secondary"} onClick={() => setStep(item.step)}>
                {item.step}. {STATUS_LABEL[stepStatus(sop, item.step)]}
              </Button>
            ))}
          </div>
          <div>
            <h3 className="text-base font-bold text-ink">{SOP_STEPS[step]?.title}</h3>
            <p className="mt-1 text-sm text-ink-muted">{SOP_STEPS[step]?.summary}</p>
            {gate ? <p className="mt-2 text-sm text-ink">Blocked: {gate}</p> : <p className="mt-2 text-sm text-ink-muted">No hard gate is blocking this step.</p>}
          </div>
          <Field label="Reason, if this step is not applicable, reopened, or completed out of order" htmlFor="sop-reason">
            <Input id="sop-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {(["in_progress", "complete", "not_applicable", "reopened", "blocked"] as SopStatus[]).map((status) => (
              <Button key={status} size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setSopStepAction({ id: deal.id, step, status, reason }))}>
                Mark {STATUS_LABEL[status].toLowerCase()}
              </Button>
            ))}
          </div>
          <StepBody deal={deal} kyc={kyc} step={step} pending={pending} run={run} onCompose={setCompose} buyerCalc={buyerCalc} supplierCalc={supplierCalc} source={source} due={due} />
        </CardContent>
      </Card>

      <Card className="overflow-hidden" id="execution-checklist">
        <CardHeader>
          <CardTitle>Document checklist</CardTitle>
          <Segmented<SopFilter>
            label="Filter checklist"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "from_buyer", label: "Requested from the buyer" },
              { value: "from_supplier", label: "Requested from the supplier" },
              { value: "to_buyer", label: "Sent to the buyer" },
              { value: "to_supplier", label: "Sent to the supplier" },
            ]}
          />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {docs.length === 0 ? <p className="text-sm text-ink-muted">No documents match this filter. Choose another filter, or request the document from its step.</p> : null}
          {docs.map((doc) => {
            const status = docStatus(deal, doc);
            const original = originalHref(deal, doc.id);
            const copy = aquifertHref(deal, doc.id);
            const mail = (deal.docMail ?? []).find((row) => row.docId === doc.id);
            const versions = [...(sop.versions[doc.id] ?? []), ...(sop.versions[`${doc.id}:aquifert`] ?? [])];
            return (
              <div key={doc.id} className="rounded-[12px] border border-line px-3.5 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <b>{doc.name}</b>
                    <p className="text-[13px] text-ink-muted">Requested from {doc.requestedFrom}. Sent to {doc.sentTo}. Step {doc.step}. {STATUS_LABEL[status]}.</p>
                    {mail ? <p className="text-[12px] text-ink-subtle">{mail.kind} · {mail.to} · {mail.at}</p> : <p className="text-[12px] text-ink-subtle">No email is logged on this row yet.</p>}
                    {sop.checks[doc.id]?.result === "mismatch" ? <p className="text-[13px] text-ink">Mismatch: {sop.checks[doc.id]?.note}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {doc.requestedFrom === "buyer" || doc.requestedFrom === "supplier" ? (
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => setCompose({ docId: doc.id, party: doc.requestedFrom === "buyer" ? "buyer" : "supplier", kind: "request" })}>Request</Button>
                    ) : null}
                    {doc.sentTo === "buyer" || doc.sentTo === "supplier" ? (
                      <Button size="sm" variant="blue" disabled={pending} onClick={() => setCompose({ docId: doc.id, party: doc.sentTo === "buyer" ? "buyer" : "supplier", kind: "send" })}>Send</Button>
                    ) : null}
                    {doc.converts ? <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => markStudioAction({ id: deal.id, docId: doc.id }))}>Send to Document Studio</Button> : null}
                    {doc.generated ? <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => confirmGeneratedAction({ id: deal.id, docId: doc.id }))}>View and confirm</Button> : null}
                  </div>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-ink-muted">{doc.converts ? "Supplier original" : "File on this row"}</p>
                    {original ? <a className="text-sm text-blue" href={original} target="_blank" rel="noreferrer">View original</a> : <p className="text-sm text-ink-subtle">No file yet. Request it, or upload it here.</p>}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink-muted">{doc.converts || doc.generated ? "Aquifert copy" : "Not converted"}</p>
                    {copy ? <a className="text-sm text-blue" href={copy} target="_blank" rel="noreferrer">View Aquifert copy</a> : <p className="text-sm text-ink-subtle">{doc.converts ? "The Aquifert copy appears here after Document Studio saves it." : "This row is not converted."}</p>}
                  </div>
                </div>
                {versions.length ? (
                  <p className="mt-2 text-[12px] text-ink-subtle">
                    Earlier versions: {versions.map((item) => <a key={item.fileId} className="mr-2 text-blue" href={`/admin/desk/${deal.id}/sop-file/${encodeURIComponent(item.fileId)}`} target="_blank" rel="noreferrer">{item.filename}</a>)}
                  </p>
                ) : null}
                <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const data = new FormData(form);
                  data.set("id", deal.id);
                  data.set("docId", doc.id);
                  run(() => uploadSopFileAction(data));
                }}>
                  <Field label="Upload to this row" htmlFor={`upload-${doc.id}`}>
                    <Input id={`upload-${doc.id}`} name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif" />
                  </Field>
                  <Button size="sm" variant="secondary" type="submit" disabled={pending}>Upload</Button>
                </form>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => recordDocCheckAction({ id: deal.id, docId: doc.id, result: "match", note: "Checked against the firm offer." }))}>Record match</Button>
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => {
                    const note = window.prompt("Write the mismatch.") || "";
                    run(() => recordDocCheckAction({ id: deal.id, docId: doc.id, result: "mismatch", note }));
                  }}>Flag mismatch</Button>
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => {
                    const note = window.prompt("Write the override reason.") || "";
                    run(() => recordDocCheckAction({ id: deal.id, docId: doc.id, result: "override", note }));
                  }}>Override with reason</Button>
                  {doc.step === 13 ? (
                    <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => recordDocCheckAction({ id: deal.id, docId: doc.id, result: "match", note: "Original matches the draft.", originals: true }))}>Check original</Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {compose ? <Composer deal={deal} compose={compose} pending={pending} onClose={() => setCompose(null)} onSent={() => { setCompose(null); router.refresh(); }} /> : null}

      <Card>
        <CardHeader><CardTitle>Audit for {reference}</CardTitle></CardHeader>
        <CardContent>
          {sop.audit.length === 0 ? <p className="text-sm text-ink-muted">No execution-guide entries yet.</p> : (
            <ul className="flex flex-col gap-2">
              {sop.audit.map((row) => (
                <li key={row.id} className="text-sm text-ink"><b>{row.what}</b> · {row.actor} · {row.at}<span className="block text-ink-muted">{row.detail}</span></li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StepBody(props: {
  deal: DeskDeal;
  kyc: SopKyc;
  step: number;
  pending: boolean;
  run: (work: () => Promise<{ ok: boolean; message?: string; studioId?: string }>) => void;
  onCompose: (compose: Compose) => void;
  buyerCalc: ReturnType<typeof buyerCalculation>;
  supplierCalc: ReturnType<typeof supplierCalculation>;
  source: ReturnType<typeof priceSource>;
  due: ReturnType<typeof paymentDueDate>;
}) {
  const { deal, kyc, step, pending, run, onCompose, buyerCalc, supplierCalc, source, due } = props;
  const sop = sopOf(deal);
  const offer = selectedOffer(deal);
  if (step === 0) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        <p>Buyer KYC: {kyc.buyerStatus}. {kyc.buyerComplete ? "Complete." : "Not complete."}</p>
        <p>Supplier KYC: {kyc.supplierStatus}. {kyc.supplierComplete ? "Complete." : "Not complete."}</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const note = String(new FormData(event.currentTarget).get("note") || "");
          run(() => recordSupplierKycAction({ id: deal.id, note }));
        }}>
          <Field label="Supplier KYC check on this trade" htmlFor="supplier-kyc"><Input id="supplier-kyc" name="note" /></Field>
          <Button size="sm" type="submit" disabled={pending}>Record supplier KYC</Button>
        </form>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => onCompose({ docId: "supplier_sales_contract", party: "supplier", kind: "request" })}>Request supplier sales contract</Button>
        <Button size="sm" variant="secondary" onClick={() => onCompose({ docId: "supplier_proforma", party: "supplier", kind: "request" })}>Request supplier proforma</Button>
      </div>
    );
  }
  if (step === 2) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        <p>Price source: {source.record}. {source.firmOffer}. Agreed {source.agreedAt || "date not stored"}. Pulled buyer price {source.buyerPrice ?? "missing"}.</p>
        {source.edited ? <p>Edited to {source.edited.edited}. Original pulled value {source.edited.original}. Reason: {source.edited.reason}.</p> : null}
        <CalcView label="Buyer side" calc={buyerCalc} />
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(() => editBuyerPriceAction({ id: deal.id, price: Number(data.get("price")), reason: String(data.get("reason") || "") }));
        }}>
          <Field label="Edited buyer price" htmlFor="edit-price"><Input id="edit-price" name="price" type="number" step="0.01" /></Field>
          <Field label="Reason" htmlFor="edit-reason"><Input id="edit-reason" name="reason" /></Field>
          <Button size="sm" type="submit" disabled={pending}>Save price edit</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => confirmGeneratedAction({ id: deal.id, docId: "sales_contract" }))}>Confirm sales contract</Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => confirmGeneratedAction({ id: deal.id, docId: "proforma_invoice" }))}>Confirm proforma</Button>
          <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "sales_contract", party: "buyer", kind: "send" })}>Send sales contract</Button>
          <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "proforma_invoice", party: "buyer", kind: "send" })}>Send proforma</Button>
          <Button size="sm" variant="secondary" onClick={() => onCompose({ docId: "documentary_instructions_request", party: "buyer", kind: "request" })}>Request documentary instructions</Button>
        </div>
      </div>
    );
  }
  if (step === 4) {
    return (
      <div className="flex flex-col gap-3">
        <CalcView label="Supplier side" calc={supplierCalc} />
        <PaymentForm deal={deal} pending={pending} run={run} />
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const arrangement = String(new FormData(event.currentTarget).get("arrangement") || "");
          run(() => saveSopRecordAction({ id: deal.id, patch: { finance: { arrangement, at: new Date().toISOString(), by: "Desk" } }, what: "Finance arrangement recorded", detail: arrangement }));
        }}>
          <Field label="Finance arrangement" htmlFor="finance"><Input id="finance" name="arrangement" defaultValue={sop.finance?.arrangement || ""} /></Field>
          <Button size="sm" type="submit" disabled={pending}>Save finance</Button>
        </form>
        <Button size="sm" variant="secondary" onClick={() => onCompose({ docId: "purchase_order", party: "supplier", kind: "send" })}>Send Aquifert purchase order</Button>
      </div>
    );
  }
  if (step === 5) {
    return (
      <form className="flex flex-col gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        run(() => saveSopRecordAction({
          id: deal.id,
          patch: { production: { status: String(data.get("status") || ""), packaging: String(data.get("packaging") || ""), decision: String(data.get("decision") || "") as "approved" | "rejected" | "", reason: String(data.get("reason") || ""), at: new Date().toISOString(), by: "Desk" } },
          what: "Production and packaging recorded",
          detail: String(data.get("status") || ""),
        }));
      }}>
        <Field label="Production status" htmlFor="prod-status"><Input id="prod-status" name="status" defaultValue={sop.production?.status || ""} /></Field>
        <Field label="Packaging" htmlFor="prod-pack"><Input id="prod-pack" name="packaging" defaultValue={sop.production?.packaging || ""} /></Field>
        <Field label="Decision" htmlFor="prod-decision"><Input id="prod-decision" name="decision" defaultValue={sop.production?.decision || ""} /></Field>
        <Field label="Reason if rejected" htmlFor="prod-reason"><Input id="prod-reason" name="reason" defaultValue={sop.production?.reason || ""} /></Field>
        <Button size="sm" type="submit" disabled={pending}>Save production</Button>
        <Button size="sm" variant="secondary" type="button" onClick={() => onCompose({ docId: "packaging_evidence", party: "supplier", kind: "request" })}>Request packaging evidence</Button>
      </form>
    );
  }
  if (step === 6) {
    return (
      <div className="flex flex-col gap-2">
        <form className="flex flex-col gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(() => saveLcWordingAction({ id: deal.id, applies: data.get("applies") === "on", text: String(data.get("lc") || ""), reason: String(data.get("reason") || "") }));
        }}>
          <label className="text-sm"><input type="checkbox" name="applies" defaultChecked={sop.lc.applies} /> LC applies</label>
          <Field label="LC wording, stored exactly" htmlFor="lc-text"><Textarea id="lc-text" name="lc" defaultValue={sop.lc.versions.at(-1)?.text || ""} /></Field>
          <Field label="Reason if replacing an earlier version" htmlFor="lc-reason"><Input id="lc-reason" name="reason" /></Field>
          <Button size="sm" type="submit" disabled={pending}>Save LC wording</Button>
        </form>
        {sop.lc.versions.map((version) => <pre key={version.at} className="whitespace-pre-wrap rounded-[10px] border border-line p-3 text-sm">{version.text}</pre>)}
        <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "documentary_instructions", party: "supplier", kind: "send" })}>Send documentary instructions</Button>
      </div>
    );
  }
  if (step === 7) {
    return (
      <div className="flex flex-col gap-2">
        <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "shipping_instructions", party: "supplier", kind: "send" })}>Send shipping instructions</Button>
        <Button size="sm" variant="secondary" onClick={() => onCompose({ docId: "draft_bl", party: "supplier", kind: "request" })}>Request draft bill of lading</Button>
        <form className="flex flex-col gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(() => saveSopRecordAction({
            id: deal.id,
            patch: { draftBl: { shipperOk: data.get("shipperOk") === "on", consignee: String(data.get("consignee") || ""), notify: String(data.get("notify") || ""), cargo: String(data.get("cargo") || ""), quantity: String(data.get("quantity") || ""), ports: String(data.get("ports") || ""), confirmed: data.get("confirmed") === "on", corrections: String(data.get("corrections") || ""), at: new Date().toISOString(), by: "Desk" } },
            what: "Draft bill of lading checked",
            detail: String(data.get("corrections") || "Confirmed"),
          }));
        }}>
          <label className="text-sm"><input type="checkbox" name="shipperOk" defaultChecked={sop.draftBl?.shipperOk} /> Shipper shows Aquifert, with no supplier identity</label>
          <Field label="Consignee" htmlFor="bl-consignee"><Input id="bl-consignee" name="consignee" defaultValue={sop.draftBl?.consignee || ""} /></Field>
          <Field label="Notify party" htmlFor="bl-notify"><Input id="bl-notify" name="notify" defaultValue={sop.draftBl?.notify || ""} /></Field>
          <Field label="Cargo" htmlFor="bl-cargo"><Input id="bl-cargo" name="cargo" defaultValue={sop.draftBl?.cargo || deal.product} /></Field>
          <Field label="Quantity" htmlFor="bl-qty"><Input id="bl-qty" name="quantity" defaultValue={sop.draftBl?.quantity || String(deal.quantityMt ?? "")} /></Field>
          <Field label="Ports" htmlFor="bl-ports"><Input id="bl-ports" name="ports" defaultValue={sop.draftBl?.ports || ""} /></Field>
          <label className="text-sm"><input type="checkbox" name="confirmed" defaultChecked={sop.draftBl?.confirmed} /> Draft BL confirmed</label>
          <Field label="Corrections" htmlFor="bl-corrections"><Input id="bl-corrections" name="corrections" defaultValue={sop.draftBl?.corrections || ""} /></Field>
          <Button size="sm" type="submit" disabled={pending}>Save draft BL check</Button>
        </form>
      </div>
    );
  }
  if (step === 8) {
    return (
      <form className="flex flex-col gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        run(() => saveSopRecordAction({ id: deal.id, patch: { preload: { cargoReady: data.get("cargoReady") === "on", inspectionBooked: data.get("inspectionBooked") === "on", docsConfirmed: data.get("docsConfirmed") === "on", at: new Date().toISOString(), by: "Desk" } }, what: "Preloading recorded", detail: "Cargo readiness, inspection and expected documents." }));
      }}>
        <label className="text-sm"><input type="checkbox" name="cargoReady" defaultChecked={sop.preload?.cargoReady} /> Cargo ready</label>
        <label className="text-sm"><input type="checkbox" name="inspectionBooked" defaultChecked={sop.preload?.inspectionBooked} /> Inspection booked where required</label>
        <label className="text-sm"><input type="checkbox" name="docsConfirmed" defaultChecked={sop.preload?.docsConfirmed} /> Expected document list confirmed</label>
        <Button size="sm" type="submit" disabled={pending}>Save preloading</Button>
      </form>
    );
  }
  if (step === 9) {
    return (
      <form className="flex flex-col gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        run(() => saveSopRecordAction({ id: deal.id, patch: { loading: { inspection: String(data.get("inspection") || ""), loaded: data.get("loaded") === "on", at: new Date().toISOString(), by: "Desk" } }, what: "Inspection and loading recorded", detail: String(data.get("inspection") || "") }));
      }}>
        <Field label="Inspection" htmlFor="load-insp"><Input id="load-insp" name="inspection" defaultValue={sop.loading?.inspection || ""} /></Field>
        <label className="text-sm"><input type="checkbox" name="loaded" defaultChecked={sop.loading?.loaded} /> Loaded</label>
        <Button size="sm" type="submit" disabled={pending}>Save loading</Button>
      </form>
    );
  }
  if (step === 11) {
    return (
      <div className="flex flex-col gap-2">
        <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "coa", party: "buyer", kind: "send" })}>Send converted pack item</Button>
        <form className="flex flex-col gap-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const status = String(data.get("approval") || "") as "approved" | "corrections" | "";
          run(() => saveSopRecordAction({
            id: deal.id,
            patch: {
              approval: { status, note: String(data.get("note") || ""), at: new Date().toISOString(), by: "Desk" },
              compliance: { passed: data.get("compliance") === "on", note: String(data.get("complianceNote") || ""), at: new Date().toISOString(), by: "Desk" },
              packReleasedAt: status === "approved" && data.get("compliance") === "on" ? new Date().toISOString() : sop.packReleasedAt,
            },
            what: "Buyer approval and compliance recorded",
            detail: String(data.get("note") || status),
          }));
        }}>
          <Field label="Buyer approval or corrections" htmlFor="approval"><Input id="approval" name="approval" defaultValue={sop.approval?.status || ""} /></Field>
          <Field label="Note" htmlFor="approval-note"><Input id="approval-note" name="note" defaultValue={sop.approval?.note || ""} /></Field>
          <label className="text-sm"><input type="checkbox" name="compliance" defaultChecked={sop.compliance?.passed} /> Compliance passed</label>
          <Field label="Compliance note" htmlFor="compliance-note"><Input id="compliance-note" name="complianceNote" defaultValue={sop.compliance?.note || ""} /></Field>
          <Button size="sm" type="submit" disabled={pending}>Save approval</Button>
        </form>
        {sop.approval?.status === "corrections" ? <p className="text-sm">Corrections go back to Document Studio. The previous Aquifert copy stays on the row.</p> : null}
      </div>
    );
  }
  if (step === 12) {
    return (
      <form className="flex flex-col gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        run(() => saveSopRecordAction({
          id: deal.id,
          patch: { clearance: { cleared: data.get("cleared") === "on", vessel: String(data.get("vessel") || ""), container: String(data.get("container") || ""), blDate: String(data.get("blDate") || ""), expectedDate: String(data.get("expectedDate") || ""), at: new Date().toISOString(), by: "Desk" } },
          what: "Clearance and bill of lading date recorded",
          detail: String(data.get("blDate") || ""),
        }));
      }}>
        <label className="text-sm"><input type="checkbox" name="cleared" defaultChecked={sop.clearance?.cleared} /> Cargo cleared</label>
        <Field label="Vessel" htmlFor="vessel"><Input id="vessel" name="vessel" defaultValue={sop.clearance?.vessel || ""} /></Field>
        <Field label="Container" htmlFor="container"><Input id="container" name="container" defaultValue={sop.clearance?.container || ""} /></Field>
        <Field label="Bill of lading date" htmlFor="bl-date"><Input id="bl-date" name="blDate" type="date" defaultValue={sop.clearance?.blDate || ""} /></Field>
        <Field label="Expected date" htmlFor="expected-date"><Input id="expected-date" name="expectedDate" type="date" defaultValue={sop.clearance?.expectedDate || ""} /></Field>
        <Button size="sm" type="submit" disabled={pending}>Save clearance</Button>
      </form>
    );
  }
  if (step === 14 || step === 15) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        {"error" in due ? <p>{due.error}</p> : <p>Payment due date: {due.calculation}.</p>}
        <CalcView label="Buyer side" calc={buyerCalc} />
        {step === 14 ? <Button size="sm" variant="blue" onClick={() => onCompose({ docId: "original_coa", party: "buyer", kind: "send" })}>Send Aquifert original copy</Button> : null}
        {step === 15 ? (
          <>
            <Button size="sm" variant="blue" disabled={pending} onClick={() => run(async () => {
              if ("error" in due) return { ok: false, message: due.error };
              if ("error" in buyerCalc) return { ok: false, message: buyerCalc.error };
              const saved = await saveSopRecordAction({ id: deal.id, patch: { paymentRequest: { amount: buyerCalc.grandTotal, currency: buyerCalc.currency, dueDate: due.dueDate, reference: displayRfqCode(deal.requestId), at: new Date().toISOString(), by: "Desk" } }, what: "Payment request logged", detail: `${buyerCalc.currency} ${buyerCalc.grandTotal} due ${due.dueDate}` });
              if (!saved.ok) return saved;
              onCompose({ docId: "payment_request", party: "buyer", kind: "send" });
              return saved;
            })}>Log and send payment request</Button>
            <PaymentForm deal={deal} pending={pending} run={run} />
          </>
        ) : null}
        <p className="text-ink-muted">Supplier: {offer?.supplierName ? "held on the desk" : "not chosen"}. Buyer price stays off supplier sends.</p>
      </div>
    );
  }
  if (step === 3) {
    return (
      <div className="flex flex-wrap gap-2">
        {SOP_DOCS.filter((doc) => doc.step === 3).map((doc) => (
          <Button key={doc.id} size="sm" variant="secondary" onClick={() => onCompose({ docId: doc.id, party: "buyer", kind: "request" })}>Request {doc.name}</Button>
        ))}
      </div>
    );
  }
  return <p className="text-sm text-ink-muted">Use the checklist rows for this step. Requests and sends open the email composer.</p>;
}

function CalcView({ label, calc }: { label: string; calc: ReturnType<typeof buyerCalculation> }) {
  if ("error" in calc) return <p className="text-sm text-ink">{label}: {calc.error}</p>;
  return (
    <div className="rounded-[10px] border border-line px-3 py-2 text-sm">
      <p className="font-semibold">{label}</p>
      <p>{formatMoney(calc.unitPrice, calc.currency)} / MT × {calc.quantityMt} MT = {formatMoney(calc.lineTotal, calc.currency)}</p>
      <p>Subtotal {formatMoney(calc.subtotal, calc.currency)}. Grand total {formatMoney(calc.grandTotal, calc.currency)}.</p>
      {calc.deposit != null ? <p>Deposit {formatMoney(calc.deposit, calc.currency)}. Balance {formatMoney(calc.balance ?? 0, calc.currency)}.</p> : null}
      <p>{calc.words}. {calc.rounding}</p>
    </div>
  );
}

function PaymentForm({ deal, pending, run }: { deal: DeskDeal; pending: boolean; run: (work: () => Promise<{ ok: boolean; message?: string }>) => void }) {
  return (
    <form className="grid gap-2 md:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      run(() => logPaymentAction({
        id: deal.id,
        kind: String(data.get("kind") || "buyer_funds") as "buyer_funds" | "supplier_deposit" | "buyer_balance",
        amount: Number(data.get("amount")),
        currency: String(data.get("currency") || deal.currency || "USD"),
        payer: String(data.get("payer") || ""),
        payee: String(data.get("payee") || ""),
        paidOn: String(data.get("paidOn") || ""),
        reference: String(data.get("reference") || ""),
      }));
    }}>
      <Field label="Kind" htmlFor="pay-kind"><Input id="pay-kind" name="kind" defaultValue="buyer_funds" /></Field>
      <Field label="Amount" htmlFor="pay-amount"><Input id="pay-amount" name="amount" type="number" step="0.01" /></Field>
      <Field label="Currency" htmlFor="pay-currency"><Input id="pay-currency" name="currency" defaultValue={deal.currency || "USD"} /></Field>
      <Field label="Payer" htmlFor="pay-payer"><Input id="pay-payer" name="payer" /></Field>
      <Field label="Payee" htmlFor="pay-payee"><Input id="pay-payee" name="payee" /></Field>
      <Field label="Date" htmlFor="pay-date"><Input id="pay-date" name="paidOn" type="date" /></Field>
      <Field label="Reference" htmlFor="pay-ref"><Input id="pay-ref" name="reference" /></Field>
      <Button size="sm" type="submit" disabled={pending}>Log payment made outside Aquifert</Button>
    </form>
  );
}

function Composer({ deal, compose, pending, onClose, onSent }: { deal: DeskDeal; compose: Compose; pending: boolean; onClose: () => void; onSent: () => void }) {
  const offer = selectedOffer(deal);
  const doc = SOP_DOCS.find((item) => item.id === compose.docId);
  const reference = displayRfqCode(deal.requestId);
  const [to, setTo] = useState(compose.party === "buyer" ? deal.buyerEmail || "" : offer?.supplierEmail || "");
  const [subject, setSubject] = useState(`${reference} | ${doc?.name || "Document"}`);
  const named = deal.product ? `${deal.product}, specification ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}` : "this trade";
  const [body, setBody] = useState(compose.kind === "request" ? `Please send the ${doc?.name || "document"} for ${named} (${reference}).` : `Please find the ${doc?.name || "document"} for ${named} (${reference}).`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = compose.kind === "send" ? `/admin/desk/${deal.id}/sop-preview/${encodeURIComponent(compose.docId)}?party=${compose.party}` : "";
  return (
    <Card>
      <CardHeader><CardTitle>{compose.kind === "request" ? "Request" : "Send"} {doc?.name}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Field label="To" htmlFor="sop-to"><Input id="sop-to" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
        <Field label="Subject" htmlFor="sop-subject"><Input id="sop-subject" value={subject} onChange={(event) => setSubject(event.target.value)} /></Field>
        <Field label="Message" htmlFor="sop-body"><Textarea id="sop-body" value={body} onChange={(event) => setBody(event.target.value)} /></Field>
        {compose.kind === "send" ? <p className="text-sm">Attachment: <a className="text-blue" href={preview} target="_blank" rel="noreferrer">Preview the exact file</a></p> : <p className="text-sm">The email includes the upload page for this row.</p>}
        {error ? <p className="text-sm text-ink">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onClose}>Close</Button>
          <Button size="sm" variant="blue" disabled={pending || busy} onClick={async () => {
            setBusy(true);
            const result = await sendSopMailAction({ id: deal.id, docId: compose.docId, party: compose.party, kind: compose.kind, to, subject, body });
            setBusy(false);
            if (!result.ok) { setError(result.message || "That did not work."); toast.error(result.message || "That did not work."); return; }
            toast.success(result.message);
            onSent();
          }}>{busy ? "Sending…" : "Send email"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
