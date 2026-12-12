"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { messageSupplierAction, sendDeskReplyAction } from "@/app/admin/(console)/desk/actions";
import { saveCadenceAction, saveTrackingAction, sendCadenceNowAction } from "@/app/admin/(console)/desk/follow-up-actions";
import { buyerLabel, whenLondon } from "@/components/admin/desk-shortlists/present";
import { fillCadence } from "@/lib/desk-hitl/cadence-fill";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { CADENCE_FREQUENCIES, SHIPMENT_STAGES, type DeskCadence, type DeskDeal, type ShipmentStage } from "@/lib/desk-hitl/types";

const STAGE_LABEL: Record<(typeof SHIPMENT_STAGES)[number], string> = {
  contract_signed: "Contract signed",
  sblc_issued: "SBLC issued",
  cargo_ready: "Cargo ready",
  loading: "Loading",
  sailed: "Sailed",
  arrived: "Arrived",
  discharged: "Discharged",
  delivered: "Delivered",
};

const SUPPLIER_BODY = "Please reply with the latest stage, vessel, ETA and any new documents for [RFQ].\n\nStage: [STAGE]\nVessel: [VESSEL NAME]\nLoad port: [LOAD PORT]\nETA: [ETA]";
const BUYER_BODY = "Shipment update for [RFQ].\n\nStage: [STAGE]\nVessel: [VESSEL NAME]\nLoad port: [LOAD PORT]\nETA: [ETA]";

function cadenceOf(current: DeskCadence | undefined, audience: "supplier" | "buyer"): DeskCadence {
  if (current?.subject) return current;
  return {
    enabled: false,
    frequency: "Twice a week",
    subject: audience === "supplier" ? "[RFQ] | [PRODUCT] | Shipment status" : "[RFQ] | [PRODUCT] [QTY] | Shipment update",
    body: audience === "supplier" ? SUPPLIER_BODY : BUYER_BODY,
    nextRunAt: null,
    lastSentAt: null,
  };
}

export function PhaseThree({ deal }: { deal: DeskDeal }) {
  const follow = deal.followUp;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [stage, setStage] = useState(follow?.tracking.stage ?? "");
  const [vessel, setVessel] = useState(follow?.tracking.vessel ?? "");
  const [loadPort, setLoadPort] = useState(follow?.tracking.loadPort ?? "");
  const [eta, setEta] = useState(follow?.tracking.eta ?? "");
  const index = SHIPMENT_STAGES.indexOf(stage as (typeof SHIPMENT_STAGES)[number]);
  const letterDeal: DeskDeal = { ...deal, followUp: { tracking: { stage: (SHIPMENT_STAGES.find((item) => item === stage) ?? null) as ShipmentStage | null, vessel, loadPort, eta }, supplierCadence: cadenceOf(follow?.supplierCadence, "supplier"), buyerCadence: cadenceOf(follow?.buyerCadence, "buyer") } };

  return (
    <div className="ds-stack">
      <section className="ds-card" style={{ padding: 16 }}>
        <h2>Shipment stages</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {SHIPMENT_STAGES.map((item, position) => (
            <button key={item} type="button" className="ds-tab" aria-selected={stage === item} style={position < index ? { color: "var(--ds-ok-text)" } : undefined} onClick={() => setStage(item)}>{STAGE_LABEL[item]}</button>
          ))}
        </div>
        <div className="ds-split" style={{ marginTop: 12 }}>
          <label className="ds-field">Vessel<input value={vessel} onChange={(event) => setVessel(event.target.value)} /></label>
          <label className="ds-field">Load port<input value={loadPort} onChange={(event) => setLoadPort(event.target.value)} /></label>
          <label className="ds-field">ETA<input value={eta} onChange={(event) => setEta(event.target.value)} /></label>
        </div>
        <button type="button" className="ds-btn" style={{ marginTop: 12 }} disabled={pending} onClick={() => start(async () => {
          const result = await saveTrackingAction({ id: deal.id, stage: stage || null, vessel, loadPort, eta });
          if (!result.ok) { toast.error(result.message); return; }
          toast.success("Shipment update saved.");
          router.refresh();
        })}>Save shipment</button>
      </section>
      <CadenceCard dealId={deal.id} audience="supplier" cadence={cadenceOf(follow?.supplierCadence, "supplier")} note="Sends on the cadence only. Switching it on does not send now." letterDeal={letterDeal} />
      <CadenceCard dealId={deal.id} audience="buyer" cadence={cadenceOf(follow?.buyerCadence, "buyer")} note="Also sends when the stage changes, while this is on. Switching it on does not send now." letterDeal={letterDeal} />
      <Replies deal={deal} />
    </div>
  );
}

