import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintSummary } from "@/components/hub/trades/print-summary";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { documentCatalogue } from "@/lib/trade-execution/documents";
import { dealInExecution, moneyMt, totalValue } from "@/lib/trade-execution/rules";
import { certificatesFor, stepsFor } from "@/lib/trade-execution/service";
import { TRACKER_STEPS, effectiveStep, trackerCell, trackerName } from "@/lib/trade-execution/tracker";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { tradeFlags } from "@/lib/trade-execution/flags";
import "@/components/trade-screens/screens.css";

export const dynamic = "force-dynamic";

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";
const LETTERHEAD = "Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ";

export default async function TradeSummaryPage({ params }: { params: Promise<{ ref: string }> }) {
  if (!tradeFlags().buyerTrades) redirect("/hub/trade");
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade");
  const { ref } = await params;
  const deal = await getDeskDeal(decodeURIComponent(ref));
  if (!deal) notFound();
  if (!isAdminUser(user) && mail(deal.buyerEmail) !== mail(user.email)) notFound();
  const steps = await stepsFor(deal.id);
  const step = effectiveStep(steps, dealInExecution(deal));
  const version = step === 10 ? "Final" : "Interim";
  const approved = new Set((await certificatesFor(deal.id)).filter((row) => row.state === "approved").map((row) => row.cert_type));
  const docs = documentCatalogue(deal, approved).filter((doc) => doc.buyerSafe);
  const value = totalValue(deal.quantityMt, deal.buyerPrice);
  const when = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="tb">
      <div className="tb-tabs tb-toolbar">
        <Link className="tb-link" href={`/hub/trade/${encodeURIComponent(deal.id)}`}>Back to the trade</Link>
        <span className="tb-pill" style={{ background: "#e6effa", color: "#1d6fc4" }}>Auto-generated</span>
        <span className="tb-pill" style={{ background: step === 10 ? "#e3f4ea" : "#fff1cc", color: step === 10 ? "#1f7a45" : "#8a5a00" }}>{version}</span>
        <PrintSummary />
        <a className="tb-btn dark" href={`/hub/trade/${encodeURIComponent(deal.id)}/summary/pdf`}>Download PDF</a>
      </div>
      <article className="tb-sheet">
        <p className="tb-kicker">aquifert</p>
        <p className="tb-muted">{LETTERHEAD}</p>
        <h1 style={{ marginTop: 18 }}>Trade summary</h1>
        <p>{displayRfqCode(deal.requestId)} · {when} · {version}</p>
        <div className="tb-kpis" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 18 }}>
          <section>
            <h2>Parties and trade</h2>
            <p>Buyer: {deal.buyerCompany || deal.buyerName || "Buyer"}</p>
            <p>Seller: Aquifert Limited</p>
            <p>Current step: {step == null ? "Starts when the quote is accepted" : `${step}. ${trackerName(step)}`}</p>
          </section>
          <section>
            <h2>Financial summary</h2>
            <p>Unit price: {moneyMt(deal.buyerPrice, deal.currency)}</p>
            <p>Quantity: {deal.quantityMt == null ? "—" : `${deal.quantityMt.toLocaleString("en-GB")} MT`}</p>
            <p>Contract value: {value == null ? "—" : `${deal.currency} ${value.toLocaleString("en-GB")}`}</p>
            <p>Payment terms: {deal.execution?.paymentTerms || "To confirm"}</p>
            <p><strong>Balance outstanding: {value == null ? "—" : `${deal.currency} ${value.toLocaleString("en-GB")}`}</strong></p>
          </section>
        </div>
        <h2 style={{ marginTop: 22 }}>Product and shipment</h2>
        <p>{deal.product} · {deal.quantityMt == null ? "" : `${deal.quantityMt} MT`} · {deal.incoterm || "Incoterm to confirm"} → {deal.destination || "Destination to confirm"}</p>
        <h2 style={{ marginTop: 22 }}>Trade timeline</h2>
        <div className="tb-kpis four" style={{ marginTop: 10 }}>
          {TRACKER_STEPS.map((name, index) => {
            const cell = trackerCell(index + 1, step);
            return <article key={name} className="tb-card tb-pad"><span className="tb-muted">{index + 1}</span><strong style={{ display: "block" }}>{name}</strong><span className="tb-muted">{cell === "done" ? "Done" : cell === "now" ? "Now" : "Pending"}</span></article>;
          })}
        </div>
        <h2 style={{ marginTop: 22 }}>Process and documents</h2>
        <ul>
          {docs.map((doc) => <li key={doc.id}>{doc.name} · {doc.buyerNote}</li>)}
        </ul>
        <p className="tb-muted" style={{ marginTop: 24 }}>This summary is for the buyer. It does not include supplier details. aquifert.com · Page 1 of 1</p>
      </article>
    </div>
  );
}
