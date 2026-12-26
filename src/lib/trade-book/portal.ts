import "server-only";

import { contractValue, money, priceLine } from "@/lib/trade-book/rules";
import { portalDocuments } from "@/lib/trade-book/view";
import type { BookTrade, Party, TradeBook } from "@/lib/trade-book/types";
import type { MemberTrade } from "@/lib/buyer-trades/member";
import { buyerSummaryFacts } from "@/lib/trade-book/templates";

export function bookAudience(trade: BookTrade, email: string, admin: boolean, as?: string): Party | null {
  const wanted = email.trim().toLowerCase();
  if (wanted && wanted === trade.buyer.email.trim().toLowerCase()) return "buyer";
  if (wanted && wanted === trade.supplier.email.trim().toLowerCase()) return "supplier";
  if (admin) return as === "supplier" ? "supplier" : "buyer";
  return null;
}

export function bookMemberTrade(book: TradeBook, trade: BookTrade, audience: Party): MemberTrade {
  const docs = portalDocuments(book, trade, audience);
  const payment = book.payments.find((row) => row.tradeId === trade.id);
  const facts = audience === "buyer" ? buyerSummaryFacts(trade, payment ? money(payment.amount, payment.currency) : "") : null;
  const terms = audience === "buyer"
    ? [
        { label: "Product", value: trade.product },
        { label: "Specification", value: trade.specification || trade.product || "to confirm" },
        { label: "Your price", value: priceLine(trade.offer.sellPrice, trade.offer.currency, trade.offer.sellIncoterm) },
        { label: "Quantity", value: `${trade.quantityMt.toLocaleString("en-GB")} MT${trade.tolerance ? ` ${trade.tolerance}` : ""}` },
        { label: "Contract value", value: money(contractValue(trade, "buyer"), trade.offer.currency) },
        { label: "Payment", value: facts?.payment || trade.offer.paymentSell },
        { label: "Shipment", value: facts?.shipment || trade.shipmentWindow },
      ]
    : [
        { label: "Product", value: trade.product },
        { label: "Specification", value: trade.specification || trade.product || "to confirm" },
        { label: "Your price", value: priceLine(trade.offer.buyPrice, trade.offer.currency, trade.offer.buyIncoterm) },
        { label: "Quantity", value: `${trade.quantityMt.toLocaleString("en-GB")} MT${trade.tolerance ? ` ${trade.tolerance}` : ""}` },
        { label: "Payment", value: trade.offer.paymentBuy },
        { label: "Shipment", value: trade.shipmentWindow },
      ];
  const text = JSON.stringify({ terms, docs });
  if (audience === "buyer" && (text.includes(trade.supplier.company) || text.includes(String(trade.offer.buyPrice)) || /margin/i.test(text))) {
    throw new Error("The buyer page cannot include the supplier.");
  }
  if (audience === "supplier" && (text.includes(trade.buyer.company) || text.includes(String(trade.offer.sellPrice)))) {
    throw new Error("The supplier page cannot include the buyer.");
  }
  return {
    id: trade.ref,
    ref: trade.ref,
    product: trade.product,
    specification: trade.specification || trade.product,
    detail: `${trade.quantityMt.toLocaleString("en-GB")} MT`,
    quantityMt: trade.quantityMt,
    route: audience === "buyer" ? `${trade.offer.sellIncoterm} · ${trade.dischargePort}` : `${trade.offer.buyIncoterm} · ${trade.dischargePort}`,
    stage: trade.stage === "discharge_complete" || trade.stage === "execution_complete" ? "completed" : "confirmed",
    stageLabel: trade.stage === "discharge_complete" || trade.stage === "execution_complete" ? `Discharged at ${trade.dischargePort}` : trade.stage === "cargo_in_transit" ? "In transit" : "Trade execution",
    stageNote: trade.stage === "discharge_complete" && trade.dischargedAt ? `discharged at ${trade.dischargePort} on ${trade.dischargedAt.slice(0, 10)}` : "",
    shipment: trade.vesselName || "Not nominated",
    shipmentNote: "",
    payment: audience === "buyer" ? trade.offer.paymentSell : trade.offer.paymentBuy,
    paymentNote: "",
    documents: docs.map((doc) => ({
      name: doc.name,
      kind: doc.summary ? "trade_summary" : "document",
      status: doc.status,
      updated: "",
      href: `/hub/trade/book/${encodeURIComponent(doc.versionId)}`,
    })),
    terms,
    updates: audience === "buyer" ? book.portalUpdates.filter((row) => row.tradeId === trade.id).sort((a, b) => b.at.localeCompare(a.at)).map((row) => ({ when: row.at.slice(0, 10), who: "Aquifert", text: `${row.title}. ${row.body.split("\n").filter(Boolean).slice(2, 4).join(" ")}` })) : [],
    updatedAt: trade.offer.acceptedAt || trade.createdAt,
  };
}
