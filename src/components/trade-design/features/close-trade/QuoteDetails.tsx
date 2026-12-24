"use client";

import { Send } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { emailSupplierRequestAction, messageSupplierAction, sendQualityToBuyerAction } from "@/app/admin/(console)/desk/actions";
import { BuyerCopyActions, CertificateFileActions, ProductPhotoActions } from "@/components/admin/document-studio/file-actions";
import { Badge } from "@/components/trade-design/ui/badge";
import { Button } from "@/components/trade-design/ui/button";
import { Input } from "@/components/trade-design/ui/input";
import type { SupplierQuote } from "@/components/trade-design/types";
import { formatSupplierReply } from "@/lib/desk-hitl/supplier-email";
import { answerFor, formPath, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import type { DeskDeal, DeskOffer, OfferChannel } from "@/lib/desk-hitl/types";

const QUALITY = new Set(["COA", "TDS", "Product photos"]);
const SLOT_OF: Record<string, QualitySlot> = { COA: "coa", TDS: "tds", "Product photos": "photos" };

/** Expanded quote row. Request emails the supplier a form; View opens the file on this page. */
export function QuoteDetails({ quote, deal, offer, active = false, onUse }: { quote: SupplierQuote; deal: DeskDeal; offer: DeskOffer; active?: boolean; onUse?: (offerId: string) => void }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState<OfferChannel>(offer.firmOfferRequest ? "email" : offer.channel || (quote.channel === "WeChat" ? "wechat" : quote.channel === "WhatsApp" ? "whatsapp" : "email"));
  const [email, setEmail] = useState(offer.supplierEmail || "");
  const [pending, start] = useTransition();
  const inputId = `msg-${quote.id}`;
  const qualitySent = Boolean(offer.qualityRequest);
  const firmSent = Boolean(offer.firmOfferRequest);
  const qualityBack = (["coa", "tds", "photos"] as const).filter((slot) => answerFor(offer, slot));
  const firmBack = Boolean(answerFor(offer, "firm_offer"));
  const address = email.trim();
  const sendBuyer = (slots: Array<"coa" | "tds" | "photos">) => {
    start(async () => {
      const result = await sendQualityToBuyerAction({ id: deal.id, offerId: offer.id, slots });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  const request = (kind: "quality" | "firm_offer", again = false) => {
    if (!address.includes("@") || address.startsWith("@") || address.endsWith("@")) {
      toast.error("Enter the full supplier email, then request the documents.");
      return;
    }
    start(async () => {
      const result = await emailSupplierRequestAction({ id: deal.id, offerId: offer.id, kind, again, email: address });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  const copy = (token: string) => {
    void navigator.clipboard.writeText(`${window.location.origin}${formPath(token)}`).then(
      () => toast.success("Form link copied."),
      () => toast.error("Could not copy the link."),
    );
  };


  return (
    <div className="bg-surface-muted px-5 py-4">
      {onUse && offer.shortlisted !== false && deal.status !== "closed" && deal.firmOffer?.status !== "sent" ? (
        <div className="mb-4">
          {active ? (
            <p className="text-sm font-semibold">This supplier is selected.</p>
          ) : (
            <Button type="button" variant="blue" size="sm" onClick={() => onUse(offer.id)}>
              Select this supplier
            </Button>
          )}
        </div>
      ) : null}
      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">Documents</p>
          <label className="mt-3 block text-xs font-bold text-ink-muted">
            Supplier email
            <Input className="mt-1" type="text" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@mill.com" />
          </label>
          <div className="mt-3 rounded-xl border border-line bg-white p-3">
            <ul className="flex flex-col gap-2">
              {quote.documents.filter((d) => QUALITY.has(d.type)).map((d) => {
                const slot = SLOT_OF[d.type];
                const back = slot ? Boolean(answerFor(offer, slot)) : false;
                return (
                  <li key={d.type} className="flex flex-col gap-2 text-sm">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{d.type}</span>
                      <span className="flex items-center gap-2">
                        {back && slot && qualityBack.length < 3 ? (
                          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => sendBuyer([slot])}>
                            Send to buyer
                          </Button>
                        ) : null}
                        <Badge tone={d.status === "received" ? "green" : d.status === "requested" ? "orange" : "neutral"}>
                          {d.status === "missing" ? "Missing" : d.status === "requested" ? "Requested" : "Received"}
                        </Badge>
                      </span>
                    </span>
                    {back && (slot === "coa" || slot === "tds") ? <CertificateFileActions dealId={deal.id} offerId={offer.id} slot={slot} original filename={answerFor(offer, slot)?.filename} contentType={answerFor(offer, slot)?.contentType} /> : null}
                    {(slot === "coa" || slot === "tds") && deal.aquifertCopies?.some((item) => item.docId === slot) ? <BuyerCopyActions dealId={deal.id} slot={slot} /> : null}
                    {back && slot === "photos" ? <ProductPhotoActions dealId={deal.id} offer={offer} /> : null}
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {qualityBack.length === 3 ? (
                <Button type="button" variant="blue" size="sm" disabled={pending} onClick={() => sendBuyer(["coa", "tds", "photos"])}>
                  Send to buyer
                </Button>
              ) : null}
              {qualitySent ? null : (
                <Button type="button" variant="blue" size="sm" disabled={pending} onClick={() => request("quality")}>
                  Request these three
                </Button>
              )}
              {qualitySent && qualityBack.length === 0 ? (
                <Button type="button" variant="blue" size="sm" disabled={pending} onClick={() => request("quality", true)}>
                  Send again
                </Button>
              ) : null}
              {offer.qualityRequest ? (
                <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => copy(offer.qualityRequest!.token)}>
                  Copy form link
                </Button>
              ) : null}
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-line bg-white p-3">
            <div className="flex flex-wrap gap-2">
              {firmSent ? null : (
                <Button type="button" variant="blue" size="sm" disabled={pending} onClick={() => request("firm_offer")}>
                  Request firm offer
                </Button>
              )}
              {firmSent && !firmBack ? (
                <Button type="button" variant="blue" size="sm" disabled={pending} onClick={() => request("firm_offer", true)}>
                  Send again
                </Button>
              ) : null}
              {firmSent ? <p className="w-full text-xs text-ink-muted">Ask the supplier to reply to the email with the firm offer. Their reply shows in Messages.</p> : null}
            </div>
            <ul className="mt-3">
              {quote.documents.filter((d) => d.type === "Firm offer").map((d) => (
                <li key={d.type} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold">{d.type}</span>
                  <Badge tone={d.status === "received" ? "green" : d.status === "requested" ? "orange" : "neutral"}>
                    {d.status === "missing" ? "Missing" : d.status === "requested" ? "Requested" : "Received"}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
          {offer.qualityRequest?.round === 2 || offer.firmOfferRequest?.round === 2 ? (
            <p className="mt-2 text-xs text-ink-muted">The same link was sent again. The next upload appears on Trade execution.</p>
          ) : null}
        </div>
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">Terms</p>
          <p className="mt-2 text-sm">{quote.terms || "The buyer has not chosen terms yet."}</p>
        </div>
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">Messages</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className={`rounded-full px-3 py-1 text-xs font-semibold ${channel === "email" ? "bg-navy text-white" : "border border-line"}`} onClick={() => setChannel("email")}>Email</button>
            <button type="button" className={`rounded-full px-3 py-1 text-xs font-semibold ${channel === "wechat" ? "bg-navy text-white" : "border border-line"}`} onClick={() => setChannel("wechat")}>WeChat</button>
            <button type="button" className={`rounded-full px-3 py-1 text-xs font-semibold ${channel === "whatsapp" ? "bg-navy text-white" : "border border-line"}`} onClick={() => setChannel("whatsapp")}>WhatsApp</button>
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const text = message.trim();
              if (!text) return;
              start(async () => {
                const result = await messageSupplierAction({ id: deal.id, offerId: offer.id, channel, text });
                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }
                setMessage("");
                toast.success(channel === "email" ? "Emailed to the supplier." : channel === "whatsapp" ? "Sent on WhatsApp." : "Sent on WeChat.");
                router.refresh();
              });
            }}
          >
            <label htmlFor={inputId} className="sr-only">
              Message {quote.supplierName}
            </label>
            <Input id={inputId} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Message ${quote.supplierName}`} />
            <Button type="submit" variant="blue" size="icon" aria-label="Send message" disabled={pending || !message.trim()}>
              <Send />
            </Button>
          </form>
          {quote.messages.length === 0 ? <p className="mt-3 text-sm text-ink-muted">No messages yet.</p> : null}
          <ul className="mt-3 flex flex-col gap-2">
            {quote.messages.map((m) => {
              const letter = m.author === "supplier" ? formatSupplierReply(m.text, m.subject) : null;
              return (
                <li key={m.at + m.author + m.text.slice(0, 24)} className="rounded-xl border border-line bg-white p-3 text-sm">
                  <p className="text-xs text-ink-muted">
                    {m.at} · {m.author === "supplier" ? quote.supplierName : m.author === "desk" ? "Aquifert" : m.author}
                  </p>
                  {letter?.subject ? <p className="mt-2 text-xs font-semibold text-ink">{letter.subject}</p> : null}
                  <p className="mt-1 whitespace-pre-wrap">{letter ? letter.body : m.text}</p>
                  {m.files?.length ? (
                    <p className="mt-2 flex flex-col gap-1">
                      {m.files.map((file) => (
                        <a key={file.id} href={`/admin/desk/${deal.id}/reply-file/${encodeURIComponent(file.id)}`}>{file.filename}</a>
                      ))}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
