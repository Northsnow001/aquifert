import { notFound, redirect } from "next/navigation";
import { BuyerPortal } from "@/components/hub/trades/portal";
import { isAdminUser } from "@/lib/admin-access";
import { memberTrade } from "@/lib/buyer-trades/live";
import type { MemberTrade } from "@/lib/buyer-trades/member";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { tradeLabels } from "@/lib/site-content/page-heading";
import { getSession } from "@/lib/session";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { stepsFor } from "@/lib/trade-execution/service";
import { effectiveStep } from "@/lib/trade-execution/tracker";

export const dynamic = "force-dynamic";

export default async function TradeDetailPage({ params }: { params: Promise<{ ref: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade");
  const { ref } = await params;
  const { openTradeBook } = await import("@/lib/trade-book/adopt");
  const { tradeByRef } = await import("@/lib/trade-book/store");
  const { bookAudience, bookMemberTrade } = await import("@/lib/trade-book/portal");
  const book = await openTradeBook();
  const booked = tradeByRef(book, ref);
  if (booked && booked.stage !== "negotiation") {
    const audience = bookAudience(booked, user.email, isAdminUser(user));
    if (!audience) notFound();
    const trade = bookMemberTrade(book, booked, audience);
    const step = booked.stage === "discharge_complete" || booked.stage === "execution_complete" ? 8 : booked.stage === "cargo_in_transit" ? 7 : 3;
    return <BuyerPortal view="detail" trades={[trade]} steps={{ [trade.id]: audience === "buyer" ? step : null }} labels={await tradeLabels()} />;
  }
  let trade = await memberTrade(user, ref);
  let preview: DeskDeal | null = null;
  if (!trade && tradeFlags().buyerTrades && isAdminUser(user)) {
    preview = await getDeskDeal(decodeURIComponent(ref));
    if (preview) trade = deskPreview(preview);
  }
  if (!trade) notFound();
  const deal = preview ?? (tradeFlags().buyerTrades ? await getDeskDeal(trade.id) : null);
  const own = deal && deal.buyerEmail?.trim().toLowerCase() === user.email.trim().toLowerCase() ? deal : null;
  const recorded = deal ? await stepsFor(deal.id) : [];
  return <BuyerPortal view="detail" trades={[trade]} steps={{ [trade.id]: effectiveStep(recorded, deal ? dealInExecution(deal) : false) }} offerOpen={own?.firmOffer?.status === "sent"} labels={await tradeLabels()} />;
}

function deskPreview(deal: DeskDeal): MemberTrade {
  const supplier = selectedOffer(deal)?.supplierName.toLowerCase() ?? "";
  return {
    id: deal.id,
    ref: displayRfqCode(deal.requestId),
    product: deal.product,
    specification: shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || (deal.product ? "to confirm" : ""),
    detail: deal.quantityMt ? `${deal.quantityMt.toLocaleString("en-GB")} MT` : "",
    quantityMt: deal.quantityMt,
    route: [deal.incoterm, deal.destination].filter(Boolean).join(" · ") || "Route to be confirmed",
    stage: deal.status === "closed" ? "completed" : "quote",
    stageLabel: deal.status === "closed" ? "Completed" : "Trade Negotiation",
    stageNote: "",
    shipment: "Not nominated",
    shipmentNote: "",
    payment: deal.execution?.paymentTerms || "Not invoiced",
    paymentNote: "",
    documents: [],
    terms: [
      { label: "Product", value: deal.product || "—" },
      { label: "Specification", value: shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm" },
      { label: "Your price", value: deal.buyerPrice == null ? "—" : `${deal.currency} ${deal.buyerPrice.toLocaleString("en-GB")} / MT` },
      { label: "Quantity", value: deal.quantityMt ? `${deal.quantityMt.toLocaleString("en-GB")} MT` : "—" },
      { label: "Incoterm", value: deal.incoterm || "—" },
      { label: "Destination", value: deal.destination || "—" },
    ],
    updates: deal.messages
      .filter((message) => !supplier || !message.text.toLowerCase().includes(supplier))
      .filter((message) => !/margin|unitprice/i.test(message.text))
      .slice(-6)
      .map((message) => ({ when: message.at, who: message.from, text: message.text })),
    updatedAt: deal.updatedAt,
  };
}
