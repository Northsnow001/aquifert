"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { handNegotiationToAgentAction, returnNegotiationToFirmOfferAction, selectSupplierOfferAction, sendDeskReplyAction } from "@/app/admin/(console)/desk/actions";
import { acceptExecutionAction } from "@/app/admin/(console)/desk/execution/actions";
import { DeskLiveRefresh } from "@/components/admin/desk-shortlists/live-refresh";
import { DocumentsTab } from "@/components/admin/desk-shortlists/records";
import { tradeFiles } from "@/components/admin/desk-shortlists/present";
import { NegotiationFirmOffer, PhaseOne } from "@/components/admin/desk-shortlists/phase-one";
import { buyerLabel, buyerMessages, peopleOnTrade, planLabel, shortlistView, whenLondon } from "@/components/admin/desk-shortlists/present";
import { CloseTradeHistory } from "@/components/trade-design/features/close-trade/CloseTradeHistory";
import { BuyerThread } from "@/components/trade-design/features/close-trade/BuyerThread";
import { DeskTradeHeader } from "@/components/trade-design/features/close-trade/DeskTradeHeader";
import { HandOffCard } from "@/components/trade-design/features/close-trade/HandOffCard";
import { StageStepper } from "@/components/trade-design/features/close-trade/StageStepper";
import { SupplierQuotesTable } from "@/components/trade-design/features/close-trade/SupplierQuotesTable";
import { Breadcrumb } from "@/components/trade-design/features/shared/Breadcrumb";
import { TradeTracker } from "@/components/trade-design/features/tracker/TradeTracker";
import { Button } from "@/components/trade-design/ui/button";
import { Input } from "@/components/trade-design/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/trade-design/ui/tabs";
import type { Channel, DeskTrade, Incoterm, SupplierQuote, TrackerPosition } from "@/components/trade-design/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { formatSupplierReply } from "@/lib/desk-hitl/supplier-email";
import type { DeskDeal, OfferChannel } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import "./close-trade.css";

type Audit = { id: string; at: string; stage: string | null; channel: string | null; actor: string | null; what: string; detail: string | null };

const INCOTERMS: Incoterm[] = ["FOB", "CFR", "CIF", "FCA", "DAP"];
const CHANNEL: Record<OfferChannel, Channel> = { email: "Email", wechat: "WeChat", whatsapp: "WhatsApp" };

function FirmOfferHandoff({ deal }: { deal: DeskDeal }) {
  const router = useRouter();
  const [price, setPrice] = useState(deal.buyerPrice != null ? String(deal.buyerPrice) : "");
  const [pending, start] = useTransition();
  if (deal.status === "firm_interest") {
    if (deal.mattThread) return null;
    return (
      <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-2">
        The firm offer agent has this thread. It continues the documents from the conversation so far.
      </p>
    );
  }
  if (deal.status === "negotiating" || (deal.status !== "waiting_desk" && deal.status !== "indication_sent")) return null;
  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        const agreed = Number(price);
        if (!(agreed > 0)) return;
        start(async () => {
          const result = await handNegotiationToAgentAction({ id: deal.id, price: agreed });
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success("Handed to the firm offer agent.");
          router.refresh();
        });
      }}
    >
      <div className="min-w-[12rem] flex-1">
        <p className="text-sm font-semibold text-ink">Hand to the firm offer agent</p>
        <p className="mt-0.5 text-[13px] text-ink-2">The buyer is asked the terms the firm offer still needs, then the documents are prepared.</p>
      </div>
      <label className="text-[12px] font-semibold text-ink-muted" htmlFor="agreed-price">
        Agreed USD / MT
        <Input id="agreed-price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className="mt-1 w-32" />
      </label>
      <Button type="submit" disabled={pending || !(Number(price) > 0)}>
        {pending ? "Handing over…" : "Hand over"}
      </Button>
    </form>
  );
}

function position(step: number | null): TrackerPosition {
  return step != null && step >= 1 && step <= 10 ? step as TrackerPosition : 0;
}

