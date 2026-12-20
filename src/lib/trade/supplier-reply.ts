import { extractRfqCode } from "@/lib/trade/rfq-code";
import { parseBareOffer } from "@/lib/wechat/quote-merge";

export type SupplierRfqReply = {
  rfqCode: string;
  unitPrice: string;
  currency: string;
  incoterm: string;
  loadPort: string;
  destination: string;
  noOffer: boolean;
  priced: boolean;
};

const NO_OFFER = /\b(no offer|cannot offer|can't offer|unable to offer|no quote|not quoting)\b/i;

/** Reads a supplier reply to an RFQ. The RFQ number must be in the text, or supplied from the last ask. */
export function parseSupplierRfqReply(text: string, fallbackRfq = ""): SupplierRfqReply {
  const offer = parseBareOffer(text);
  const rfqCode = extractRfqCode(text) || extractRfqCode(fallbackRfq);
  const noOffer = NO_OFFER.test(text);
  const unitPrice = noOffer ? "" : offer.unit_price;
  return {
    rfqCode,
    unitPrice,
    currency: unitPrice ? offer.currency || "USD" : "",
    incoterm: offer.incoterms,
    loadPort: offer.load_port,
    destination: offer.destination,
    noOffer,
    priced: Boolean(unitPrice),
  };
}

export function looksLikeSupplierRfqReply(text: string, lastRfqCode = "") {
  const parsed = parseSupplierRfqReply(text, lastRfqCode);
  if (extractRfqCode(text)) return true;
  return Boolean(lastRfqCode && (parsed.priced || parsed.noOffer));
}
