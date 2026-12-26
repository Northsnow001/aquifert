"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { advanceTrackAction, cancelCargoMessageAction, dischargeAction } from "@/app/admin/(console)/desk/execution/cargo-actions";
import "@/components/admin/trade-book/trade-book.css";
import { clock } from "@/lib/trade-book/cargo";
import type { BookAudit, BookCargoMessage, BookMilestone, BookTrade, BookVesselTrack } from "@/lib/trade-book/types";

export function CargoDashboard({ trade, track, milestones, messages, audit }: { trade: BookTrade; track: BookVesselTrack | null; milestones: BookMilestone[]; messages: BookCargoMessage[]; audit: BookAudit[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [outturn, setOutturn] = useState(String(trade.quantityMt));
  const done = milestones.filter((row) => row.status === "done").length;
  const reply = [...messages].reverse().find((row) => row.direction === "from_supplier");
  const draft = reply ? messages.find((row) => row.draftedFromMessageId === reply.id && row.status === "draft") : null;
  const scheduled = messages.filter((row) => row.status === "scheduled");
  const discharged = trade.stage === "discharge_complete";

  return (
    <div className="tb">
      <div className="tb-top">
        <p className="tb-crumb">Trade execution / {trade.ref} / Cargo in transit</p>
        <div className="tb-actions">
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/messages/new?audience=supplier&milestone=${milestones[0]?.id || ""}`}>New supplier request</Link>
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/messages/new?audience=buyer&milestone=${milestones[0]?.id || ""}`}>New buyer update</Link>
          <Link className="tb-btn primary" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/setup`}>Edit cadence</Link>
        </div>
      </div>
      <div className={`tb-banner ${discharged ? "" : "blue"}`}>
        <div>
          <strong>{discharged ? `Discharge complete at ${trade.dischargePort}` : draft ? "A supplier reply is waiting for review" : track?.statusText || "Cadence started"}</strong>
          <div>{discharged ? `${done} of ${milestones.length} milestones are done. The trade summary is ready for the buyer.` : "Supplier replies land in their thread. A buyer update is drafted for approval before it is sent."}</div>
        </div>
        {discharged ? <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/summary`}>Review trade summary</Link> : draft && reply ? <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/threads/${reply.milestoneId}`}>Review reply and buyer update</Link> : null}
      </div>
      <div className="tb-grid">
        <div>
          <section className="tb-card">
            <div className="tb-top"><h2 style={{ margin: 0 }}>{trade.vesselName || "Vessel"} · live position</h2><span className="tb-pill">{track?.statusText || "Waiting"}</span></div>
            <svg viewBox="0 0 640 220" role="img" aria-label="Vessel route" style={{ width: "100%", background: "#eef4fb", borderRadius: 12 }}>
              <path d="M40 40 C 180 30, 260 90, 340 120 S 500 180, 600 170" fill="none" stroke="#9bb7c9" strokeWidth="3" strokeDasharray="6 6" />
              <circle cx={40 + Math.min(560, Math.max(0, ((track?.lon ?? 120) + 20) * 3.2))} cy={40 + Math.min(150, Math.max(0, (40 - (track?.lat ?? 36)) * 2.2))} r="7" fill="#13263a" />
              <text x="28" y="28" fontSize="12">Load</text>
              <text x="560" y="200" fontSize="12">Discharge</text>
            </svg>
            <div className="tb-parties">
              <div><p className="tb-kicker">SPEED</p>{track ? `${track.speedKn} kn · course ${track.courseDeg}°` : "—"}</div>
              <div><p className="tb-kicker">ETA</p>{track?.etaDestination || "—"}{track?.etaPrevious && track.etaPrevious !== track.etaDestination ? ` · was ${track.etaPrevious}` : ""}</div>
              <div><p className="tb-kicker">DISTANCE TO GO</p>{track ? `${track.distanceToGoNm.toLocaleString("en-GB")} nm` : "—"}</div>
              <div><p className="tb-kicker">UPDATED</p>{track?.fetchedAt ? clock(track.fetchedAt) : "—"}</div>
            </div>
            {!discharged ? <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => { const result = await advanceTrackAction(trade.ref); if (!result.ok) toast.error(result.message); else router.refresh(); })}>Refresh vessel position</button> : null}
          </section>
          <section className="tb-card" style={{ marginTop: 16 }}>
            <h2 style={{ marginTop: 0 }}>Milestones and messages</h2>
            <p className="tb-muted">{done} of {milestones.length} milestones done</p>
            {milestones.map((row) => {
              const chips = messages.filter((message) => message.milestoneId === row.id && message.status !== "cancelled");
              return (
                <div key={row.id} className="tb-mile">
                  <div>
                    <strong>{row.name}</strong>
                    <div className="tb-muted">{row.status === "done" ? row.reachedAt.slice(0, 10) : "Planned"}</div>
                    <div className="tb-actions" style={{ marginTop: 6 }}>
                      {chips.map((message) => <span key={message.id} className="tb-pill">{message.direction === "from_supplier" ? "Replied" : message.status === "draft" ? "Draft waiting" : message.status}</span>)}
                    </div>
                  </div>
                  <div className="tb-actions">
                    <Link className="tb-textlink" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/threads/${row.id}`}>Open thread</Link>
                    {chips.filter((message) => message.status === "scheduled").map((message) => <Link key={message.id} className="tb-textlink" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/messages/new?message=${message.id}`}>Edit scheduled</Link>)}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
        <aside className="tb-side">
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Needs your attention</h2>
            {draft && reply ? <p><Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/threads/${reply.milestoneId}`}>Review reply and buyer update</Link></p> : <p className="tb-muted">Nothing is waiting for you.</p>}
          </section>
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Scheduled messages</h2>
            {scheduled.length ? scheduled.map((message) => (
              <p key={message.id}>{message.subject}<br /><span className="tb-muted">{clock(message.scheduledFor)}</span> <Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/messages/new?message=${message.id}`}>Edit</Link> <button type="button" className="tb-btn" onClick={() => start(async () => { await cancelCargoMessageAction(message.id, trade.ref); router.refresh(); })}>Cancel</button></p>
            )) : <p className="tb-muted">No messages left to send.</p>}
          </section>
          {!discharged ? (
            <section className="tb-card">
              <h2 style={{ marginTop: 0 }}>Record discharge</h2>
              <label className="tb-field">Outturn, MT<input value={outturn} onChange={(event) => setOutturn(event.target.value)} /></label>
              <button type="button" className="tb-btn teal" disabled={pending} onClick={() => start(async () => { const result = await dischargeAction(trade.ref, Number(outturn)); if (!result.ok) toast.error(result.message); else router.refresh(); })}>Discharge complete</button>
            </section>
          ) : null}
          <section className="tb-card">
            <div className="tb-top"><h2 style={{ margin: 0 }}>Activity</h2><Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/audit`}>Full audit trail</Link></div>
            {audit.slice(0, 5).map((row) => <p key={row.id}><strong>{row.action}</strong> {row.detail}</p>)}
          </section>
        </aside>
      </div>
    </div>
  );
}
