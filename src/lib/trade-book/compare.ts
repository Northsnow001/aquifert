import type { BookTrade, BookVersion, Party, TermFields, TermKey } from "@/lib/trade-book/types";

export const TERMS: TermKey[] = ["commodity", "quantity", "price", "incoterm_port", "shipment", "payment", "packing"];

function norm(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function firmOfferTerms(trade: BookTrade, side: Party): Record<TermKey, string> {
  const price = side === "buyer" ? trade.offer.sellPrice : trade.offer.buyPrice;
  const incoterm = side === "buyer" ? trade.offer.sellIncoterm : trade.offer.buyIncoterm;
  return {
    commodity: trade.specification ? `${trade.product}` : trade.product,
    quantity: `${trade.quantityMt.toLocaleString("en-GB")} MT${trade.tolerance ? ` ${trade.tolerance}` : ""}`,
    price: `${trade.offer.currency} ${price.toFixed(2)} / MT`,
    incoterm_port: `${incoterm}, ${trade.dischargePort}`,
    shipment: trade.shipmentWindow,
    payment: side === "buyer" ? trade.offer.paymentSell : trade.offer.paymentBuy,
    packing: trade.offer.packing,
  };
}

export function compareVersion(trade: BookTrade, side: Party, version: BookVersion) {
  const offer = firmOfferTerms(trade, side);
  return TERMS.map((term) => {
    const documentValue = (version.fields[term] || "").trim();
    const firmOfferValue = offer[term];
    const match = Boolean(documentValue) && (norm(documentValue) === norm(firmOfferValue) || norm(documentValue).includes(norm(firmOfferValue)) || norm(firmOfferValue).includes(norm(documentValue)));
    return { term, firmOfferValue, documentValue: documentValue || "Not stated", match };
  });
}

export function fieldsFromText(text: string, fallback: TermFields): TermFields {
  const fields: TermFields = { ...fallback };
  const grab = (label: RegExp) => text.match(label)?.[1]?.trim() ?? "";
  const commodity = grab(/commodity\s*[:\-]\s*([^\n]+)/i) || grab(/product\s*[:\-]\s*([^\n]+)/i);
  const quantity = grab(/quantity\s*[:\-]\s*([^\n]+)/i);
  const price = grab(/price\s*[:\-]\s*([^\n]+)/i);
  const incoterm = grab(/(?:incoterm|delivery)\s*[:\-]\s*([^\n]+)/i);
  const shipment = grab(/shipment\s*[:\-]\s*([^\n]+)/i);
  const payment = grab(/payment(?: terms)?\s*[:\-]\s*([^\n]+)/i);
  const packing = grab(/packing\s*[:\-]\s*([^\n]+)/i);
  if (commodity) fields.commodity = commodity;
  if (quantity) fields.quantity = quantity;
  if (price) fields.price = price;
  if (incoterm) fields.incoterm_port = incoterm;
  if (shipment) fields.shipment = shipment;
  if (payment) fields.payment = payment;
  if (packing) fields.packing = packing;
  return fields;
}
