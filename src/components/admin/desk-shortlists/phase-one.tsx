"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  addPackPhotoAction,
  setPackCertificateAction,
  closeDealAction,
  confirmIndicationAction,
  continueWithoutIndicationAction,
  markSupplierDocumentAction,
  messageSupplierAction,
  rejectFirmOfferAction,
  removeFoAttachmentAction,
  saveFirmEmailAction,
  saveFirmOfferDraftAction,
  saveIndicationDraftAction,
  selectSupplierOfferAction,
  sendDeskReplyAction,
  sendFirmOfferDraftToMeAction,
  sendFirmOfferToBuyerAction,
  sendMillFirmOfferAction,
  setBuyerPlanAction,
  setOfferShortlistAction,
  uploadFoAttachmentAction,
} from "@/app/admin/(console)/desk/actions";
import { bestPrice, buyerMessages, chosenBy, docCount, money, offerChecks, whenLondon } from "@/components/admin/desk-shortlists/present";
import { SupplierRequests } from "@/components/admin/desk-shortlists/supplier-requests";
import { indicationDraftText, firmOfferSubject, isLegacyIndication } from "@/lib/desk-hitl/gates";
import { shownFileName } from "@/lib/desk-hitl/photo-name";
import { applyMargin, recommendedOffer } from "@/lib/desk-hitl/logic";
import { applyFirmOfferEditor, valuesFromPi, type PiEditorValues } from "@/lib/desk-hitl/pi";
import { firmOfferDraftFromDeal } from "@/lib/firm-order/from-deal";
import { fillBlankOrderFromLetter, firmOfferEmailFromMarkdown, firmOfferLetterMarkdown, offerLabelsForField, writeOfferLines } from "@/lib/firm-order/offer-email";
import { FO_ATTACHMENT_KINDS, FO_ATTACHMENT_LABEL, type BuyerPlan, type DeskDeal, type DeskOffer, type FoAttachmentKind, type OfferChannel } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const CHANNEL: Record<OfferChannel, string> = { email: "Email", wechat: "WeChat", whatsapp: "WhatsApp" };
const CHECKS = [
  { kind: "coa" as const, label: "COA" },
  { kind: "tds" as const, label: "TDS" },
  { kind: "photos" as const, label: "Product photos" },
  { kind: "firmOffer" as const, label: "Firm offer" },
];
const emptyValues: PiEditorValues = {
  buyerName: "", buyerEmail: "", buyerPhone: "", product: "", specification: "", quantityMt: "", unitPrice: "", packing: "",
  incoterm: "", loadPort: "", dischargePort: "", origin: "", shipping: "", paymentTerms: "", additionalInformation: "", invoiceNumber: "", invoiceDate: "",
  inspection: "",
};

function channelOf(offer: DeskOffer): OfferChannel {
  return offer.channel ?? (offer.wechatOpenId ? "wechat" : "email");
}

