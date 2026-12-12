import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { DealRecord } from "@/components/admin/desk/deal-record";
import { CloseTradeBoard } from "@/components/admin/close-trade/board";
import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { TradeBoard } from "@/components/admin/desk-shortlists/trade-board";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getTradeBuyerByEmail, getTradeBuyerByWhatsApp } from "@/lib/trade/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { executionSnapshot } from "@/lib/trade-execution/service";
import { effectiveStep } from "@/lib/trade-execution/tracker";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const asText = (value: unknown) => (typeof value === "string" ? value : "");

/** Older trades can omit a list or a name. The page reads those as empty rather than stopping. */
function forView(deal: DeskDeal): DeskDeal {
  return {
    ...deal,
    product: asText(deal.product) || "Trade",
    destination: asText(deal.destination),
    incoterm: asText(deal.incoterm),
    buyerName: asText(deal.buyerName),
    buyerPhone: asText(deal.buyerPhone),
    buyerCompany: asText(deal.buyerCompany),
    buyerEmail: asText(deal.buyerEmail),
    currency: asText(deal.currency) || "USD",
    offers: Array.isArray(deal.offers) ? deal.offers : [],
    messages: Array.isArray(deal.messages) ? deal.messages : [],
  };
}

export default async function DeskDealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ conversation?: string; stage?: string; tab?: string }> }) {
  const { id } = await params;
  const { conversation, stage, tab } = await searchParams;
  const [settings, opened, snapshot] = await Promise.all([getDeskSettings(), getDeskDeal(id), executionSnapshot(id)]);
  if (!opened) notFound();
  const deal = forView(opened);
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
    const linked =
      (deal.buyerPhone ? await getTradeBuyerByWhatsApp(deal.buyerPhone).catch(() => null) : null) ??
      (deal.buyerEmail ? await getTradeBuyerByEmail(deal.buyerEmail).catch(() => null) : null);
    const buyer = linked
      ? {
          id: linked.id,
          phone: linked.whatsappE164 || deal.buyerPhone,
          email: linked.email || deal.buyerEmail,
          name: linked.contactName || deal.buyerName,
          company: linked.companyName || deal.buyerCompany,
        }
      : null;
    return (
      <DeskShortlistsShell>
        <CloseTradeBoard deal={deal} template={settings.indicationTemplate} step={effectiveStep(snapshot.steps, snapshot.ids.has(deal.id) || dealInExecution(deal))} audits={snapshot.audits} focusThread={messagingBuyer} buyer={buyer} />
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
