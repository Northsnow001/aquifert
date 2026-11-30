import { notFound, redirect } from "next/navigation";
import { BuyerTrades } from "@/components/hub/trades/buyer-trades";
import { TradeDetail } from "@/components/hub/trades/trade-detail";
import { TradeSectionNav } from "@/components/hub/trades/trade-section-nav";
import { isAdminUser } from "@/lib/admin-access";
import { memberTrade } from "@/lib/buyer-trades/live";
import type { MemberTrade } from "@/lib/buyer-trades/member";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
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
  let trade = await memberTrade(user, ref);
  let preview: DeskDeal | null = null;
  if (!trade && tradeFlags().buyerTrades && isAdminUser(user)) {
    preview = await getDeskDeal(decodeURIComponent(ref));
    if (preview) trade = deskPreview(preview);
  }
  if (!trade) notFound();
  if (tradeFlags().buyerTrades) {
    const deal = preview ?? await getDeskDeal(trade.id);
    const own = deal && deal.buyerEmail?.trim().toLowerCase() === user.email.trim().toLowerCase() ? deal : null;
    const steps = deal ? await stepsFor(deal.id) : [];
    return <BuyerTrades view="trade" trades={[trade]} steps={{ [trade.id]: effectiveStep(steps, deal ? dealInExecution(deal) : false) }} offerOpen={own?.firmOffer?.status === "sent"} />;
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <TradeSectionNav current="trades" />
      <TradeDetail trade={trade} />
    </div>
  );
}

function deskPreview(deal: DeskDeal): MemberTrade {
  const supplier = selectedOffer(deal)?.supplierName.toLowerCase() ?? "";
  return {
    id: deal.id,
    ref: displayRfqCode(deal.requestId),
    product: deal.product,
    detail: deal.quantityMt ? `${deal.quantityMt.toLocaleString("en-GB")} MT` : "",
    quantityMt: deal.quantityMt,
    route: [deal.incoterm, deal.destination].filter(Boolean).join(" · ") || "Route to be confirmed",
    stage: deal.status === "closed" ? "completed" : "quote",
    stageLabel: deal.status === "closed" ? "Completed" : "Quote",
    stageNote: "",
    shipment: "Not nominated",
    shipmentNote: "",
    payment: deal.execution?.paymentTerms || "Not invoiced",
    paymentNote: "",
    documents: [],
    terms: [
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
