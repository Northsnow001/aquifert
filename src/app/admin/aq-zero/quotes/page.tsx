import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { QuotesBoard } from "@/components/aq-zero/admin/quotes-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import type { Incoterm, SupplierQuote } from "@/components/aq-zero-design/types";
import { formatWhen } from "@/lib/aq-zero/dates";
import { formatTonnePrice, toMinor } from "@/lib/aq-zero/money";
import { listWeeklyQuotes } from "@/lib/aq-zero/store";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export const dynamic = "force-dynamic";

function termOf(value: string): Incoterm {
  const text = value.toUpperCase();
  if (text.startsWith("CFR") || text.startsWith("CIF") || text.startsWith("FCA") || text.startsWith("DAP") || text.startsWith("FOB")) return text.slice(0, 3) as Incoterm;
  return "FOB";
}

export default async function AqZeroQuotesPage() {
  const quotes = await listWeeklyQuotes();
  const rows: SupplierQuote[] = quotes.map((quote) => {
    const when = formatWhen(quote.receivedAt);
    return {
      id: displayRfqCode(quote.code || quote.id),
      rfq: displayRfqCode(quote.code || ""),
      date: when.split(",")[0] || when,
      time: when.includes(",") ? when.split(",").slice(1).join(",").trim() : "",
      supplier: quote.unmatched ? null : quote.supplierName,
      product: quote.productLabel || "Product not read",
      price: quote.unitPrice != null ? formatTonnePrice(toMinor(quote.unitPrice, quote.currency), quote.currency).replace(" / t", " / MT") : "No price",
      basis: termOf(quote.basis),
      place: quote.location || "Location not stored",
      quantity: quote.minQty != null ? `${quote.minQty} MT` : "Quantity not stored",
      shipment: quote.validUntil ? `Valid until ${formatWhen(quote.validUntil)}` : quote.packing || "Validity not stored",
      message: quote.rawMessage || (quote.source === "Manual" ? "Entered by hand. No message was stored." : "No message was stored."),
      kind: "Weekly",
      source: quote.source === "Manual" ? "Manual" : "WeChat",
    };
  });
  return (
    <>
      <AdminPageIntro title="Supplier quotes" description="Every weekly supplier quote, including prices entered by hand. Accepting a quote is done on Supplier prices." />
      <WeekCycle focus="close" />
      <QuotesBoard quotes={rows} />
    </>
  );
}
