"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { getBuyerThreadAction, sendBuyerWhatsAppAction } from "@/app/admin/(console)/trade/actions";
import { HandToFirmOffer } from "@/components/admin/desk-inquiries/hand-to-firm-offer";
import { btnPrimary, Card, CardHeader, textarea } from "@/components/admin/ui";
import { formatStamp } from "@/lib/content-types";
import type { BuyerAuditLine } from "@/lib/desk-hitl/audit";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export function InquiryChat({
  buyerId,
  phone,
  email,
  name,
  company,
}: {
  buyerId: string;
  phone: string;
  email: string;
  name: string;
  company: string;
}) {
  const [lines, setLines] = useState<BuyerAuditLine[] | null>(null);
  const [error, setError] = useState("");
  const [chat, setChat] = useState({ open: false, handedOff: false, dealId: null as string | null, requestId: "", buyerPrice: null as number | null });
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState("");
  const [pending, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const who = name || company || "Buyer";

  useEffect(() => {
    if (!buyerId) return;
    let live = true;
    const pull = () => {
      getBuyerThreadAction({ buyerId, phone, email }).then((result) => {
        if (!live) return;
        if (!result.ok) setError(result.error);
        setLines(result.lines);
        if (result.ok) setChat(result.chat);
      });
    };
    pull();
    const timer = window.setInterval(pull, 8000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [buyerId, phone, email]);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lines]);

  return (
    <Card>
      <CardHeader title="Buyer chat" meta={phone ? `WhatsApp · ${phone}` : "WhatsApp"} />
      {!buyerId ? (
        <p className="px-5 py-6 text-[13.5px] text-mid">This enquiry is not linked to a buyer, so WhatsApp cannot be sent from here.</p>
      ) : (
        <>
          <div ref={scroller} className="max-h-[420px] space-y-3 overflow-y-auto bg-[#f4f7fa] px-4 py-4">
            {lines === null ? (
              <p className="text-[13.5px] text-mid">Loading conversation…</p>
            ) : error ? (
              <p className="rounded-xl border border-[#f2d9a0] bg-[#fffaf0] px-4 py-3 text-[13.5px] text-[#7a5200]">{error}</p>
            ) : lines.length === 0 ? (
              <p className="text-[13.5px] leading-relaxed text-mid">
                No WhatsApp lines on this buyer yet. A reply you send from here goes straight to {who}.
              </p>
            ) : (
              lines.map((row) => {
                if (row.role === "system") {
                  return (
                    <p key={row.id} className="text-center text-[12px] leading-relaxed text-dim">
                      {row.requestId ? `${displayRfqCode(row.requestId)} · ` : ""}
                      {row.text}
                    </p>
                  );
                }
                const outbound = row.role === "desk";
                return (
                  <div key={row.id} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                    <article className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${outbound ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white text-ink"}`}>
                      <p className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${outbound ? "text-white/55" : "text-dim"}`}>
                        {outbound ? "Desk" : who}
                        {row.requestId ? ` · ${displayRfqCode(row.requestId)}` : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed">{row.text}</p>
                      {row.at ? <p className={`mt-1.5 text-[11px] ${outbound ? "text-white/45" : "text-dim"}`}>{formatStamp(row.at)}</p> : null}
                    </article>
                  </div>
                );
              })
            )}
          </div>
          <div className="border-t border-border px-4 py-3">
            {chat.handedOff ? (
              <p className="text-[13px] leading-relaxed text-mid">
                The firm offer agent has this thread
                {chat.requestId ? ` (${displayRfqCode(chat.requestId)})` : ""}.
              </p>
            ) : chat.open ? (
              <div className="space-y-3">
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const text = draft.trim();
                  if (!text || !buyerId) return;
                  setSendError("");
                  start(async () => {
                    const result = await sendBuyerWhatsAppAction({ buyerId, text });
                    if (!result.ok) {
                      setSendError(result.error);
                      return;
                    }
                    setDraft("");
                    const fresh = await getBuyerThreadAction({ buyerId, phone, email });
                    if (fresh.ok) {
                      setLines(fresh.lines);
                      setChat(fresh.chat);
                    }
                  });
                }}
              >
                <p className="text-[12.5px] leading-relaxed text-mid">
                  The RFQ is in. Write the indication or the negotiation here. It goes to {who} on WhatsApp, and the agent stays quiet.
                </p>
                <label className="sr-only" htmlFor="inquiry-wa-reply">
                  Reply on WhatsApp
                </label>
                <textarea
                  id="inquiry-wa-reply"
                  className={textarea}
                  rows={3}
                  value={draft}
                  placeholder="Reply on WhatsApp"
                  onChange={(event) => setDraft(event.target.value)}
                />
                {sendError ? <p className="text-[12.5px] text-danger">{sendError}</p> : null}
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className={btnPrimary} disabled={pending || !draft.trim()}>
                    {pending ? "Sending…" : "Send"}
                  </button>
                </div>
              </form>
              {chat.dealId ? (
                <HandToFirmOffer
                  dealId={chat.dealId}
                  buyerPrice={chat.buyerPrice}
                  onDone={async () => {
                    const fresh = await getBuyerThreadAction({ buyerId, phone, email });
                    if (fresh.ok) {
                      setLines(fresh.lines);
                      setChat(fresh.chat);
                    }
                  }}
                />
              ) : (
                <p className="text-[12px] text-dim">The hand-over appears once supplier quotes are on a shortlist.</p>
              )}
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-mid">This chat stays closed until an RFQ is generated. The agent is still collecting the enquiry.</p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
