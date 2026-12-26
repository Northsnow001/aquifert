import { notFound, redirect } from "next/navigation";
import { SummaryView } from "@/components/hub/trades/summary-view";
import type { TrackerPosition, TradeSummaryData } from "@/components/trade-design/types";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { documentCatalogue } from "@/lib/trade-execution/documents";
import { dealInExecution, moneyMt, totalValue } from "@/lib/trade-execution/rules";
import { certificatesFor, stepsFor } from "@/lib/trade-execution/service";
import { TRACKER_STEPS, effectiveStep, trackerCell, trackerName } from "@/lib/trade-execution/tracker";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { tradeFlags } from "@/lib/trade-execution/flags";

export const dynamic = "force-dynamic";

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";

export default async function TradeSummaryPage({ params }: { params: Promise<{ ref: string }> }) {
  if (!tradeFlags().buyerTrades) redirect("/hub/trade");
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade");
  const { ref } = await params;
  const { openTradeBook } = await import("@/lib/trade-book/adopt");
  const { tradeByRef } = await import("@/lib/trade-book/store");
  const { bookAudience } = await import("@/lib/trade-book/portal");
  const book = await openTradeBook();
  const booked = tradeByRef(book, ref);
  if (booked) {
    const audience = bookAudience(booked, user.email, isAdminUser(user));
    const summary = book.documents.find((doc) => doc.tradeId === booked.id && doc.type === "trade_summary" && doc.clientVisible && !doc.removedAt);
    const versionId = summary?.currentAquifertVersionId || summary?.currentOriginalVersionId;
    if (!audience || audience !== "buyer" || !versionId) notFound();
    redirect(`/hub/trade/book/${encodeURIComponent(versionId)}`);
  }
  const deal = await getDeskDeal(decodeURIComponent(ref));
  if (!deal) notFound();
  if (!isAdminUser(user) && mail(deal.buyerEmail) !== mail(user.email)) notFound();
  const steps = await stepsFor(deal.id);
  const step = effectiveStep(steps, dealInExecution(deal));
  const approved = new Set((await certificatesFor(deal.id)).filter((row) => row.state === "approved").map((row) => row.cert_type));
  const docs = documentCatalogue(deal, approved).filter((doc) => doc.buyerSafe);
  const value = totalValue(deal.quantityMt, deal.buyerPrice);
  const when = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const reference = displayRfqCode(deal.requestId);
  const balance = value == null ? "—" : `${deal.currency} ${value.toLocaleString("en-GB")}`;
  const current = (step != null && step >= 1 && step <= 10 ? step : 0) as TrackerPosition;
  const data: TradeSummaryData = {
    reference,
    tradeReference: reference,
    generatedAt: when,
    version: step === 10 ? "final" : "interim",
    parties: [
      { label: "Buyer", value: deal.buyerCompany || deal.buyerName || "Buyer" },
      { label: "Seller", value: "Aquifert Limited" },
      { label: "Current step", value: step == null ? "Starts when the quote is accepted" : `${step}. ${trackerName(step)}` },
    ],
    product: [
      { label: "Product", value: deal.product },
      { label: "Specification", value: shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm" },
      { label: "Quantity", value: deal.quantityMt == null ? "—" : `${deal.quantityMt.toLocaleString("en-GB")} MT` },
      { label: "Route", value: `${deal.incoterm || "Incoterm to confirm"} → ${deal.destination || "Destination to confirm"}` },
    ],
    financial: [
      { label: "Unit price", value: moneyMt(deal.buyerPrice, deal.currency) },
      { label: "Contract value", value: balance },
      { label: "Payment terms", value: deal.execution?.paymentTerms || "To confirm" },
    ],
    balanceOutstanding: balance,
    timelineNotes: TRACKER_STEPS.map((name, index) => {
      const cell = trackerCell(index + 1, step);
      return `${index + 1}. ${name} — ${cell === "done" ? "Done" : cell === "now" ? "Now" : "Pending"}`;
    }),
    timelineDates: {},
    documents: docs.map((doc) => ({ name: doc.name, reference, date: doc.buyerNote, status: doc.buyerNote })),
  };
  return <SummaryView data={data} current={current} backHref={`/hub/trade/${encodeURIComponent(deal.id)}`} pdfHref={`/hub/trade/${encodeURIComponent(deal.id)}/summary/pdf`} />;
}
