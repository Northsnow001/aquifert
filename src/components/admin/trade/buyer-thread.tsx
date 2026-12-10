"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { MessageCircle, Pencil, X } from "lucide-react";
import { getBuyerThreadAction, sendBuyerWhatsAppAction } from "@/app/admin/(console)/trade/actions";
import { HandToFirmOffer } from "@/components/admin/desk-inquiries/hand-to-firm-offer";
import { btnGhost, btnPrimary, btnSecondary, textarea } from "@/components/admin/ui";
import { DocumentHistory } from "@/components/admin/trade/document-history";
import { formatStamp } from "@/lib/content-types";
import type { HistoryDocument } from "@/lib/trade/document-history";
import type { BuyerAuditLine } from "@/lib/desk-hitl/audit";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import type { TradeBuyer } from "@/lib/trade/types";

function lineLabel(line: BuyerAuditLine, buyer: TradeBuyer) {
  if (line.role === "system") return line.channel === "email" ? "Email" : "Desk";
  if (line.role === "buyer") return buyer.contactName || buyer.companyName;
  if (line.channel === "email") return "Email";
  if (line.channel === "whatsapp") return "WhatsApp";
  return "Desk";
}

export function BuyerThread({
  buyer,
  onClose,
  onEdit,
}: {
  buyer: TradeBuyer;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [lines, setLines] = useState<BuyerAuditLine[] | null>(null);
  const [documents, setDocuments] = useState<HistoryDocument[]>([]);
  const [error, setError] = useState("");
  const [chat, setChat] = useState({ open: false, handedOff: false, dealId: null as string | null, requestId: "", buyerPrice: null as number | null });
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    setLines(null);
    setError("");
    const pull = () => {
      getBuyerThreadAction({ buyerId: buyer.id, phone: buyer.whatsappE164 ?? "", email: buyer.email }).then((result) => {
        if (!live) return;
        if (!result.ok) setError(result.error);
        setLines(result.lines);
        setDocuments(result.documents ?? []);
        if (result.ok) setChat(result.chat);
      });
    };
    pull();
    const timer = window.setInterval(pull, 8000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [buyer.id, buyer.whatsappE164, buyer.email]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/25" onClick={onClose}>
      <aside className="flex h-full w-full max-w-[560px] flex-col bg-white shadow-[-24px_0_60px_-32px_rgb(16_38_59/0.45)]" onClick={(event) => event.stopPropagation()}>
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">Conversation</p>
            <h2 className="mt-1 truncate text-[18px] font-semibold tracking-[-0.03em] text-ink">{buyer.companyName}</h2>
            <p className="mt-0.5 text-[12.5px] text-mid">
              {buyer.code}
              {buyer.contactName ? ` · ${buyer.contactName}` : ""}
              {buyer.email ? ` · ${buyer.email}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className={btnSecondary} onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button type="button" className={btnGhost} onClick={onClose} aria-label="Close conversation">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f7fa] px-4 py-5">
          <DocumentHistory title="Documents sent" rows={documents} resendTo={buyer.email} />
          {lines === null ? (
            <p className="px-2 text-[13.5px] text-mid">Loading conversation…</p>
          ) : error ? (
            <p className="rounded-xl border border-[#f2d9a0] bg-[#fffaf0] px-4 py-3 text-[13.5px] text-[#7a5200]">{error}</p>
          ) : lines.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-ink shadow-sm">
                <MessageCircle className="h-5 w-5" />
              </span>
              <p className="mt-4 text-[16px] font-semibold text-ink">No messages yet</p>
              <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-mid">
                {buyer.whatsappE164
                  ? "WhatsApp, email and desk events for this buyer will appear here as one audit trail."
                  : "Invite them by email. They tap the WhatsApp link, send a message, and the chat continues here."}
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {lines.map((row) => {
                if (row.role === "system") {
                  return (
                    <li key={row.id} className="px-2">
                      <p className="text-center text-[12px] leading-relaxed text-dim">
                        {row.requestId ? <span className="font-medium text-mid">{displayRfqCode(row.requestId)} · </span> : null}
                        {row.text}
                      </p>
                      {row.dealId ? (
                        <p className="mt-0.5 text-center">
                          <Link href={`/admin/desk/${row.dealId}`} className="text-[11px] font-semibold text-blue no-underline hover:underline">
                            Open desk
                          </Link>
                        </p>
                      ) : null}
                      {row.at ? <p className="mt-0.5 text-center text-[11px] text-dim">{formatStamp(row.at)}</p> : null}
                    </li>
                  );
                }
                const outbound = row.role === "desk";
                return (
                  <li key={row.id} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                    <article
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-[0_8px_24px_-20px_rgb(16_38_59/0.5)] ${
                        outbound ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white text-ink"
                      }`}
                    >
                      <p className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${outbound ? "text-white/55" : "text-dim"}`}>
                        {lineLabel(row, buyer)}
                        {row.requestId ? ` · ${displayRfqCode(row.requestId)}` : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed">{row.text}</p>
                      {row.outboundStatus === "queued" ? (
                        <p className={`mt-1 text-[11px] ${outbound ? "text-white/45" : "text-dim"}`}>Queued</p>
                      ) : null}
                      {row.at ? (
                        <p className={`mt-1.5 text-[11px] ${outbound ? "text-white/45" : "text-dim"}`}>{formatStamp(row.at)}</p>
                      ) : null}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        <footer className="border-t border-border bg-white px-4 py-3">
          {chat.handedOff ? (
            <p className="text-[13px] leading-relaxed text-mid">
              The firm offer agent has this thread
              {chat.requestId ? ` (${displayRfqCode(chat.requestId)})` : ""} and continues the documents from the conversation so far.
            </p>
          ) : chat.open ? (
            <div className="space-y-3">
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const text = draft.trim();
                if (!text) return;
                setSendError("");
                start(async () => {
                  const result = await sendBuyerWhatsAppAction({ buyerId: buyer.id, text });
                  if (!result.ok) {
                    setSendError(result.error);
                    return;
                  }
                  setDraft("");
                  const fresh = await getBuyerThreadAction({ buyerId: buyer.id, phone: buyer.whatsappE164 ?? "", email: buyer.email });
                  if (fresh.ok) {
                    setLines(fresh.lines);
                    setChat(fresh.chat);
                  }
                });
              }}
            >
              <p className="text-[12.5px] leading-relaxed text-mid">
                The RFQ is in. You have this WhatsApp thread through the indication and any negotiation. The agent stays quiet.
              </p>
              <label className="sr-only" htmlFor="buyer-wa-reply">
                Reply on WhatsApp
              </label>
              <textarea
                id="buyer-wa-reply"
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
                  const fresh = await getBuyerThreadAction({ buyerId: buyer.id, phone: buyer.whatsappE164 ?? "", email: buyer.email });
                  if (fresh.ok) {
                    setLines(fresh.lines);
                    setChat(fresh.chat);
                  }
                }}
              />
            ) : (
              <p className="text-[12px] text-dim">The hand-over is on the shortlist once supplier quotes are in.</p>
            )}
            </div>
          ) : (
            <p className="text-[13px] leading-relaxed text-mid">
              This chat stays closed until an RFQ is generated. The agent is still collecting the enquiry.
            </p>
          )}
        </footer>
      </aside>
    </div>
  );
}
