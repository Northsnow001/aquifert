import "server-only";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { buyerSummaryFacts, } from "@/lib/trade-book/templates";
import type { BookDocument, BookTrade } from "@/lib/trade-book/types";

async function pagePdf(title: string, lines: string[]) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText("aquifert", { x: 48, y: 790, size: 16, font: bold, color: rgb(0.07, 0.15, 0.23) });
  page.drawText(title, { x: 48, y: 758, size: 14, font: bold, color: rgb(0.07, 0.15, 0.23) });
  let y = 728;
  for (const line of lines) {
    page.drawText(line.slice(0, 92), { x: 48, y, size: 10, font, color: rgb(0.15, 0.2, 0.25) });
    y -= 16;
    if (y < 48) break;
  }
  return Buffer.from(await pdf.save());
}

export async function placeholderPdf(title: string, lines: string[]) {
  return pagePdf(title, lines);
}

export async function tradeSummaryPdf(trade: BookTrade, docs: { doc: BookDocument; status: string; reference: string }[], prepayment: string, dates: { accepted: string; prepaid: string; signed: string; loaded?: string; departed?: string; arrived?: string; discharged?: string }) {
  const facts = buyerSummaryFacts(trade, prepayment);
  const lines = [
    `Trade ref ${trade.ref}`,
    `Status ${trade.dischargedAt ? `Discharged at ${trade.dischargePort}` : "Discharge complete"}`,
    "",
    "PARTIES",
    `Seller  ${facts.seller}`,
    `Buyer  ${facts.buyer}`,
    "",
    "AGREED TERMS",
    `Product  ${facts.product}`,
    `Quantity  ${facts.quantity}`,
    `Price  ${facts.price}`,
    `Contract value  ${facts.value}`,
    `Payment  ${facts.payment}`,
    `Shipment  ${facts.shipment}`,
    `Inspection  ${facts.inspection}`,
    "",
    "DOCUMENTS",
    ...docs.map((row) => `${row.doc.name}  ${row.reference || row.status}`),
    "",
    "KEY DATES",
    `Firm offer accepted  ${dates.accepted || "—"}`,
    `Prepayment confirmed  ${dates.prepaid || "—"}`,
    `Contract signed  ${dates.signed || "—"}`,
    `Loaded and B/L issued  ${dates.loaded || "-"}`,
    `Departed  ${dates.departed || "-"}`,
    `Arrived  ${dates.arrived || "-"}`,
    `Discharge complete  ${dates.discharged || "-"}`,
    "",
    "Aquifert Ltd, 71-75 Shelton Street, London WC2H 9JQ, United Kingdom",
  ];
  const text = lines.join("\n");
  if (/supplier|buy price|margin/i.test(text) && text.toLowerCase().includes(trade.supplier.company.toLowerCase())) {
    throw new Error("The buyer summary cannot include the supplier.");
  }
  return pagePdf("Trade Summary", lines);
}
