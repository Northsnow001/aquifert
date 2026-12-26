"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addMilestoneAction, saveCadenceAction } from "@/app/admin/(console)/desk/execution/cargo-actions";
import "@/components/admin/trade-book/trade-book.css";
import { GROUP_LABEL, TRIGGER_LABEL, cadenceCounts, isoToLondonLocal, londonLocalToIso } from "@/lib/trade-book/cargo";
import type { BookCadence, BookMilestone, BookTrade, CargoTrigger } from "@/lib/trade-book/types";

const TRIGGERS = Object.keys(TRIGGER_LABEL) as CargoTrigger[];

export function CargoPlan({ trade, cadence, milestones }: { trade: BookTrade; cadence: BookCadence; milestones: BookMilestone[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(milestones);
  const [chase, setChase] = useState(true);
  const [approval, setApproval] = useState(cadence.requireBuyerApproval);
  const [custom, setCustom] = useState("");
  const [pending, start] = useTransition();
  const counts = useMemo(() => cadenceCounts(rows), [rows]);
  const groups = ["pre_shipment", "loading_bl", "voyage", "arrival_discharge"] as const;
  const first = rows.find((row) => row.supplierEnabled);

  function patch(id: string, next: Partial<BookMilestone>) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...next } : row));
  }

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / Cargo in transit · set up the cadence</p>
      <h1>Plan the updates, milestone by milestone</h1>
      <p className="tb-muted">For each milestone, choose whether to ask the supplier a question, send the buyer an update, or both, and when each goes out. Every message can be edited before it is sent.</p>
      <p className="tb-banner">Next: click Start cadence and edit the first email, or Edit email on any milestone.</p>
      <div className="tb-grid">
        <section className="tb-card">
          <table className="tb-table">
            <thead><tr><th>Milestone</th><th>Ask the supplier</th><th>Update the buyer</th><th></th></tr></thead>
            <tbody>
              {groups.map((group) => (
                <FragmentRows key={group} label={GROUP_LABEL[group]} rows={rows.filter((row) => row.group === group)} tradeRef={trade.ref} onPatch={patch} />
              ))}
            </tbody>
          </table>
          <div className="tb-actions" style={{ marginTop: 12 }}>
            <input value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Add a milestone, e.g. Draft survey at load port" aria-label="New milestone" style={{ minHeight: 40, flex: 1 }} />
            <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => {
              const result = await addMilestoneAction(trade.ref, custom);
              if (!result.ok) toast.error(result.message);
              else { setCustom(""); router.refresh(); }
            })}>Add milestone</button>
          </div>
        </section>
        <aside className="tb-side">
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Cadence settings</h2>
            <p className="tb-kicker">SEND FROM</p><p>Aquifert Trade Operations</p>
            <p className="tb-kicker">SUPPLIER</p><p>{trade.supplier.contact}<br />{trade.supplier.email}</p>
            <p className="tb-kicker">BUYER</p><p>{trade.buyer.contact}<br />{trade.buyer.email}</p>
            <p className="tb-kicker">TIME ZONE</p><p>{cadence.timezone}</p>
            <p className="tb-muted">Weekdays, 08:00 to 18:00 in the recipient’s time</p>
            <label className="tb-check"><input type="checkbox" checked={chase} onChange={(event) => setChase(event.target.checked)} /> Chase the supplier if there is no reply after {cadence.chaseAfterDays} days, up to {cadence.chaseMax} times</label>
            <label className="tb-check"><input type="checkbox" checked={approval} onChange={(event) => setApproval(event.target.checked)} /> Draft a buyer update from each supplier reply and wait for approval</label>
          </section>
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Vessel tracking</h2>
            <p>{trade.vesselName || "Vessel to be nominated"}</p>
            <p className="tb-muted">Connected to the mock tracking provider until a live provider is chosen. Milestones set to “When the vessel reaches it” fire from that position.</p>
          </section>
        </aside>
      </div>
      <div className="tb-top" style={{ marginTop: 16 }}>
        <p>{counts.supplier} supplier requests and {counts.buyer} buyer updates across {counts.milestones} milestones.</p>
        <div className="tb-actions">
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
          <button type="button" className="tb-btn primary" disabled={pending} onClick={() => start(async () => {
            const result = await saveCadenceAction({ ref: trade.ref, milestones: rows, chaseAfterDays: chase ? 2 : 0, chaseMax: chase ? 3 : 0, requireBuyerApproval: approval });
            if (!result.ok) { toast.error(result.message); return; }
            router.push(first ? `/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/messages/new?milestone=${first.id}&audience=supplier` : `/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo`);
          })}>Start cadence and edit the first email</button>
        </div>
      </div>
    </div>
  );
}

function FragmentRows({ label, rows, tradeRef, onPatch }: { label: string; rows: BookMilestone[]; tradeRef: string; onPatch: (id: string, next: Partial<BookMilestone>) => void }) {
  if (!rows.length) return null;
  return (
    <>
      <tr><td colSpan={4} className="tb-kicker">{label}</td></tr>
      {rows.map((row) => (
        <tr key={row.id}>
          <td><strong>{row.name}</strong><div className="tb-muted">{row.hint}</div></td>
          <td>
            <button type="button" className="tb-switch" role="switch" aria-checked={row.supplierEnabled} aria-label={`Ask the supplier about ${row.name}`} onClick={() => onPatch(row.id, { supplierEnabled: !row.supplierEnabled })}><span /></button>
            <select disabled={!row.supplierEnabled} value={row.supplierTrigger} aria-label={`When to ask the supplier about ${row.name}`} onChange={(event) => onPatch(row.id, { supplierTrigger: event.target.value as CargoTrigger })}>
              {TRIGGERS.map((trigger) => <option key={trigger} value={trigger}>{TRIGGER_LABEL[trigger]}</option>)}
            </select>
            {row.supplierEnabled && row.supplierTrigger === "at_datetime" ? <input type="datetime-local" aria-label={`When to ask the supplier about ${row.name}, Europe/London`} value={isoToLondonLocal(row.supplierSendAt)} onChange={(event) => onPatch(row.id, { supplierSendAt: londonLocalToIso(event.target.value) })} /> : null}
          </td>
          <td>
            <button type="button" className="tb-switch" role="switch" aria-checked={row.buyerEnabled} aria-label={`Update the buyer about ${row.name}`} onClick={() => onPatch(row.id, { buyerEnabled: !row.buyerEnabled })}><span /></button>
            <select disabled={!row.buyerEnabled} value={row.buyerTrigger} aria-label={`When to update the buyer about ${row.name}`} onChange={(event) => onPatch(row.id, { buyerTrigger: event.target.value as CargoTrigger })}>
              {TRIGGERS.map((trigger) => <option key={trigger} value={trigger}>{TRIGGER_LABEL[trigger]}</option>)}
            </select>
            {row.buyerEnabled && row.buyerTrigger === "at_datetime" ? <input type="datetime-local" aria-label={`When to update the buyer about ${row.name}, Europe/London`} value={isoToLondonLocal(row.buyerSendAt)} onChange={(event) => onPatch(row.id, { buyerSendAt: londonLocalToIso(event.target.value) })} /> : null}
          </td>
          <td><Link href={`/admin/desk/execution/${encodeURIComponent(tradeRef)}/cargo/messages/new?milestone=${row.id}&audience=${row.supplierEnabled ? "supplier" : "buyer"}`}>Edit email</Link></td>
        </tr>
      ))}
    </>
  );
}