function deskTrade(deal: DeskDeal): DeskTrade {
  const offer = selectedOffer(deal);
  const price = deal.buyerPrice ?? 0;
  const cost = offer?.unitPrice ?? 0;
  const margin = price && cost ? Math.round((price - cost) * 100) / 100 : 0;
  const incoterm = INCOTERMS.find((item) => item === deal.incoterm) ?? "DAP";
  return {
    id: deal.id,
    reference: displayRfqCode(deal.requestId),
    status: shortlistView(deal).label,
    buyerPlan: planLabel(deal),
    product: deal.product,
    quantityMT: deal.quantityMt ?? 0,
    incoterm,
    destination: deal.destination || "destination to confirm",
    packing: deal.execution?.packing || "Packing to confirm",
    payment: deal.execution?.paymentTerms || "Payment to confirm",
    origin: deal.execution?.origin || "Origin to confirm",
    shipment: deal.execution?.shipmentWindow || "Shipment to confirm",
    buyer: { name: buyerLabel(deal), phone: deal.buyerPhone || "—", email: deal.buyerEmail || "—" },
    buyerPricePerMT: price,
    supplier: {
      name: offer?.supplierName || "Not chosen",
      costPerMT: cost,
      marginPct: price ? Math.round((margin / price) * 1000) / 10 : 0,
      marginPerMT: margin,
      chosenBy: "Desk",
    },
    trackerStep: position(null),
  };
}