function CadenceCard({ dealId, audience, cadence, note, letterDeal }: { dealId: string; audience: "supplier" | "buyer"; cadence: DeskCadence; note: string; letterDeal?: DeskDeal }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(cadence);
  const filledSubject = letterDeal ? fillCadence(draft.subject, letterDeal) : draft.subject;
  const filledBody = letterDeal ? fillCadence(draft.body, letterDeal) : draft.body;
  const [letter, setLetter] = useState({ subject: filledSubject, body: filledBody, touched: false });
  useEffect(() => {
    setLetter((current) => (current.touched || (current.subject === filledSubject && current.body === filledBody) ? current : { subject: filledSubject, body: filledBody, touched: false }));
  }, [filledSubject, filledBody]);
  const save = (next: DeskCadence, success: string) => start(async () => {
    const result = await saveCadenceAction({ id: dealId, audience, enabled: next.enabled, frequency: next.frequency, subject: next.subject, body: next.body });
    if (!result.ok) { toast.error(result.message); return; }
    setDraft(next);
    toast.success(success);
    router.refresh();
  });
  return (
    <section className="ds-card" style={{ padding: 16 }}>
      <div className="ds-head">
        <h2>{audience === "supplier" ? "Supplier email" : "Buyer email"}</h2>
        <button type="button" className="ds-switch" aria-pressed={draft.enabled} aria-label={`${audience} cadence`} disabled={pending} onClick={() => save({ ...draft, enabled: !draft.enabled }, draft.enabled ? "Cadence switched off." : "Cadence switched on. The first send waits for the schedule.")}><i /></button>
      </div>
      <p style={{ color: "var(--ds-muted)", marginTop: 6 }}>{note}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {CADENCE_FREQUENCIES.map((frequency) => (
          <button key={frequency} type="button" className="ds-tab" aria-selected={draft.frequency === frequency} onClick={() => setDraft({ ...draft, frequency })}>{frequency}</button>
        ))}
      </div>
      <p style={{ marginTop: 10, fontSize: 13, color: "var(--ds-ink-2)" }}>{draft.nextRunAt ? `Next send ${whenLondon(draft.nextRunAt)}` : "No send scheduled."}{draft.lastSentAt ? ` · Last sent ${whenLondon(draft.lastSentAt)}` : ""}</p>
      {letterDeal ? (
        <div className="ds-stack" style={{ marginTop: 12 }}>
          <p style={{ color: "var(--ds-muted)" }}>Edit this email, then send it. The {audience} receives this wording.</p>
          <label className="ds-field">Subject<input value={letter.subject} onChange={(event) => setLetter({ subject: event.target.value, body: letter.body, touched: true })} /></label>
          <label className="ds-field">Message<textarea rows={8} value={letter.body} onChange={(event) => setLetter({ subject: letter.subject, body: event.target.value, touched: true })} /></label>
        </div>
      ) : null}
      {editing ? (
        <div className="ds-stack" style={{ marginTop: 12 }}>
          <label className="ds-field">Template subject<input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} /></label>
          <label className="ds-field">Template message<textarea rows={6} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></label>
        </div>
      ) : letterDeal ? null : (
        <div className="ds-preview" style={{ marginTop: 12, minHeight: 0 }}>
          <strong>{draft.subject}</strong>
          <p style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{draft.body}</p>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setEditing(!editing)}>{editing ? "Close template" : "Edit template"}</button>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending} onClick={() => save(draft, "Template saved.")}>Save template</button>
        <button type="button" className="ds-btn" disabled={pending} onClick={() => start(async () => {
          const saved = await saveCadenceAction({ id: dealId, audience, enabled: draft.enabled, frequency: draft.frequency, subject: draft.subject, body: draft.body });
          if (!saved.ok) { toast.error(saved.message); return; }
          const result = await sendCadenceNowAction({ id: dealId, audience, subject: letterDeal ? letter.subject : undefined, body: letterDeal ? letter.body : undefined });
          if (!result.ok) { toast.error(result.message); return; }
          toast.success("Update sent.");
          router.refresh();
        })}>Send update now</button>
      </div>
    </section>
  );
}

