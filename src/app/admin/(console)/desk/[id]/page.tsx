import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { DealRecord } from "@/components/admin/desk/deal-record";
import { CloseTradeBoard } from "@/components/admin/close-trade/board";
import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { TradeBoard } from "@/components/admin/desk-shortlists/trade-board";
import { settleSupplierTrade } from "@/lib/desk-hitl/supplier-intake-store";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { refreshDeskShortlistByRequestId } from "@/lib/trade/desk-closer";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { auditFor, executionIds, stepsFor } from "@/lib/trade-execution/service";
import { effectiveStep } from "@/lib/trade-execution/tracker";

export const dynamic = "force-dynamic";

export default async function DeskDealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ conversation?: string; stage?: string; tab?: string }> }) {
  const { id } = await params;
  const { conversation, stage, tab } = await searchParams;
  const settings = await getDeskSettings();
  let deal = await getDeskDeal(id);
  if (!deal) notFound();
  const opened = deal;
  deal = await settleSupplierTrade(opened).catch((error) => {
    console.error("[desk] settle", error);
    return opened;
  });
  deal = (await getDeskDeal(id)) || deal;
  if (deal.status === "waiting_desk") {
    await refreshDeskShortlistByRequestId(deal.requestId).catch(() => undefined);
    deal = (await getDeskDeal(id)) || deal;
  }
  const messagingBuyer = conversation === "buyer";
  if (stage === "execution") {
    const docs = tab === "docs" || tab === "history" ? tab : "details";
    return (
      <DeskShortlistsShell>
        <TradeBoard deal={deal} template={settings.indicationTemplate} initialPhase={2} initialTab={docs} />
      </DeskShortlistsShell>
    );
  }
  if (tradeFlags().closeTrade || messagingBuyer) {
    const [steps, audits, ids] = await Promise.all([stepsFor(deal.id), auditFor(deal.id), executionIds()]);
    return (
      <DeskShortlistsShell>
        <CloseTradeBoard deal={deal} template={settings.indicationTemplate} step={effectiveStep(steps, ids.has(deal.id) || dealInExecution(deal))} audits={audits} focusThread={messagingBuyer} />
      </DeskShortlistsShell>
    );
  }
  if (deal.mattThread && deal.status === "negotiating") {
    return (
      <div className="mx-auto max-w-6xl pb-24 md:pb-8">
        <PageHeader
          title={deal.product}
          description={`${deal.buyerName || deal.buyerCompany || "Buyer"}${deal.quantityMt ? ` · ${deal.quantityMt} MT` : ""}${deal.destination ? ` → ${deal.destination}` : ""}`}
          crumbs={[
            { href: "/admin/trade", label: "Trade book" },
            { href: "/admin/desk/negotiation", label: "Negotiation" },
          ]}
        />
        <DealRecord deal={deal} template={settings.indicationTemplate} />
      </div>
    );
  }
  return (
    <DeskShortlistsShell>
      <TradeBoard deal={deal} template={settings.indicationTemplate} />
    </DeskShortlistsShell>
  );
}
