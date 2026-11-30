import "server-only";

import { readFile } from "fs/promises";
import path from "path";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { moneyMt, totalValue } from "@/lib/trade-execution/rules";
import { TRACKER_STEPS, trackerCell } from "@/lib/trade-execution/tracker";

const LETTERHEAD = "Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ";

async function logo() {
  try {
    const buf = await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png"));
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/** One A4 trade summary. Buyer price only. No supplier name, cost or margin. */
export async function buildTradeSummaryPdf(deal: DeskDeal, step: number | null, version: "interim" | "final") {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const mark = await logo();
  if (mark) doc.addImage(mark, "PNG", 40, 32, 28, 36);
  doc.setFontSize(11);
  doc.text("aquifert", 76, 54);
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text(LETTERHEAD, 40, 78, { maxWidth: 520 });
  doc.setTextColor(20);
  doc.setFontSize(16);
  doc.text(`Trade summary ${displayRfqCode(deal.requestId)}`, 40, 110);
  doc.setFontSize(10);
  doc.text(`${version === "final" ? "Final" : "Interim"} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`, 40, 128);
  const price = totalValue(deal.quantityMt, deal.buyerPrice);
  const lines = [
    `Buyer: ${deal.buyerCompany || deal.buyerName || "Buyer"}`,
    `Seller: Aquifert Limited`,
    `Product: ${deal.product}${deal.quantityMt ? ` · ${deal.quantityMt.toLocaleString("en-GB")} MT` : ""}`,
    `Route: ${deal.incoterm || "Incoterm to confirm"} · ${deal.destination || "Destination to confirm"}`,
    `Price: ${moneyMt(deal.buyerPrice, deal.currency || "USD")}`,
    `Contract value: ${price == null ? "—" : `${deal.currency || "USD"} ${price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}`,
    `Balance outstanding: ${price == null ? "—" : `${deal.currency || "USD"} ${price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}`,
  ];
  let y = 156;
  for (const line of lines) {
    doc.text(line, 40, y);
    y += 16;
  }
  y += 8;
  doc.setFontSize(12);
  doc.text("Progress", 40, y);
  y += 18;
  doc.setFontSize(9);
  TRACKER_STEPS.forEach((label, index) => {
    const state = trackerCell(index + 1, step);
    doc.text(`${state === "done" ? "Done" : state === "now" ? "Now" : "Pending"}  ${index + 1}. ${label}`, 40, y);
    y += 14;
  });
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text("This summary is for the buyer. It does not include supplier details.", 40, 820);
  return new Uint8Array(doc.output("arraybuffer"));
}
