import type { DeskDeal, DeskOffer } from "@/lib/desk-hitl/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { DEFAULT_FIRM_TERMS, DEFAULT_INDICATION_TEMPLATE } from "@/lib/desk-settings/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export { DEFAULT_FIRM_TERMS, DEFAULT_INDICATION_TEMPLATE };

const PRICE = (amount: number, currency: string) =>
  `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT`;

export function fillTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{([a-z0-9_]+)\}/gi, (_, key: string) => values[key.toLowerCase()] ?? "");
}

export function indicationValues(deal: DeskDeal, price: string) {
  const offer = selectedOffer(deal);
  return {
    buyer_name: deal.buyerName || "Buyer",
    company: deal.buyerCompany || "",
    product: deal.product,
    specification: shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || (deal.product ? "to confirm" : ""),
    quantity: deal.quantityMt ? `${deal.quantityMt} MT` : "",
    destination: deal.destination || offer?.destination || "",
    incoterm: deal.incoterm || offer?.incoterm || "",
    packing: deal.packing || deal.execution?.packing || "",
    delivery_window: deal.shipmentWindow || deal.execution?.shipmentWindow || "",
    price_per_tonne: price,
    price: [price.replace(/\s*\/\s*MT\s*$/i, "").trim(), deal.incoterm || offer?.incoterm || "", deal.destination || offer?.destination || ""].filter(Boolean).join(" "),
    inspection: deal.execution?.inspection || "",
    shipping: deal.shipmentWindow || deal.execution?.shipmentWindow || "",
    validity: "48 hours from this message",
    inquiry_id: displayRfqCode(deal.requestId),
  };
}

/** The indication saved before the buyer-facing wording changed. */
export function isLegacyIndication(text: string) {
  return /Indication price:/i.test(text) && /Valid until:/i.test(text);
}

/** Puts the specification under Product when the reviewed indication left that line out. */
export function withSpecificationLine(text: string, specification: string) {
  const shown = specification.trim();
  if (!shown || /^Specification:/m.test(text)) return text;
  if (/^Product:.*$/m.test(text)) return text.replace(/^(Product:.*)$/m, `$1\nSpecification: ${shown}`);
  return text;
}

/** Fills a blank Packing or Delivery window line when the enquiry already has that detail. */
export function fillBlankRequestLines(text: string, packing: string, delivery: string) {
  let next = text;
  if (packing.trim()) next = next.replace(/^Packing:\s*$/m, `Packing: ${packing.trim()}`);
  if (delivery.trim()) next = next.replace(/^Delivery window:\s*$/m, `Delivery window: ${delivery.trim()}`);
  return next;
}

export function indicationDraftText(deal: DeskDeal, template: string, price: string) {
  return fillTemplate(template.trim() || DEFAULT_INDICATION_TEMPLATE, indicationValues(deal, price)).trim();
}

export function firmOfferSubject(deal: Pick<DeskDeal, "product" | "quantityMt" | "destination" | "buyerCompany">) {
  const company = (deal.buyerCompany || "").trim();
  const product = (deal.product || "").trim() || "Product";
  const qty = deal.quantityMt ? `${deal.quantityMt} MT` : "Quantity to confirm";
  const destination = (deal.destination || "").trim() || "Destination to confirm";
  const head = company ? `Firm Offer: ${company} - ${product}` : `Firm Offer: ${product}`;
  return `${head} - ${qty} - ${destination}`;
}

export function isShortlisted(offer: DeskOffer) {
  return offer.shortlisted !== false;
}

/** Supplier quote against the firm offer we would send. Flags are for the desk, not the buyer. */
export function firmOfferMismatches(deal: DeskDeal): string[] {
  const offer = selectedOffer(deal);
  const order = deal.firmOffer?.order;
  if (!offer || !order) return [];
  const flags: string[] = [];
  const supplierProduct = (offer.product || deal.product || "").trim();
  if (supplierProduct && order.product && supplierProduct.toLowerCase() !== order.product.trim().toLowerCase()) {
    flags.push(`Product: supplier quoted ${supplierProduct}; the firm offer says ${order.product}.`);
  }
  if (offer.quantityMt != null && order.quantity_mt && offer.quantityMt !== order.quantity_mt) {
    flags.push(`Quantity: supplier ${offer.quantityMt} MT; the firm offer says ${order.quantity_mt} MT.`);
  }
  if (deal.buyerPrice != null && order.unit_price_usd != null && Math.abs(deal.buyerPrice - order.unit_price_usd) > 0.009) {
    flags.push(`Price: the buyer indication is ${PRICE(deal.buyerPrice, deal.currency)}; the firm offer says ${PRICE(order.unit_price_usd, order.currency || "USD")}.`);
  }
  if (offer.incoterm && order.incoterm && offer.incoterm.trim().toLowerCase() !== order.incoterm.trim().toLowerCase()) {
    flags.push(`Incoterm: supplier ${offer.incoterm}; the firm offer says ${order.incoterm}.`);
  }
  const supplierDest = (offer.destination || deal.destination || "").trim();
  const ourDest = (order.discharge_port || "").trim();
  if (supplierDest && ourDest && supplierDest.toLowerCase() !== ourDest.toLowerCase()) {
    flags.push(`Destination: supplier ${supplierDest}; the firm offer says ${ourDest}.`);
  }
  if (deal.packing && order.packing && deal.packing.trim().toLowerCase() !== order.packing.trim().toLowerCase()) {
    flags.push(`Packing: the request says ${deal.packing}; the firm offer says ${order.packing}.`);
  }
  if (deal.shipmentWindow && order.shipping && deal.shipmentWindow.trim().toLowerCase() !== order.shipping.trim().toLowerCase()) {
    flags.push(`Shipment: the request says ${deal.shipmentWindow}; the firm offer says ${order.shipping}.`);
  }
  return flags;
}

export function firmOfferLetter(input: { note: string; orderText: string; terms: string }) {
  return [input.note.trim(), input.orderText.trim(), (input.terms || DEFAULT_FIRM_TERMS).trim()].filter(Boolean).join("\n\n");
}