export function CloseTradeBoard({ deal, template, step, audits, initialTab }: { deal: DeskDeal; template: string; step: number | null; audits: Audit[]; initialTab?: "details" | "docs" | "history" }) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab ?? "details");
  const docCount = tradeFiles(deal).length;
  const savedOfferId = deal.selectedOfferId ?? "";
  const [offerId, setOfferId] = useState(savedOfferId);
  useEffect(() => {
    setOfferId(savedOfferId);
  }, [savedOfferId]);
  const [pending, start] = useTransition();
  const chooseSupplier = (id: string) => {
    if (!id || id === offerId) return;
    const previous = offerId;
    setOfferId(id);
    start(async () => {
      const result = await selectSupplierOfferAction({ id: deal.id, offerId: id });
      if (!result.ok) {
        setOfferId(previous);
        toast.error(result.message);
        return;
      }
      const name = deal.offers.find((item) => item.id === id)?.supplierName;
      toast.success(name ? `${name} selected.` : "Supplier selected.");
      router.refresh();
    });
  };
  const offer = selectedOffer(deal);
  const view = shortlistView(deal);
  const trade = { ...deskTrade(deal), trackerStep: position(step) };
  const quotes: SupplierQuote[] = (deal.offers ?? []).map((item) => ({
    id: item.id,
    supplierName: item.supplierName,
    pricePerMT: item.unitPrice,
    quantityMT: item.quantityMt ?? deal.quantityMt ?? 0,
    channel: CHANNEL[item.channel || "email"],
    receivedAt: whenLondon(item.receivedAt),
    terms: (deal.incoterm || deal.execution?.incoterm || "").trim(),
    chosen: item.id === offer?.id,
    onShortlist: item.shortlisted !== false,
    documents: [
      { type: "COA", status: item.documents?.coa || item.qualityAnswers?.coa ? "received" : item.qualityRequest ? "requested" : "missing" },
      { type: "TDS", status: item.documents?.tds || item.qualityAnswers?.tds ? "received" : item.qualityRequest ? "requested" : "missing" },
      { type: "Product photos", status: item.documents?.photos?.length || item.qualityAnswers?.photos ? "received" : item.qualityRequest ? "requested" : "missing" },
      { type: "Firm offer", status: item.documents?.firmOffer || item.firmOfferAnswer ? "received" : item.firmOfferRequest ? "requested" : "missing" },
    ],
    messages: (item.messages ?? []).map((message) => {
      const letter = message.from === "supplier" ? formatSupplierReply(message.text) : null;
      return { at: whenLondon(message.at), author: message.from, text: letter?.body || message.text, subject: letter?.subject || undefined, files: message.files?.map((file) => ({ id: file.id, filename: file.filename })) };
    }),
  }));
  const download = () => {
    const header = ["time", "stage", "channel", "who", "what", "detail"];
    const fromDeal = deal.messages.map((message) => [message.at, "close_trade", message.channel, message.from, message.text, ""]);
    const extra = audits.map((row) => [row.at, row.stage ?? "", row.channel ?? "", row.actor ?? "", row.what, row.detail ?? ""]);
    const csv = [header, ...fromDeal, ...extra].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${displayRfqCode(deal.requestId)}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="aq-trade flex flex-col gap-5">
      <DeskLiveRefresh />
      <Breadcrumb items={[{ label: "Trade Negotiation", to: "/admin/desk" }, { label: trade.reference, mono: true }]} />
      <DeskTradeHeader trade={trade} />
      <Tabs value={tab} onValueChange={(value) => setTab(value === "docs" || value === "history" ? value : "details")}>
        <TabsList aria-label="Trade Negotiation sections">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="docs">Documents ({docCount})</TabsTrigger>
          <TabsTrigger value="history">History and audit</TabsTrigger>
        </TabsList>
        <TabsContent value="docs">
          <DocumentsTab deal={deal} />
        </TabsContent>
        <TabsContent value="details" className="flex flex-col gap-5">
          {deal.status === "negotiating" ? <NegotiatePanel deal={deal} /> : null}
          <SupplierQuotesTable deal={deal} quotes={quotes} activeId={offerId} onUse={chooseSupplier} />
          <PhaseOne deal={deal} template={template} showQuotes={false} showThread={false} showFirmOffer={false} offerId={offerId} onOfferId={chooseSupplier} />
          <TradeTracker current={position(step)} title="Where this trade is" description="Stage 1 of 2 is this page. Stage 2, Trade execution, starts when the buyer accepts." place={position(step) === 0 ? view.label : undefined} placeDetail={position(step) === 0 ? view.next : undefined} />
          <StageStepper current={1} />
          <FirmOfferHandoff deal={deal} />
          <HandOffCard tradeId={deal.id} reference={trade.reference} buyerName={trade.buyer.name} />
          {deal.status === "negotiating" ? null : <NegotiationFirmOffer deal={deal} />}
          <Button disabled={pending} onClick={() => start(async () => {
            const result = await acceptExecutionAction(deal.id);
            if (!result.ok) { toast.error(result.message); return; }
            toast.success(result.message);
            router.push(`/admin/desk/${deal.id}?stage=execution`);
          })}>{pending ? "Moving…" : "Mark Firm offer as accepted"}</Button>
        </TabsContent>
        <TabsContent value="history">
          <CloseTradeHistory
            reference={trade.reference}
            onDownload={download}
            people={peopleOnTrade(deal).map((person) => ({ initials: person.name.slice(0, 2).toUpperCase(), name: person.name, role: person.role }))}
            groups={[
              { title: "Trade Negotiation", accent: "blue", events: (deal.messages ?? []).map((message) => ({ id: message.id, at: whenLondon(message.at), channel: message.channel === "whatsapp" ? "WhatsApp" : message.channel === "email" ? "Email" : "Desk", actor: message.from, what: message.text, area: "Trade Negotiation" })) },
              { title: "Trade execution", accent: "green", events: audits.map((row) => ({ id: row.id, at: whenLondon(row.at), channel: row.channel === "email" ? "Email" : "Desk", actor: row.actor || "Desk", what: row.what, detail: row.detail || undefined, area: "Trade execution" })) },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NegotiatePanel({ deal }: { deal: DeskDeal }) {
  const router = useRouter();
  const [price, setPrice] = useState(deal.buyerPrice != null ? String(deal.buyerPrice) : "");
  const [pending, start] = useTransition();
  useEffect(() => {
    document.getElementById("buyer-negotiation")?.scrollIntoView({ block: "start" });
  }, []);
  useEffect(() => {
    if (deal.buyerPrice != null) setPrice(String(deal.buyerPrice));
  }, [deal.buyerPrice]);
  const messages = buyerMessages(deal).map((message) => ({
    id: message.id,
    kind: message.from === "buyer" ? "buyer" as const : message.from === "desk" ? "desk" as const : "note" as const,
    text: message.text,
    at: whenLondon(message.at),
  }));
  const agreed = Number(price);
  const send = (text: string) => {
    start(async () => {
      const result = await sendDeskReplyAction({ id: deal.id, text });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Sent to the buyer.");
      router.refresh();
    });
  };
  return (
    <section id="buyer-negotiation" className="flex flex-col gap-4">
      <div className="rounded-2xl border border-line bg-white px-4 py-3">
        <p className="text-sm font-semibold text-ink">Negotiate with the buyer</p>
        <p className="mt-0.5 text-[13px] text-ink-2">Reply on the thread below. When the price is agreed, close the negotiation. The firm offer is filled from this quote, and you can send it again.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-[12px] font-semibold text-ink-muted" htmlFor="negotiated-price">
            Agreed USD / MT
            <Input id="negotiated-price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className="mt-1 w-32" />
          </label>
          <Button
            type="button"
            disabled={pending || !(agreed > 0)}
            onClick={() => start(async () => {
              const result = await returnNegotiationToFirmOfferAction({ id: deal.id, price: agreed });
              if (!result.ok) {
                toast.error(result.message);
                return;
              }
              sessionStorage.setItem("aq-focus-firm-offer", deal.id);
              toast.success("Firm offer updated. Send it again when the letter looks right.");
              router.refresh();
            })}
          >
            {pending ? "Updating…" : "Close negotiation and update the firm offer"}
          </Button>
        </div>
      </div>
      <BuyerThread buyerName={buyerLabel(deal)} messages={messages} onSend={send} />
    </section>
  );
}
