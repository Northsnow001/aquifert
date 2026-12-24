import { displayRfqCode } from "@/lib/trade/rfq-code";
import type { EnquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";

function shownQuantity(quantity: string) {
  const n = Number(String(quantity).replace(/,/g, "").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return quantity.trim();
  return `${n.toLocaleString("en-GB")} MT`;
}

function line(label: string, value: string) {
  return value.trim() ? `${label}: ${value.trim()}` : "";
}

/** Buyer letter after the desk files the enquiry. No supplier name and no price. */
export function buyerRfqSummaryLetter(input: { name: string; code: string; fields: EnquiryRfqFields }) {
  const shown = displayRfqCode(input.code);
  const first = input.name.trim().split(/\s+/)[0] || "";
  const lines = [
    first ? `Dear ${first},` : "Dear Sir or Madam,",
    "",
    `We have filed your request as ${shown}.`,
    "",
    line("Product", input.fields.product),
    input.fields.product.trim() ? `Specification: ${input.fields.specification.trim() || "to confirm"}` : "",
    line("Quantity", shownQuantity(input.fields.quantity)),
    line("Packing", input.fields.packing),
    line("Discharge port", input.fields.dischargePort),
    line("Destination", input.fields.destination && input.fields.destination !== input.fields.dischargePort ? input.fields.destination : ""),
    line("Incoterm", input.fields.incoterm),
    line("Shipment", input.fields.shipment),
    "",
    "We will come back to you with an indication. This note does not confirm a price, availability, or a delivery date.",
    "",
    "Kind regards,",
    "Aquifert",
  ];
  return lines.filter((item, index, rows) => item !== "" || rows[index - 1] !== "").join("\n");
}

export function buyerRfqSummarySubject(code: string) {
  return `Your request ${displayRfqCode(code)}`;
}

/** Indication letter for a buyer who wrote by email. The buyer price may be shown. The supplier is not named. */
export function indicationEmailLetter(input: { name: string; code: string; body: string }) {
  const first = input.name.trim().split(/\s+/)[0] || "";
  const body = input.body.trim();
  return [
    first ? `Dear ${first},` : "Dear Sir or Madam,",
    "",
    body,
    "",
    `RFQ: ${displayRfqCode(input.code)}`,
    "",
    "Kind regards,",
    "Aquifert",
  ].join("\n");
}

export function indicationEmailSubject(code: string) {
  return `Your indication ${displayRfqCode(code)}`;
}

export function letterHtml(text: string) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped
    .split(/\n{2,}/)
    .map((part) => `<p>${part.replace(/\n/g, "<br>")}</p>`)
    .join("");
}
