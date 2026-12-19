"use client";

import { useEffect, useState, useTransition } from "react";
import { MessageCircle, Pencil, X } from "lucide-react";
import { getSupplierThreadAction, sendSupplierThreadAction } from "@/app/admin/(console)/trade/actions";
import { btnGhost, btnSecondary } from "@/components/admin/ui";
import { DocumentHistory } from "@/components/admin/trade/document-history";
import { formatStamp } from "@/lib/content-types";
import type { HistoryDocument } from "@/lib/trade/document-history";
import type { TradeMessage, TradeSupplier } from "@/lib/trade/types";

type Channel = "email" | "whatsapp" | "wechat";

function agentLabel(payload: Record<string, unknown>, channel: string) {
  const key = String(payload.agent ?? "");
  if (key === "wechat-supplier-quote") return "Matt";
  if (key === "wechat-supplier-unknown") return "Supplier desk";
  if (payload.event === "subscribe") return "WeChat follow";
  if (channel === "email") return "Email";
  if (channel === "whatsapp") return "WhatsApp";
  return "WeChat";
}

export function SupplierThread({
  supplier,
  onClose,
  onEdit,
}: {
  supplier: TradeSupplier;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const [messages, setMessages] = useState<TradeMessage[] | null>(null);
  const [documents, setDocuments] = useState<HistoryDocument[]>([]);
  const [error, setError] = useState("");
  const [channel, setChannel] = useState<Channel>(supplier.email ? "email" : supplier.whatsappE164 ? "whatsapp" : "wechat");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  const load = () => {
    getSupplierThreadAction({ supplierId: supplier.id, openid: supplier.wechatOpenid ?? "" }).then((result) => {
      if (!result.ok) setError(result.error);
      setMessages(result.messages);
      setDocuments(result.documents ?? []);
    });
  };

  useEffect(() => {
    let live = true;
    setMessages(null);
    setError("");
    getSupplierThreadAction({ supplierId: supplier.id, openid: supplier.wechatOpenid ?? "" }).then((result) => {
      if (!live) return;
      if (!result.ok) setError(result.error);
      setMessages(result.messages);
      setDocuments(result.documents ?? []);
    });
    return () => {
      live = false;
    };
  }, [supplier.id, supplier.wechatOpenid]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/25" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-[560px] flex-col bg-white shadow-[-24px_0_60px_-32px_rgb(16_38_59/0.45)]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">Supplier thread</p>
            <h2 className="mt-1 truncate text-[18px] font-semibold tracking-[-0.03em] text-ink">{supplier.companyName}</h2>
            <p className="mt-0.5 text-[12.5px] text-mid">
              {supplier.code}
              {supplier.contactName ? ` · ${supplier.contactName}` : ""}
              {supplier.email ? ` · ${supplier.email}` : ""}
              {supplier.whatsappE164 ? ` · ${supplier.whatsappE164}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {onEdit ? (
              <button type="button" className={btnSecondary} onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            ) : null}
            <button type="button" className={btnGhost} onClick={onClose} aria-label="Close conversation">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f7fa] px-4 py-5">
          <DocumentHistory title="Documents received" rows={documents} />
          {messages === null ? (
            <p className="px-2 text-[13.5px] text-mid">Loading conversation…</p>
          ) : error ? (
            <p className="rounded-xl border border-[#f2d9a0] bg-[#fffaf0] px-4 py-3 text-[13.5px] text-[#7a5200]">{error}</p>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-ink shadow-sm">
                <MessageCircle className="h-5 w-5" />
              </span>
              <p className="mt-4 text-[16px] font-semibold text-ink">No messages yet</p>
              <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-mid">
                Write on email, WhatsApp or WeChat. Replies from this supplier appear here.
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {messages.map((row) => {
                const outbound = row.direction === "out";
                return (
                  <li key={row.id} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
                    <article
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-[0_8px_24px_-20px_rgb(16_38_59/0.5)] ${
                        outbound ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white text-ink"
                      }`}
                    >
                      <p className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${outbound ? "text-white/55" : "text-dim"}`}>
                        {outbound ? agentLabel(row.payload, row.channel) : supplier.contactName || supplier.companyName}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed">{row.body}</p>
                      {row.createdAt ? (
                        <p className={`mt-1.5 text-[11px] ${outbound ? "text-white/45" : "text-dim"}`}>{formatStamp(row.createdAt)}</p>
                      ) : null}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <form
          className="border-t border-border px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            const body = text.trim();
            if (!body) return;
            start(async () => {
              const result = await sendSupplierThreadAction({ supplierId: supplier.id, channel, text: body });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setText("");
              setError("");
              load();
            });
          }}
        >
          <div className="mb-2 flex gap-2">
            {(["email", "whatsapp", "wechat"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setChannel(item)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold ${channel === item ? "bg-ink text-white" : "border border-border text-ink"}`}
              >
                {item === "email" ? "Email" : item === "whatsapp" ? "WhatsApp" : "WeChat"}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={`Message ${supplier.companyName}`}
              className="h-10 min-w-0 flex-1 rounded-xl border border-border px-3 text-[13.5px] outline-none"
            />
            <button type="submit" disabled={pending || !text.trim()} className="h-10 rounded-full bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-50">
              Send
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