export function PhaseOne({
  deal,
  template,
  showQuotes = true,
  showThread = true,
  showFirmOffer = true,
  offerId: offerIdProp,
  onOfferId,
}: {
  deal: DeskDeal;
  template: string;
  showQuotes?: boolean;
  showThread?: boolean;
  showFirmOffer?: boolean;
  offerId?: string;
  onOfferId?: (offerId: string) => void;
}) {
  const router = useRouter();
  const waiting = deal.status === "waiting_desk";
  const zero = deal.buyerPlan === "aq_zero";
  const [offerIdState, setOfferIdState] = useState(deal.selectedOfferId ?? "");
  const offerId = offerIdProp ?? offerIdState;
  const setOfferId = (id: string) => {
    if (offerIdProp == null) setOfferIdState(id);
    onOfferId?.(id);
    if (onOfferId || !id || id === offerId) return;
    start(async () => {
      const result = await selectSupplierOfferAction({ id: deal.id, offerId: id });
      if (!result.ok) {
        setOfferIdState(offerId);
        toast.error(result.message);
        return;
      }
      toast.success("Supplier selected.");
      router.refresh();
    });
  };
  const [openId, setOpenId] = useState<string | null>(null);
  const fixed = !zero && deal.marginPerMt != null;
  const [margin, setMargin] = useState(zero ? "0" : fixed ? "" : deal.marginPct != null ? String(deal.marginPct) : "8");
  const [perMt, setPerMt] = useState(deal.marginPerMt != null ? String(deal.marginPerMt) : "");
  const [plan, setPlan] = useState<BuyerPlan>(deal.buyerPlan ?? "aq_one");
  const [pending, start] = useTransition();
  const offer = (deal.offers ?? []).find((item) => item.id === offerId) ?? null;
  const priced = offer && !zero ? applyMargin(offer.unitPrice, margin.trim() === "" ? null : Number(margin), perMt.trim() === "" ? null : Number(perMt)) : null;
  const preview = priced && !("error" in priced) ? priced.buyerPrice : zero && offer ? offer.unitPrice : null;
  const priceText = preview != null && offer ? money(preview, offer.currency) : "";
  const generated = useMemo(() => (offer && priceText ? indicationDraftText({ ...deal, selectedOfferId: offer.id }, template, priceText) : ""), [deal, offer, priceText, template]);
  const savedDraft = deal.indicationDraft?.text ?? "";
  const replaceLegacy = deal.status === "waiting_desk" && (isLegacyIndication(savedDraft) || (Boolean(savedDraft) && !/^Specification:/m.test(savedDraft)));
  const [draft, setDraft] = useState(replaceLegacy ? generated || savedDraft : savedDraft || generated);
  const [draftEdited, setDraftEdited] = useState(Boolean(savedDraft) && !replaceLegacy && savedDraft !== generated);

  const applyGenerated = (next: string) => {
    if (!next) return;
    if (draftEdited && draft.trim() && draft.trim() !== next.trim()) {
      const replace = window.confirm("The price in the indication has changed. Replace your edits with the new price?");
      if (!replace) return;
    }
    setDraft(next);
    setDraftEdited(false);
  };

  const draftedFor = useRef(offerId);
  useEffect(() => {
    if (draftedFor.current === offerId) return;
    draftedFor.current = offerId;
    if (!offer || !priceText) return;
    applyGenerated(indicationDraftText({ ...deal, selectedOfferId: offer.id }, template, priceText));
  }, [offerId, offer, priceText, deal, template]);

  const usePercent = (value: string) => {
    setMargin(value);
    setPerMt("");
    if (!offer) return;
    const next = applyMargin(offer.unitPrice, value.trim() === "" ? null : Number(value), null);
    if ("error" in next) return;
    applyGenerated(indicationDraftText({ ...deal, selectedOfferId: offer.id }, template, money(next.buyerPrice, offer.currency)));
  };

  const useAmount = (value: string) => {
    setPerMt(value);
    setMargin("");
    if (!offer) return;
    const next = applyMargin(offer.unitPrice, null, value.trim() === "" ? null : Number(value));
    if ("error" in next) return;
    applyGenerated(indicationDraftText({ ...deal, selectedOfferId: offer.id }, template, money(next.buyerPrice, offer.currency)));
  };
  const lowest = bestPrice(deal.offers ?? []);
  const recommendation = recommendedOffer(deal.offers ?? []);
  const linkedOfferId = offerId || deal.selectedOfferId || recommendation?.id || "";
  const choiceOpen = deal.status !== "closed" && deal.firmOffer?.status !== "sent";
  const who = chosenBy(deal, offer);

  return (
    <div className="ds-stack">
      <section className="ds-card" style={{ padding: 16 }}>
        <div className="ds-head">
          <div>
            <h2>Supplier and margin</h2>
            <p style={{ color: "var(--ds-muted)", marginTop: 4 }}>{offer ? `Who chose: ${who}. ` : "Select a supplier. The lowest price is a recommendation, not the choice. "}Supplier names stay on the desk.</p>
          </div>
          <label className="ds-field" style={{ minWidth: 180 }}>
            Buyer plan
            <select
              value={plan}
              disabled={pending}
              onChange={(event) => {
                const next = event.target.value as BuyerPlan;
                setPlan(next);
                if (next === "aq_zero") setMargin("0");
                start(async () => {
                  const result = await setBuyerPlanAction({ id: deal.id, plan: next });
                  if (!result.ok) {
                    toast.error(result.message);
                    setPlan(deal.buyerPlan ?? "aq_one");
                    return;
                  }
                  toast.success(next === "aq_zero" ? "AQ Zero: margin locked at 0%." : "Buyer plan saved.");
                  router.refresh();
                });
              }}
            >
              <option value="aq_one">AQ ONE</option>
              <option value="aq_zero">AQ Zero</option>
              <option value="aq_analytics">AQ Flow</option>
            </select>
          </label>
        </div>
        {choiceOpen ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
            {(deal.offers ?? []).filter((item) => item.shortlisted !== false).map((item) => {
              const on = item.id === offerId;
              const recommended = recommendation?.id === item.id;
              return (
                <button key={item.id} type="button" className={on ? "ds-btn" : "ds-btn ds-btn-ghost"} disabled={pending || on} onClick={() => setOfferId(item.id)}>
                  {on ? "Selected" : "Select"} · {item.supplierName} · {money(item.unitPrice, item.currency)}{recommended ? " · Lowest" : ""}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="ds-facts" style={{ marginTop: 14 }}>
          <div className="ds-fact"><dt>SUPPLIER COST</dt><dd>{offer ? `${money(offer.unitPrice, offer.currency)} / MT` : "—"}</dd></div>
          <div className="ds-fact"><dt>MARGIN</dt><dd>{zero ? "0%" : priced && !("error" in priced) ? (priced.marginPerMt != null ? `${money(priced.marginPerMt, offer?.currency || "USD")} / MT` : `${priced.marginPct}%`) : "—"}</dd></div>
          <div className="ds-fact"><dt>BUYER PRICE</dt><dd>{priceText ? `${priceText} / MT` : "—"}</dd></div>
        </div>
        {waiting ? (
          <div style={{ marginTop: 14 }}>
            {zero ? (
              <button type="button" className="ds-btn" disabled={pending || !offer || offer.shortlisted === false} onClick={() => start(async () => {
                const result = await continueWithoutIndicationAction({ id: deal.id, offerId });
                if (!result.ok) { toast.error(result.message); return; }
                toast.success("Indication skipped. Continue on the firm offer when the terms are ready.");
                router.refresh();
              })}>Continue without an indication</button>
            ) : (
              <div className="ds-stack">
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <label className="ds-field" style={{ maxWidth: 160 }}>
                    Margin %
                    <input inputMode="decimal" value={margin} onChange={(event) => usePercent(event.target.value)} />
                  </label>
                  <label className="ds-field" style={{ maxWidth: 180 }}>
                    Fixed amount / MT
                    <input inputMode="decimal" value={perMt} onChange={(event) => useAmount(event.target.value)} placeholder="Amount" />
                  </label>
                </div>
                {priced && "error" in priced ? <p style={{ color: "var(--ds-muted)", margin: 0 }}>{priced.error}</p> : null}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="ds-btn" disabled={pending || !draft.trim() || !linkedOfferId} onClick={() => start(async () => {
                    const result = await confirmIndicationAction({ id: deal.id, offerId: linkedOfferId, marginPct: margin.trim() === "" ? null : Number(margin), marginPerMt: perMt.trim() === "" ? null : Number(perMt), text: draft });
                    if (!result.ok) { toast.error(result.message); return; }
                    toast.success("Indication sent.");
                    router.refresh();
                  })}>Send indication</button>
                  <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || !draft.trim()} onClick={() => start(async () => {
                    const result = await saveIndicationDraftAction({ id: deal.id, offerId: linkedOfferId, marginPct: margin.trim() === "" ? null : Number(margin), marginPerMt: perMt.trim() === "" ? null : Number(perMt), text: draft });
                    if (!result.ok) { toast.error(result.message); return; }
                    toast.success("Draft saved.");
                    router.refresh();
                  })}>Save draft</button>
                </div>
                <label className="ds-field">
                  Indication to the buyer
                  <textarea rows={8} value={draft} onChange={(event) => { setDraft(event.target.value); setDraftEdited(true); }} />
                </label>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {showQuotes ? <section className="ds-card">
        <div style={{ padding: "14px 16px" }}><h2>Supplier quotes</h2></div>
        <div className="ds-table-wrap">
          <table>
            <thead>
              <tr>
                <th>SUPPLIER</th><th>PRODUCT</th><th>SPECIFICATION</th><th>PRICE / MT</th><th>VS BEST</th><th>QUANTITY</th><th>CHANNEL</th><th>RECEIVED</th><th>DOCUMENTS</th><th>SHORTLIST</th>
              </tr>
            </thead>
            <tbody>
              {(deal.offers ?? []).map((item) => {
                const on = item.shortlisted !== false;
                const gap = lowest == null ? "—" : item.unitPrice === lowest ? "Lowest" : `+${money(item.unitPrice - lowest, item.currency)}`;
                return (
                  <tr key={item.id} className={openId === item.id ? "ds-open" : undefined} onClick={() => setOpenId(openId === item.id ? null : item.id)} style={{ cursor: "pointer" }}>
                    <td><strong>{item.supplierName}</strong>{item.id === offerId ? <div style={{ fontSize: 12, color: "var(--ds-blue)" }}>Selected</div> : null}</td>
                    <td>{item.product || deal.product || "—"}</td>
                    <td>{shownSpecification(deal.product, deal.specification) || "to confirm"}</td>
                    <td className="ds-mono">{money(item.unitPrice, item.currency)}</td>
                    <td>{gap}</td>
                    <td>{item.quantityMt ?? deal.quantityMt ?? "—"} MT</td>
                    <td>{CHANNEL[channelOf(item)]}</td>
                    <td>{item.receivedAt ? whenLondon(item.receivedAt) : "—"}</td>
                    <td>{docCount(item)} of 4</td>
                    <td onClick={(event) => event.stopPropagation()}>
                      {waiting ? (
                        <button type="button" className="ds-btn ds-btn-ghost" style={{ minHeight: 36, padding: "0 10px" }} disabled={pending} onClick={() => {
                          start(async () => {
                            const result = await setOfferShortlistAction({ id: deal.id, offerId: item.id, shortlisted: !on });
                            if (!result.ok) { toast.error(result.message); return; }
                            toast.success(on ? `${item.supplierName} was removed from the shortlist.` : `${item.supplierName} is on the shortlist.`);
                            router.refresh();
                          });
                        }}>{on ? "Remove" : "Add"}</button>
                      ) : (
                        <span>{on ? "On shortlist" : "Off"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {(deal.offers ?? []).length === 0 ? <p style={{ padding: 16, color: "var(--ds-muted)" }}>No quotes on this shortlist yet.</p> : null}
        {(() => {
          const open = (deal.offers ?? []).find((item) => item.id === openId);
          return open ? <QuoteDetail deal={deal} item={open} onUse={() => setOfferId(open.id)} /> : null;
        })()}
      </section> : null}

      {showFirmOffer ? <FirmOffer deal={deal} /> : null}
      {showThread ? <BuyerThread deal={deal} /> : null}
    </div>
  );
}

function QuoteDetail({ deal, item, onUse }: { deal: DeskDeal; item: DeskOffer; onUse: () => void }) {
  const router = useRouter();
  const [channel, setChannel] = useState<OfferChannel>(channelOf(item));
  const [text, setText] = useState("");
  const [docName, setDocName] = useState("");
  const [docHref, setDocHref] = useState("");
  const [docKind, setDocKind] = useState<(typeof CHECKS)[number]["kind"]>("coa");
  const [pending, start] = useTransition();

  return (
    <div style={{ padding: 16, borderTop: "1px solid var(--ds-line)", display: "grid", gap: 16 }}>
      <div>
        <p style={{ fontWeight: 700 }}>{(deal.incoterm || deal.execution?.incoterm || "").trim() || "The buyer has not chosen terms yet."}</p>
        <p style={{ color: "var(--ds-muted)", marginTop: 4 }}>{[item.loadPort, item.destination].filter(Boolean).join(" · ") || "No route on the quote."}</p>
        {deal.status === "waiting_desk" && item.shortlisted !== false ? <button type="button" className="ds-btn" style={{ marginTop: 10 }} onClick={onUse}>Use this supplier</button> : null}
      </div>
      <SupplierRequests deal={deal} offer={item} />
      <div>
        <div className="ds-split" style={{ marginTop: 10 }}>
          <label className="ds-field">Document<select value={docKind} onChange={(event) => setDocKind(event.target.value as typeof docKind)}>{CHECKS.map((check) => <option key={check.kind} value={check.kind}>{check.label}</option>)}</select></label>
          <label className="ds-field">File name<input value={docName} onChange={(event) => setDocName(event.target.value)} /></label>
          <label className="ds-field">Link<input value={docHref} onChange={(event) => setDocHref(event.target.value)} placeholder="Optional link" /></label>
        </div>
        <button type="button" className="ds-btn ds-btn-ghost" style={{ marginTop: 8 }} disabled={pending || !docName.trim()} onClick={() => start(async () => {
          const result = await markSupplierDocumentAction({ id: deal.id, offerId: item.id, kind: docKind, filename: docName.trim(), href: docHref.trim() });
          if (!result.ok) { toast.error(result.message); return; }
          setDocName("");
          setDocHref("");
          toast.success("Marked received.");
          router.refresh();
        })}>Mark received</button>
      </div>
      <div>
        <p style={{ fontWeight: 700, marginBottom: 8 }}>Messages with this supplier</p>
        {(item.messages ?? []).length === 0 ? <p style={{ color: "var(--ds-muted)" }}>No messages on this trade yet.</p> : (item.messages ?? []).map((message) => (
          <p key={message.id} style={{ marginTop: 8 }}><span style={{ color: "var(--ds-faint)", fontSize: 12 }}>{whenLondon(message.at)} · {CHANNEL[message.channel]} · {message.actor || message.from}</span><br />{message.text}</p>
        ))}
        <div className="ds-split" style={{ marginTop: 10 }}>
          <label className="ds-field">Channel<select value={channel} onChange={(event) => setChannel(event.target.value as OfferChannel)}><option value="email">Email</option><option value="wechat">WeChat</option><option value="whatsapp">WhatsApp</option></select></label>
          <label className="ds-field">Message<textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} /></label>
        </div>
        <button type="button" className="ds-btn" style={{ marginTop: 8 }} disabled={pending || !text.trim()} onClick={() => start(async () => {
          const result = await messageSupplierAction({ id: deal.id, offerId: item.id, channel, text });
          if (!result.ok) { toast.error(result.message); return; }
          setText("");
          toast.success("Saved on this trade.");
          router.refresh();
        })}>Send</button>
      </div>
    </div>
  );
}

function letterFrom(order: NonNullable<ReturnType<typeof firmOfferDraftFromDeal>>, values: PiEditorValues, note: string) {
  const next = applyFirmOfferEditor(order, values);
  if ("error" in next) return "";
  return firmOfferLetterMarkdown({ order: next, note });
}

export function NegotiationFirmOffer({ deal }: { deal: DeskDeal }) {
  return <FirmOffer deal={deal} />;
}

function FirmOffer({ deal }: { deal: DeskDeal }) {
  const drafted = firmOfferDraftFromDeal(deal);
  const savedLetter = deal.firmEmail?.body?.trim() || "";
  const order = drafted && savedLetter ? fillBlankOrderFromLetter(drafted, savedLetter) : drafted;
  const router = useRouter();
  const letter = useRef<HTMLTextAreaElement>(null);
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<FoAttachmentKind>("coa");
  const [mode, setMode] = useState<"write" | "markdown" | "preview">("write");
  const opening = deal.firmEmail?.note || "";
  const [subject, setSubject] = useState(deal.firmEmail?.subject || firmOfferSubject(deal));
  const [note, setNote] = useState(opening);
  const [values, setValues] = useState<PiEditorValues>(() => {
    const seeded = order ? valuesFromPi(order) : emptyValues;
    return { ...seeded, buyerName: seeded.buyerName || deal.buyerName || "", buyerEmail: seeded.buyerEmail || deal.buyerEmail || "", buyerPhone: seeded.buyerPhone || deal.buyerPhone || "" };
  });
  const [body, setBody] = useState(() => {
    const saved = deal.firmEmail?.body?.trim() || "";
    const fresh = order ? letterFrom(order, values, opening) : "";
    return saved || fresh;
  });
  const sentOffer = deal.firmOffer?.status === "sent";
  useEffect(() => {
    if (sessionStorage.getItem("aq-focus-firm-offer") !== deal.id) return;
    sessionStorage.removeItem("aq-focus-firm-offer");
    document.getElementById("firm-offer")?.scrollIntoView({ block: "start" });
  }, [deal.id]);
  useEffect(() => {
    if (deal.buyerPrice == null || sentOffer) return;
    const current = firmOfferDraftFromDeal(deal);
    if (!current) return;
    const nextPrice = String(deal.buyerPrice);
    setValues((prev) => (prev.unitPrice === nextPrice ? prev : { ...prev, unitPrice: nextPrice }));
    setBody((prev) => {
      if (prev.trim()) return prev;
      const next = letterFrom(current, { ...valuesFromPi(current), unitPrice: nextPrice }, opening);
      return next === prev ? prev : next;
    });
  }, [deal, sentOffer, opening]);
  const flags = offerChecks(deal);
  if (!order || deal.status === "waiting_desk") {
    return <section className="ds-card" style={{ padding: 16 }}><h2>Firm offer</h2><p style={{ color: "var(--ds-muted)", marginTop: 6 }}>The firm offer is prepared after a supplier is chosen.</p></section>;
  }
  const closed = deal.status === "closed";
  const set = (id: keyof PiEditorValues, value: string) => {
    setValues((prev) => {
      const next = { ...prev, [id]: value };
      const drafted = applyFirmOfferEditor(order, next);
      const sync = offerLabelsForField(id);
      if (!("error" in drafted) && (sync.greeting || sync.labels.length)) {
        setBody((current) => writeOfferLines(current, drafted, sync.labels, sync.greeting));
      }
      return next;
    });
  };
  const wrap = (before: string, after: string) => {
    const field = letter.current;
    if (!field) return;
    const start = field.selectionStart ?? body.length;
    const end = field.selectionEnd ?? body.length;
    setBody(`${body.slice(0, start)}${before}${body.slice(start, end)}${after}${body.slice(end)}`);
  };
  const run = (work: () => Promise<{ ok: boolean; message?: string }>, success: string) => {
    start(async () => {
      try {
        const result = await work();
        if (!result?.ok) { toast.error(result?.message || "That did not save."); return; }
        toast.success(success);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error && error.message ? error.message : "That did not finish. Wait a moment and try again.");
      }
    });
  };

  return (
    <section id="firm-offer" className="ds-card" style={{ padding: 16 }}>
      <h2>Firm offer</h2>
      <p style={{ color: "var(--ds-muted)", marginTop: 4 }}>Send this to the buyer. Supplier name and cost stay off it.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <button type="button" className="ds-btn" disabled={pending || closed} onClick={() => {
          const who = values.buyerEmail.trim() || values.buyerName.trim() || deal.buyerName || "the buyer";
          if (!window.confirm(`Send the firm offer to ${who}? This is a firm offer. It is not sent until you confirm.`)) return;
          run(() => sendFirmOfferToBuyerAction({ id: deal.id, values, subject, note, body }), "Firm offer sent.");
        }}>Send firm offer</button>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => run(() => saveFirmOfferDraftAction({ id: deal.id, values, subject, note: "", body }), "Firm offer saved.")}>Save offer</button>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => run(() => saveFirmEmailAction({ id: deal.id, subject, note, body }), "Email draft saved.")}>Save email draft</button>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => run(() => sendFirmOfferDraftToMeAction({ id: deal.id, values, subject, note, body }), "Draft emailed to you.")}>Send to my email</button>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => setBody(letterFrom(order, values, note))}>Reload letter</button>
        {deal.firmOffer?.status === "sent" ? <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => run(async () => {
          const result = await sendMillFirmOfferAction({ id: deal.id });
          return result.ok ? { ok: true } : result;
        }, "Firm offer emailed to the supplier at mill price.")}>Email supplier</button> : null}
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending || closed} onClick={() => run(() => rejectFirmOfferAction({ id: deal.id }), "Back to negotiate.")}>Back to negotiate</button>
        <button type="button" className="ds-btn ds-btn-bad" disabled={pending || closed} onClick={() => run(() => closeDealAction({ id: deal.id }), `${displayRfqCode(deal.requestId)} closed. The trade id is kept.`)}>Close request</button>
      </div>
      <div className="ds-checks" style={{ marginTop: 12 }}>
        <strong>Checks before you send</strong>
        {flags.length ? <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{flags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p style={{ marginTop: 6 }}>No difference found between the supplier quote, the thread and this firm offer.</p>}
      </div>
      <div className="ds-split" style={{ marginTop: 16 }}>
        <div className="ds-stack">
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ds-muted)" }}>BUYER</p>
          <Field caption="Name" value={values.buyerName} onChange={(value) => set("buyerName", value)} />
          <Field caption="Email" value={values.buyerEmail} onChange={(value) => set("buyerEmail", value)} />
          <Field caption="Phone" value={values.buyerPhone} onChange={(value) => set("buyerPhone", value)} />
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ds-muted)" }}>LINE</p>
          <Field caption="Product" value={values.product} onChange={(value) => set("product", value)} />
          <Field caption="Specification" value={values.specification} onChange={(value) => set("specification", value)} />
          <Field caption="Quantity MT" value={values.quantityMt} onChange={(value) => set("quantityMt", value)} />
          <Field caption="Buyer price / MT" value={values.unitPrice} onChange={(value) => set("unitPrice", value)} />
          <Field caption="Packing" value={values.packing} onChange={(value) => set("packing", value)} />
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ds-muted)" }}>LOGISTICS</p>
          <Field caption="Incoterm" value={values.incoterm} onChange={(value) => set("incoterm", value)} />
          <Field caption="Load port" value={values.loadPort} empty={!values.loadPort.trim()} onChange={(value) => set("loadPort", value)} />
          <Field caption="Inspection" value={values.inspection ?? ""} empty={!(values.inspection ?? "").trim()} onChange={(value) => set("inspection", value)} />
          <Field caption="Discharge" value={values.dischargePort} onChange={(value) => set("dischargePort", value)} />
          <Field caption="Origin" value={values.origin} onChange={(value) => set("origin", value)} />
          <Field caption="Shipping window" value={values.shipping} onChange={(value) => set("shipping", value)} />
          <Field caption="Free days" value={values.freeDays ?? ""} onChange={(value) => set("freeDays", value)} />
          <Field caption="Law" value={values.law ?? ""} onChange={(value) => set("law", value)} />
          <Field caption="Validity" value={values.validity ?? ""} onChange={(value) => set("validity", value)} />
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ds-muted)" }}>PAYMENT</p>
          <label className="ds-field">Payment terms<textarea value={values.paymentTerms} onChange={(event) => set("paymentTerms", event.target.value)} /></label>
          <label className="ds-field">Additional information<textarea value={values.additionalInformation} onChange={(event) => set("additionalInformation", event.target.value)} /></label>
        </div>
        <div className="ds-stack">
          <div className="ds-tabs" role="tablist">
            {(["write", "markdown", "preview"] as const).map((item) => (
              <button key={item} type="button" className="ds-tab" aria-selected={mode === item} onClick={() => setMode(item)}>{item[0].toUpperCase() + item.slice(1)}</button>
            ))}
          </div>
          {mode === "write" ? (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="ds-btn ds-btn-ghost" onClick={() => wrap("**", "**")}>Bold</button>
              <button type="button" className="ds-btn ds-btn-ghost" onClick={() => wrap("*", "*")}>Italic</button>
            </div>
          ) : null}
          {mode === "preview" ? <div className="ds-preview">{body || "Nothing written yet."}</div> : (
            <textarea ref={letter} className={mode === "markdown" ? "ds-mono" : undefined} style={{ minHeight: 280, border: "1.5px solid var(--ds-input)", borderRadius: 12, padding: 12, font: "inherit" }} value={body} onChange={(event) => setBody(event.target.value)} />
          )}
          <iframe title="Email review" className="ds-pdf" style={{ height: 280 }} srcDoc={body.trim() ? firmOfferEmailFromMarkdown(body).html : "<p>Nothing to review yet.</p>"} />
          <Field caption="Email subject" value={subject} onChange={setSubject} />
          <div>
            <p style={{ fontWeight: 700, marginBottom: 8 }}>Pack files for the buyer</p>
            <p style={{ margin: "0 0 8px", color: "var(--ds-muted)" }}>Tick the Aquifert COA, the Aquifert TDS, and the product photos that should go with the firm offer. The COA and TDS are the buyer copy saved from Document Studio. Only a ticked file is attached.</p>
            <PackPhotos deal={deal} pending={pending} closed={closed} onAdd={(offerId, fileId) => run(() => addPackPhotoAction({ id: deal.id, offerId, fileId }), "Photo added to the pack.")} onRemove={(attachmentId) => run(() => removeFoAttachmentAction({ id: deal.id, attachmentId }), "Removed from the pack.")} onCertificate={(kind, attached) => run(() => setPackCertificateAction({ id: deal.id, kind, attached }), attached ? "Certificate added to the pack." : "Certificate removed from the pack.")} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
              <label className="ds-field">Type<select value={kind} onChange={(event) => setKind(event.target.value as FoAttachmentKind)}>{FO_ATTACHMENT_KINDS.map((item) => <option key={item} value={item}>{FO_ATTACHMENT_LABEL[item]}</option>)}</select></label>
              <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" disabled={pending || closed} onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                start(async () => {
                  const form = new FormData();
                  form.set("id", deal.id);
                  form.set("kind", kind);
                  form.set("file", file);
                  const result = await uploadFoAttachmentAction(form);
                  if (!result.ok) { toast.error(result.message); return; }
                  toast.success("Attached.");
                  router.refresh();
                });
              }} />
            </div>
            {(deal.foPack?.attachments ?? []).map((file) => (
              <p key={file.id} style={{ marginTop: 8 }}><a href={`/admin/desk/${deal.id}/fo-file/${file.id}`}>{FO_ATTACHMENT_LABEL[file.kind]} — {shownFileName(file)}</a> <button type="button" className="ds-btn ds-btn-bad" style={{ minHeight: 36 }} onClick={() => run(() => removeFoAttachmentAction({ id: deal.id, attachmentId: file.id }), "Removed from the pack.")}>Remove</button></p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PackPhotos({ deal, pending, closed, onAdd, onRemove, onCertificate }: { deal: DeskDeal; pending: boolean; closed: boolean; onAdd: (offerId: string, fileId: string) => void; onRemove: (attachmentId: string) => void; onCertificate: (kind: "coa" | "tds", attached: boolean) => void }) {
  const offer = (deal.offers ?? []).find((item) => item.id === deal.selectedOfferId);
  const photos = offer?.documents?.photos ?? [];
  const selected = new Set((deal.foPack?.attachments ?? []).map((file) => file.id));
  if (!offer) return null;
  return (
    <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
      {(["coa", "tds"] as const).map((kind) => {
        const attachmentId = `preload-${offer.id}-${kind}`;
        const on = selected.has(attachmentId);
        const ready = Boolean(deal.aquifertCopies?.some((item) => item.docId === kind));
        return (
          <label key={kind} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input
              type="checkbox"
              checked={on}
              disabled={pending || closed || (!ready && !on)}
              onChange={() => onCertificate(kind, !on)}
            />
            Aquifert {kind === "coa" ? "COA" : "TDS"}
          </label>
        );
      })}
      {photos.map((photo) => {
        const attachmentId = photo.fileId ? `photo-${photo.fileId}` : "";
        const on = attachmentId ? selected.has(attachmentId) : false;
        return (
          <label key={photo.href} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input
              type="checkbox"
              checked={on}
              disabled={pending || closed || !photo.fileId}
              onChange={() => {
                if (!offer || !photo.fileId) return;
                if (on) onRemove(attachmentId);
                else onAdd(offer.id, photo.fileId);
              }}
            />
            {shownFileName(photo)}
          </label>
        );
      })}
    </div>
  );
}

function Field({ caption, value, onChange, empty = false }: { caption: string; value: string; onChange: (value: string) => void; empty?: boolean }) {
  return (
    <label className="ds-field">
      {caption}
      <input value={value} data-empty={empty ? "true" : undefined} onChange={(event) => onChange(event.target.value)} style={empty ? { borderColor: "#E8873A" } : undefined} />
    </label>
  );
}

function BuyerThread({ deal }: { deal: DeskDeal }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const messages = buyerMessages(deal);
  return (
    <section className="ds-card" style={{ padding: 16 }}>
      <h2>Buyer thread</h2>
      {deal.mattThread && deal.status !== "firm_interest" && deal.status !== "closed" ? (
        <p className="ds-note" style={{ marginTop: 10 }}>
          You have this WhatsApp thread. The agent stays quiet until you hand it to the firm offer agent.
        </p>
      ) : null}
      <label className="ds-field" style={{ marginTop: 12 }}>Reply<textarea value={text} onChange={(event) => setText(event.target.value)} /></label>
      <button type="button" className="ds-btn" style={{ marginTop: 8 }} disabled={pending || !text.trim()} onClick={() => start(async () => {
        const result = await sendDeskReplyAction({ id: deal.id, text });
        if (!result.ok) { toast.error(result.message); return; }
        setText("");
        toast.success("Reply sent.");
        router.refresh();
      })}>Send reply</button>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
        {messages.length === 0 ? <p style={{ color: "var(--ds-muted)" }}>No messages yet.</p> : null}
        {messages.map((message) => message.from === "system" ? (
          <p key={message.id} style={{ textAlign: "center", color: "var(--ds-muted)", fontSize: 13 }}>{message.text}</p>
        ) : (
          <div key={message.id} className={`ds-bubble ${message.from === "buyer" ? "ds-bubble-buyer" : "ds-bubble-desk"}`}>
            <div style={{ fontSize: 12, color: "var(--ds-muted)" }}>{message.from === "buyer" ? "Buyer" : "Desk"} · {whenLondon(message.at)}</div>
            <div style={{ whiteSpace: "pre-wrap" }}>{message.text}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
