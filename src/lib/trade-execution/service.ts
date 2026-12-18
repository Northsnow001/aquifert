import "server-only";

import type { DeskDeal } from "@/lib/desk-hitl/types";
import { getRecord, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { notifyPiOnDesk } from "@/lib/trade/admin-alerts";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { loadBundle, saveBundle, type AuditRow, type CertificateRow } from "@/lib/trade-execution/persist";
import { dealInExecution, DEFAULT_REDACTION, normaliseRules, type RedactionRule } from "@/lib/trade-execution/rules";
import { effectiveStep, isTrackerStep, planTrackerMove, type TrackerStep } from "@/lib/trade-execution/tracker";

const now = () => new Date().toISOString();
const UNSAVED = "Trade records could not be saved. Apply migration 023, then try again.";
const idOf = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export async function stageOf(dealId: string) {
  const bundle = await loadBundle();
  return bundle.stages.find((row) => row.deal_id === dealId)?.stage ?? null;
}

export async function executionIds() {
  const bundle = await loadBundle();
  return new Set(bundle.stages.filter((row) => row.stage === "trade_execution").map((row) => row.deal_id));
}

/** One read of the execution records for a single trade. */
export async function executionSnapshot(dealId: string) {
  const bundle = await loadBundle();
  return {
    ids: new Set(bundle.stages.filter((row) => row.stage === "trade_execution").map((row) => row.deal_id)),
    steps: bundle.events.filter((row) => row.deal_id === dealId).map((row) => row.step),
    audits: bundle.audits.filter((row) => row.deal_id === dealId).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
  };
}

export function inExecution(deal: DeskDeal, explicit: Set<string>) {
  if (explicit.has(deal.id)) return true;
  return dealInExecution(deal, null);
}

export async function stepsFor(dealId: string) {
  const bundle = await loadBundle();
  return bundle.events.filter((row) => row.deal_id === dealId).map((row) => row.step);
}

export async function stepsForMany(rows: { id: string; inExecution: boolean }[]) {
  const bundle = await loadBundle();
  const map: Record<string, number | null> = {};
  for (const row of rows) {
    map[row.id] = effectiveStep(bundle.events.filter((event) => event.deal_id === row.id).map((event) => event.step), row.inExecution);
  }
  return map;
}

export async function auditFor(dealId: string) {
  const bundle = await loadBundle();
  return bundle.audits.filter((row) => row.deal_id === dealId).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export async function visibilityFor(dealId: string) {
  const bundle = await loadBundle();
  return bundle.visibility.filter((row) => row.deal_id === dealId);
}

export async function certificatesFor(dealId: string) {
  const bundle = await loadBundle();
  return bundle.certificates.filter((row) => row.deal_id === dealId);
}

async function addAudit(row: Omit<AuditRow, "id" | "at"> & { at?: string }) {
  const bundle = await loadBundle();
  bundle.audits.push({ id: idOf("aud"), at: row.at ?? now(), ...row });
  await saveBundle(bundle);
}

export async function acceptIntoExecution(deal: DeskDeal, actor: string, options?: { notify?: boolean; because?: "supplier_documents" }) {
  const supplierDocs = options?.because === "supplier_documents";
  const notify = options?.notify !== false && !supplierDocs;
  const fresh = await getRecord(DESK_DEALS, deal.id);
  if (!fresh) return { error: "That trade was not found." };
  if (notify && fresh.updatedAt !== deal.updatedAt) return { error: "This trade was updated. Reload it and try again." };
  const bundle = await loadBundle();
  const already = bundle.stages.some((row) => row.deal_id === deal.id && row.stage === "trade_execution") && bundle.events.some((row) => row.deal_id === deal.id && row.step === 1);
  if (already) return { ok: true as const };
  if (!bundle.stages.some((row) => row.deal_id === deal.id)) {
    bundle.stages.push({ deal_id: deal.id, stage: "trade_execution", accepted_at: now(), accepted_by: actor });
  } else {
    bundle.stages = bundle.stages.map((row) => row.deal_id === deal.id ? { ...row, stage: "trade_execution", accepted_at: row.accepted_at ?? now(), accepted_by: row.accepted_by ?? actor } : row);
  }
  if (!bundle.events.some((row) => row.deal_id === deal.id && row.step === 1)) {
    bundle.events.push({ id: `trk-${deal.id}-1`, deal_id: deal.id, step: 1, at: now(), note: supplierDocs ? "Supplier documents received" : "Quote accepted", moved_by: actor });
  }
  bundle.audits.push({ id: idOf("aud"), deal_id: deal.id, stage: "trade_execution", area: "Trade Negotiation", at: now(), channel: "Desk", actor, what: supplierDocs ? "Moved to Trade execution" : "Quote accepted", detail: supplierDocs ? "The supplier form was sent again and a file came back, so the trade is now on Trade execution." : "The trade moved to Trade execution at step 1." });
  const bundleSaved = await saveBundle(bundle);
  if (!bundleSaved) console.error("[trade-execution] stage tables were not written. The acceptance is kept on the trade.");
  if (!notify) {
    if (!fresh.quoteAcceptedAt) {
      await putRecords(DESK_DEALS, [{ ...fresh, quoteAcceptedAt: now(), updatedAt: now() }]);
    }
    return { ok: true as const };
  }
  if (fresh.quoteAcceptedAt) return { ok: true as const };
  const next = {
    ...fresh,
    quoteAcceptedAt: now(),
    updatedAt: now(),
    messages: [...fresh.messages, { id: idOf("msg"), at: now(), from: "system" as const, channel: "app" as const, text: `${actor} accepted the firm offer. Trade execution has started at step 1.` }],
  };
  await putRecords(DESK_DEALS, [next]);
  await notifyPiOnDesk({ requestId: fresh.requestId, product: fresh.product, buyer: fresh.buyerCompany || fresh.buyerName || fresh.buyerEmail || "Buyer", channel: "app", dealId: fresh.id }).catch(() => undefined);
  if (fresh.buyerEmail) {
    const settings = await getDeskSettings().catch(() => null);
    if (settings) {
      await sendEmail({
        kind: "desk-cadence",
        to: fresh.buyerEmail,
        subject: `${displayRfqCode(fresh.requestId)} is now in trade execution`,
        text: `Your quote on ${displayRfqCode(fresh.requestId)} is accepted. We will email you as the trade moves forward.`,
        html: `<p>Your quote on ${displayRfqCode(fresh.requestId)} is accepted. We will email you as the trade moves forward.</p>`,
      }, settings.delivery).catch(() => undefined);
    }
  }
  return { ok: true as const };
}

export async function moveTracker(deal: DeskDeal, target: number, actor: string) {
  if (!isTrackerStep(target)) return { error: "That step is outside the tracker." };
  const bundle = await loadBundle();
  const current = effectiveStep(bundle.events.filter((row) => row.deal_id === deal.id).map((row) => row.step), inExecution(deal, new Set(bundle.stages.filter((row) => row.stage === "trade_execution").map((row) => row.deal_id))));
  const plan = planTrackerMove(current, target);
  if ("error" in plan) return plan;
  for (const step of plan.write) {
    if (bundle.events.some((row) => row.deal_id === deal.id && row.step === step)) continue;
    bundle.events.push({ id: `trk-${deal.id}-${step}`, deal_id: deal.id, step, at: now(), note: null, moved_by: actor });
  }
  if (plan.write.some((step) => step > 1) && !bundle.events.some((row) => row.deal_id === deal.id && row.step === 1)) {
    bundle.events.push({ id: `trk-${deal.id}-1`, deal_id: deal.id, step: 1, at: now(), note: "Quote accepted", moved_by: actor });
  }
  if (plan.write.length) {
    const step = plan.write[plan.write.length - 1] as TrackerStep;
    bundle.audits.push({ id: idOf("aud"), deal_id: deal.id, stage: "trade_execution", area: "Tracking", at: now(), channel: "Desk", actor, what: `Step ${step} · ${["Quote accepted", "Trade confirmed", "Contract and purchase order issued", "Production and bagging", "Inspection passed", "Loading", "In transit", "Arrived and discharged", "Balance paid", "Trade closed"][step - 1]}`, detail: null });
    if (!(await saveBundle(bundle))) return { error: UNSAVED };
    if (deal.buyerEmail) {
      const settings = await getDeskSettings().catch(() => null);
      if (settings) {
        await sendEmail({
          kind: "desk-cadence",
          to: deal.buyerEmail,
          subject: `${displayRfqCode(deal.requestId)} · step ${step}`,
          text: `${displayRfqCode(deal.requestId)} is now at step ${step}.`,
          html: `<p>${displayRfqCode(deal.requestId)} is now at step ${step}.</p>`,
        }, settings.delivery).catch(() => undefined);
      }
    }
  } else if (!(await saveBundle(bundle))) return { error: UNSAVED };
  return { ok: true as const, step: effectiveStep(bundle.events.filter((row) => row.deal_id === deal.id).map((row) => row.step), true) };
}

export async function setDocumentVisible(dealId: string, docId: string, visible: boolean, actor: string, lock: string | null) {
  if (visible && lock) return { error: "That document cannot be shown to the buyer yet." };
  const bundle = await loadBundle();
  const existing = bundle.visibility.find((row) => row.deal_id === dealId && row.doc_id === docId);
  if (existing) {
    existing.visible = visible;
    existing.changed_by = actor;
    existing.changed_at = now();
  } else {
    bundle.visibility.push({ id: idOf("vis"), deal_id: dealId, doc_id: docId, visible, changed_by: actor, changed_at: now() });
  }
  bundle.audits.push({ id: idOf("aud"), deal_id: dealId, stage: "trade_execution", area: "Documents", at: now(), channel: "Desk", actor, what: visible ? "Shown in the buyer's app" : "Hidden from the buyer's app", detail: docId });
  if (!(await saveBundle(bundle))) return { error: UNSAVED };
  return { ok: true as const };
}

export async function saveCertificate(row: Omit<CertificateRow, "id"> & { id?: string }) {
  const bundle = await loadBundle();
  const id = row.id ?? `cert-${row.deal_id}-${row.cert_type}`;
  const next: CertificateRow = { ...row, id, rules: normaliseRules((row.rules as RedactionRule[] | null) ?? DEFAULT_REDACTION) };
  bundle.certificates = bundle.certificates.filter((item) => item.id !== id);
  bundle.certificates.push(next);
  if (!(await saveBundle(bundle))) return { error: UNSAVED };
  return next;
}

export async function recordSend(input: { dealId: string; recipient: "buyer" | "supplier"; to: string; subject: string; body: string; documentIds: string[]; mode: string; scheduledAt: string | null; idempotencyKey: string; actor: string }) {
  const bundle = await loadBundle();
  if (bundle.sends.some((row) => row.idempotency_key === input.idempotencyKey)) return { ok: true as const, duplicate: true };
  bundle.sends.push({
    id: idOf("send"),
    deal_id: input.dealId,
    recipient: input.recipient,
    to_email: input.to,
    subject: input.subject,
    body: input.body,
    document_ids: input.documentIds,
    mode: input.mode,
    scheduled_at: input.scheduledAt,
    status: input.mode === "schedule" ? "scheduled" : "sent",
    attempts: input.mode === "schedule" ? 0 : 1,
    last_error: null,
    idempotency_key: input.idempotencyKey,
  });
  bundle.audits.push({ id: idOf("aud"), deal_id: input.dealId, stage: "trade_execution", area: "Documents", at: now(), channel: "Email", actor: input.actor, what: input.mode === "schedule" ? "Documents scheduled" : "Documents sent", detail: `${input.recipient} · ${input.subject}` });
  if (!(await saveBundle(bundle))) return { error: UNSAVED };
  return { ok: true as const, duplicate: false };
}

export async function recordExecutionAudit(row: Omit<AuditRow, "id" | "at"> & { at?: string }) {
  await addAudit(row);
}

export async function saveSummary(dealId: string, version: "interim" | "final", storagePath: string) {
  const bundle = await loadBundle();
  bundle.summaries.push({ id: idOf("sum"), deal_id: dealId, version, generated_at: now(), storage_path: storagePath });
  await saveBundle(bundle);
}