function Replies({ deal }: { deal: DeskDeal }) {
  const router = useRouter();
  const offer = selectedOffer(deal);
  const [filter, setFilter] = useState<"all" | "supplier" | "buyer">("all");
  const [text, setText] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rows = [
    ...(offer?.messages ?? []).filter((message) => message.from === "supplier" && (message.channel === "email" || message.channel === "wechat")).map((message) => ({ id: message.id, at: message.at, side: "supplier" as const, who: offer?.supplierName || "Supplier", channel: message.channel, text: message.text })),
    ...deal.messages.filter((message) => message.from === "buyer" && message.channel === "email").map((message) => ({ id: message.id, at: message.at, side: "buyer" as const, who: buyerLabel(deal), channel: message.channel, text: message.text })),
  ].filter((row) => filter === "all" || row.side === filter).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  const act = (row: (typeof rows)[number]) => {
    const lower = row.text.toLowerCase();
    if (/\bsblc\b/.test(lower)) return { label: "Mark SBLC issued", run: () => saveTrackingAction({ id: deal.id, stage: "sblc_issued", vessel: deal.followUp?.tracking.vessel ?? "", loadPort: deal.followUp?.tracking.loadPort ?? "", eta: deal.followUp?.tracking.eta ?? "" }) };
    if (/\b(vessel|eta|sailed|arrived|loading)\b/.test(lower)) return { label: "Update tracker", run: () => saveTrackingAction({ id: deal.id, stage: deal.followUp?.tracking.stage ?? "sailed", vessel: deal.followUp?.tracking.vessel ?? "", loadPort: deal.followUp?.tracking.loadPort ?? "", eta: deal.followUp?.tracking.eta ?? "" }) };
    if (/\b(coa|tds|certificate|document|bill of lading|\bbl\b)\b/.test(lower)) return { label: "Save documents", run: async () => ({ ok: false as const, message: "No file on this reply." }) };
    return { label: "Reply", run: async () => ({ ok: true as const }) };
  };

  return (
    <section className="ds-card" style={{ padding: 16 }}>
      <div className="ds-head">
        <h2>Replies</h2>
        <div className="ds-tabs">{(["all", "supplier", "buyer"] as const).map((item) => <button key={item} type="button" className="ds-tab" aria-selected={filter === item} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div>
      </div>
      {rows.length === 0 ? <p style={{ marginTop: 12, color: "var(--ds-muted)" }}>No replies yet.</p> : rows.map((row) => {
        const action = act(row);
        return (
          <article key={row.id} style={{ padding: "12px 0", borderTop: "1px solid var(--ds-line-soft)" }}>
            <p style={{ fontSize: 13, color: "var(--ds-muted)" }}>{row.who} · {row.channel === "wechat" ? "WeChat" : "Email"} · {whenLondon(row.at)}</p>
            <p style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{row.text}</p>
            <button type="button" className="ds-btn ds-btn-ghost" style={{ marginTop: 8 }} disabled={pending} onClick={() => {
              if (action.label === "Reply") {
                setTarget(row.id);
                return;
              }
              start(async () => {
                const result = await action.run();
                if (!result.ok) { toast.error(result.message); return; }
                toast.success("Saved.");
                router.refresh();
              });
            }}>{action.label}</button>
            {target === row.id ? (
              <div style={{ marginTop: 8 }}>
                <textarea value={text} onChange={(event) => setText(event.target.value)} style={{ width: "100%", minHeight: 80, borderRadius: 12, border: "1.5px solid var(--ds-input)", padding: 10 }} />
                <button type="button" className="ds-btn" style={{ marginTop: 8 }} disabled={pending || !text.trim()} onClick={() => start(async () => {
                  const result = row.side === "buyer" || !offer
                    ? await sendDeskReplyAction({ id: deal.id, text })
                    : await messageSupplierAction({ id: deal.id, offerId: offer.id, channel: row.channel === "wechat" ? "wechat" : "email", text });
                  if (!result.ok) { toast.error(result.message); return; }
                  setText("");
                  setTarget(null);
                  toast.success("Reply sent.");
                  router.refresh();
                })}>Send</button>
              </div>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
