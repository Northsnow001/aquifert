import type { BuyerReplyKind, DeskDeal, DeskExecution, DeskOffer } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export function rfqKey(value: unknown): string {
  const n = Number(String(value ?? "").replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? String(n) : "";
}

export function fromEmailAddress(raw: unknown): string {
  if (raw && typeof raw === "object") {
    const row = raw as Record<string, unknown>;
    const nested = row.value;
    const first = Array.isArray(nested) && nested[0] && typeof nested[0] === "object" ? (nested[0] as Record<string, unknown>) : null;
    return fromEmailAddress(first?.address || row.address || row.text || row.from);
  }
  const s = String(raw ?? "").trim();
  if ((s.startsWith("{") || s.startsWith("[")) && s.includes("@")) {
    try {
      return fromEmailAddress(JSON.parse(s) as unknown);
    } catch {
      /* fall through */
    }
  }
  const m = s.match(/<([^>]+@[^>]+)>/) || s.match(/([^\s<>]+@[^\s<>]+)/);
  return (m ? m[1] : s).toLowerCase();
}

function decodeMimeHeader(value: string) {
  const raw = String(value ?? "").trim();
  const encoded = raw.match(/^=\?utf-8\?q\?([\s\S]*)\?=$/i);
  const decoded = encoded
    ? encoded[1].replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
    : raw;
  return decoded.replace(/rfq=23/gi, "rfq#");
}

function isAquifertNoReply(email: string) {
  const [local, domain] = email.split("@");
  return domain === "aquifert.com" && (local === "noreply" || local === "no-reply");
}

export function rfqKeysFromText(value: string): string[] {
  const decoded = String(value ?? "")
    .replace(/rfq=23/gi, "rfq#")
    .replace(/_/g, " ");
  const keys: string[] = [];
  const re = /(?:rfq\s*#?\s*|fo\s*[-–]?\s*|deal-)(\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(decoded))) keys.push(String(Number(m[1])));
  return [...new Set(keys)];
}

export type BuyerEmailReply = {
  from: string;
  subject: string;
  text: string;
  /** Original letter, with line breaks kept for the trade thread. */
  body: string;
  requestId: string;
  kind: BuyerReplyKind;
};

/** Gmail / n8n WF11 envelope. Not a generated proforma JSON. */
export function parseBuyerEmailReply(body: unknown): BuyerEmailReply | { ignore: true } | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  if (String(raw.document ?? "").toLowerCase() === "proforma") return null;
  const nested = raw.body && typeof raw.body === "object" && !Array.isArray(raw.body) ? (raw.body as Record<string, unknown>) : raw;
  const subject = decodeMimeHeader(String(nested.subject ?? nested.Subject ?? raw.subject ?? "").trim());
  const letter = String(nested.text ?? nested.snippet ?? nested.html ?? raw.text ?? raw.snippet ?? "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|tr)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
  const text = letter.replace(/\s+/g, " ").trim();
  const from = fromEmailAddress(nested.from ?? nested.From ?? nested.headers ?? raw.from);
  const looksLikeMail = Boolean(subject || from.includes("@") || nested.snippet);
  if (!looksLikeMail) return null;
  if (isAquifertNoReply(from)) return { ignore: true };
  const isReply = /^\s*(re|fw|fwd)\s*:/i.test(subject);
  if (/proforma invoice/i.test(subject) && !isReply) return { ignore: true };
  if (/\bfirm offer\b/i.test(subject) && !isReply) return { ignore: true };
  const requestId = rfqKeysFromText(subject)[0] || rfqKeysFromText(text)[0] || rfqKey(nested.requestId ?? nested.reference ?? raw.requestId);
  if (!from.includes("@") && !requestId) return { ignore: true };
  return {
    from,
    subject,
    text: text.slice(0, 4000),
    body: letter.slice(0, 8000),
    requestId,
    kind: classifyBuyerReply(text || subject),
  };
}

export function buyerUnitPrice(unitPrice: number, marginPct: number): number {
  const price = unitPrice * (1 + marginPct / 100);
  return Math.round(price * 100) / 100;
}

/** One margin at a time. Both filled is left for the product owner; neither field is preferred. */
export function applyMargin(unitPrice: number, marginPct: number | null, marginPerMt: number | null):
  | { error: string }
  | { marginPct: number | null; marginPerMt: number | null; buyerPrice: number } {
  const hasPct = marginPct != null && Number.isFinite(marginPct);
  const hasPer = marginPerMt != null && Number.isFinite(marginPerMt);
  if (hasPct && hasPer) {
    return { error: "Both a percentage and an amount per tonne were entered. Which one should win has not been decided, so nothing was saved. Clear one of them." };
  }
  if (hasPer) {
    if ((marginPerMt ?? 0) < 0) return { error: "The margin per tonne cannot be negative." };
    return { marginPct: null, marginPerMt, buyerPrice: Math.round((unitPrice + (marginPerMt ?? 0)) * 100) / 100 };
  }
  if (!hasPct || (marginPct ?? 0) < 0 || (marginPct ?? 0) > 80) return { error: "Margin must be between 0 and 80%." };
  return { marginPct, marginPerMt: null, buyerPrice: buyerUnitPrice(unitPrice, marginPct ?? 0) };
}

export function selectedOffer(deal: DeskDeal): DeskOffer | null {
  if (!deal.selectedOfferId) return null;
  return (deal.offers ?? []).find((offer) => offer.id === deal.selectedOfferId) ?? null;
}

/** The quote the indication was built from. An edited price does not drop it. */
export function indicationOffer(deal: DeskDeal, offerId: string): DeskOffer | null {
  const id = offerId.trim();
  const direct = id ? deal.offers.find((offer) => offer.id === id) ?? null : null;
  if (direct) return direct;
  return selectedOffer(deal) ?? recommendedOffer(deal.offers);
}

/** A price typed into the indication. Keeps the supplier quote linked underneath. */
export function editedIndicationPrice(text: string): number | null {
  const match = text.match(/(?:USD|US\$|\$)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0 || value > 100000) return null;
  return Math.round(value * 100) / 100;
}

/** When a refreshed quote gets a new id, the chosen supplier stays chosen. */
export function remapSelectedOffer(previousId: string | null, previous: DeskOffer[] | undefined, incoming: DeskOffer[]): string | null {
  if (!previousId) return null;
  if (incoming.some((item) => item.id === previousId)) return previousId;
  const old = previous?.find((item) => item.id === previousId);
  if (!old) return previousId;
  const match =
    incoming.find((item) => item.supplierName === old.supplierName && item.unitPrice === old.unitPrice) ??
    incoming.find((item) => item.supplierName === old.supplierName);
  return match?.id ?? previousId;
}

/** Lowest shortlisted quote. A recommendation for the desk, never an automatic choice. */
export function recommendedOffer(offers: DeskOffer[]): DeskOffer | null {
  let best: DeskOffer | null = null;
  for (const offer of offers) {
    if (offer.shortlisted === false) continue;
    if (!Number.isFinite(offer.unitPrice) || offer.unitPrice <= 0) continue;
    if (!best || offer.unitPrice < best.unitPrice) best = offer;
  }
  return best;
}

export type FollowUpIntent = "firm_order" | "chat";
export type DeskPhase = "rfq" | "post_yes" | "offer_review" | "pi_sent";

const PACKING_DETAIL =
  /\b(bags?|packing|jumbo|bulk|sgs|bv|coa|coo|bl\s*\+?|bl\b|lc|sblc|cad|tt\b|da\b|dp\b|origin|cfr|cif|fob|inspect|permit|25\s*kg|50\s*kg|sight|days?|payment)\b/i;
const CONFIRM_LINE =
  /^(yes|yep|yeah|ok|okay|sure|correct|confirmed?)(\s+(please\s+)?(send it|go ahead|email it))?[\s!.]*$|^(please send|send it|go ahead|email it)[\s!.]*$/i;
const GREETING_ONLY = /^(hi|hello|hey|hiya|good (morning|afternoon|evening))[\s!.]*$/i;

/** A hello on its own. It does not confirm an indication and it does not open a new trade. */
export function isBuyerGreeting(text: string) {
  return GREETING_ONLY.test(text.trim());
}

/** The firm-offer agent wrote this. A later hello is not an answer to it. */
export function isUnsolicitedFirmSummary(text: string) {
  const t = text.toLowerCase();
  return t.includes("summary of the indication agreed") || t.includes("firm offer will be sent");
}

/** One line back, so a hello is not left unanswered while the desk has the trade. */
export function deskGreetingReply(requestId: string) {
  const id = displayRfqCode(requestId);
  return `Hi. ${id} is with the desk, so I'll leave this chat with them. Tell me the fertiliser if you want a separate enquiry.`;
}

export function isDeskGreetingReply(text: string) {
  return text.includes("is with the desk") && text.includes("separate enquiry");
}
const NEW_RFQ_PHRASE =
  /\b(?:new\s+(?:order|rfq|request|enquiry|inquiry|supply|trade)|another\s+(?:order|rfq|product|supply|trade|one)|different\s+product|start\s+(?:over|again|a\s+new)|fresh\s+(?:rfq|enquiry|trade|one)|a\s+new\s+one)\b/i;

function normProduct(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

const PRODUCT_NAME =
  /\b(urea|dap|mop|map|npk|sop|kcl|tsp|ssp|uan|ammonium|nitrate|phosphate|sulphate|sulfate|potash|compound|fertilisers?|fertilizers?)\b|[a-z]*fert\b/i;

function looksLikeProductName(text: string) {
  return PRODUCT_NAME.test(text.trim());
}

/**
 * While packing is open, stay on that deal unless they clearly start something else.
 * Origin/port/country answers (india, lagos) stay. Only a different fertiliser SKU leaves.
 */
export function contractAlreadySent(deal: { salesContract?: { status?: string } | null }) {
  return deal.salesContract?.status === "sent";
}

/** A deliberate new enquiry. A greeting, or a yes to the desk, stays on the trade already in this chat. */
/** An explicit new enquiry, such as "I want a new order". A greeting does not count. */
export function asksForNewOrder(text: string) {
  return NEW_RFQ_PHRASE.test(text.trim());
}

export function buyerIsOpeningAnotherTrade(text: string, currentProduct = "") {
  const t = text.trim();
  if (!t || t.length > 160) return false;
  if (GREETING_ONLY.test(t) || CONFIRM_LINE.test(t) || isPlainRefusal(t)) return false;
  if (/^(yes|yep|yeah|ok|okay|sure)(\s+(please|pls))?[\s!.]*$/i.test(t)) return false;
  return looksLikeNewSupply(t, currentProduct) || NEW_RFQ_PHRASE.test(t);
}

const TRADE_FORK_MARK = "Reply 1 to archive it";

export function isTradeForkAsk(text: string) {
  return text.includes(TRADE_FORK_MARK) && text.includes("Reply 3 to keep it active");
}

export type TradeForkChoice = "cancel" | "continue" | "fresh";

/** The reply to the archive / continue / separate-trade question. A bare yes archives. */
export function parseTradeForkChoice(text: string): TradeForkChoice | null {
  const t = text
    .toLowerCase()
    .replace(/[^a-z0-9\s#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || t.length > 160) return null;
  if (/^(1|cancel|archive|yes|yes please|yes pls|yep|yeah|archive it|cancel it)$/.test(t)) return "cancel";
  if (/^(2|continue|stay|no|carry on|same one|this one|keep going)$/.test(t)) return "continue";
  if (/^(3|new|both|separate|new trade|start new|alongside|keep both)$/.test(t)) return "fresh";
  if (/\b(don't|do not|not)\s+cancel\b/.test(t)) return "continue";
  if (/\b(archive|cancel)\b/.test(t)) return "cancel";
  if (/\b(new trade|separate trade|start a new|another trade|keep it active)\b/.test(t)) return "fresh";
  if (/\b(continue|stay with|carry on)\b/.test(t)) return "continue";
  return null;
}

export function tradeForkQuestion(input: { requestId: string; product?: string; others?: string[] }) {
  const id = displayRfqCode(input.requestId);
  const product = (input.product || "").trim();
  const named = product ? `${id} (${product})` : id;
  const others = (input.others || []).map((item) => item.trim()).filter(Boolean);
  const aside = others.length
    ? ` ${others.join(" and ")} ${others.length === 1 ? "stays" : "stay"} on ${others.length === 1 ? "its" : "their"} own conversation.`
    : "";
  return [
    `You still have ${named} open. The sales contract has not been sent.${aside}`,
    "Reply 1 to archive it and take it off the active list.",
    "Reply 2 to continue that trade.",
    "Reply 3 to keep it active and start a separate trade. Each trade keeps its own conversation.",
  ].join("\n");
}

export function looksLikeNewRfq(text: string, currentProduct = ""): boolean {
  const t = text.trim();
  if (!t) return false;
  if (CONFIRM_LINE.test(t)) return false;
  if (PACKING_DETAIL.test(t) && t.length < 240) return false;
  if (/\d/.test(t)) return false;
  if (NEW_RFQ_PHRASE.test(t) || GREETING_ONLY.test(t)) return true;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length > 6) return false;
  const token = normProduct(t);
  const current = normProduct(currentProduct);
  if (current && token && (token.includes(current) || current.includes(token))) return false;
  return looksLikeProductName(t);
}

/** Firm offer already sent, or the proforma is out. Price, quantity, and port stay as they are. */
export function offerIsLocked(deal: {
  firmOffer?: { status?: string } | null;
  pi?: { status?: string } | null;
}): boolean {
  return deal.pi?.status === "sent" || deal.firmOffer?.status === "sent";
}

/** The buyer is pointing back at the document already sent, not at a new supply. */
export function mentionsLockedRequest(text: string, requestId = ""): boolean {
  if (/\b(proforma|invoice|\bpi\b)\b/i.test(text)) return true;
  if (/\brfq\s*#?\s*\d+\b/i.test(text)) return true;
  const id = requestId.trim().toLowerCase();
  return Boolean(id && text.toLowerCase().includes(id));
}

/**
 * A different product, or a phrase such as "new supply".
 * A quantity and port ("600 Apapa port") is not enough on its own.
 */
export function looksLikeNewSupply(text: string, currentProduct = ""): boolean {
  const t = text.trim();
  if (!t || CONFIRM_LINE.test(t) || GREETING_ONLY.test(t)) return false;
  if (NEW_RFQ_PHRASE.test(t)) return true;
  if (/\d/.test(t) || (PACKING_DETAIL.test(t) && t.length < 240)) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length > 6 || !looksLikeProductName(t)) return false;
  const token = normProduct(t);
  const current = normProduct(currentProduct);
  if (current && token && (token.includes(current) || current.includes(token))) return false;
  return true;
}

/** Keep the product already named on the draft. A bare quantity does not replace it. */
export function draftProductFrom(text: string, previous = ""): string {
  const t = text.trim();
  if (!t || /\d/.test(t) || NEW_RFQ_PHRASE.test(t) || !looksLikeProductName(t)) return previous;
  return t.slice(0, 80);
}

export type LockedInbound = {
  take: "follow_up" | "new_supply";
  phase: DeskPhase;
  product: string;
};

/**
 * On a locked request: a new product stays a draft, and everything else is a follow-up.
 * An open draft keeps the following messages, including a quantity, off that request.
 */
/**
 * The locked proforma only takes the message when no indication is waiting
 * and no firm-offer terms are being collected. Naming the proforma still
 * pulls the message back. A YES to Matt's price must not land here.
 */
export function shouldTakeLocked(input: {
  hasOpenIndication: boolean;
  collectingTerms: boolean;
  acceptingFirmOffer: boolean;
  namesDocument: boolean;
}): boolean {
  if (input.acceptingFirmOffer) return false;
  if (input.namesDocument) return true;
  if (input.hasOpenIndication || input.collectingTerms) return false;
  return true;
}

export function lockedInboundDecision(input: {
  text: string;
  product: string;
  requestId: string;
  draft: string | null;
  piSent: boolean;
}): LockedInbound {
  const namedThisTrade = Boolean(
    input.requestId.trim() && input.text.toLowerCase().includes(input.requestId.trim().toLowerCase()),
  );
  const namedDocument = /\b(proforma|invoice|\bpi\b)\b/i.test(input.text);
  const opening = input.draft !== null || looksLikeNewSupply(input.text, input.product);
  if (namedThisTrade || namedDocument) {
    return { take: "follow_up", phase: input.piSent ? "pi_sent" : "offer_review", product: input.draft ?? "" };
  }
  if (opening) {
    return { take: "new_supply", phase: "rfq", product: draftProductFrom(input.text, input.draft ?? "") };
  }
  return { take: "follow_up", phase: input.piSent ? "pi_sent" : "offer_review", product: input.draft ?? "" };
}

export function deskPhase(input: {
  event: string;
  collectingTerms?: boolean;
  status?: string;
  firmOfferStatus?: string;
  piStatus?: string;
}): DeskPhase {
  if (input.collectingTerms || input.event === "firm_interest") return "post_yes";
  if (input.piStatus === "sent") return "pi_sent";
  if (input.firmOfferStatus === "sent" || input.status === "firm_interest") return "offer_review";
  return "rfq";
}

export function parseFollowUpIntent(raw: string): FollowUpIntent | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as { intent?: unknown };
    const value = String(parsed.intent ?? "").toLowerCase().trim();
    if (value === "firm_order" || value === "details" || value === "followup") return "firm_order";
    if (value === "chat" || value === "rfq" || value === "new") return "chat";
  } catch {
    if (/\bfirm_order\b/i.test(cleaned)) return "firm_order";
    if (/\bchat\b/i.test(cleaned)) return "chat";
  }
  return null;
}

export function parseReplyIntent(raw: string): BuyerReplyKind | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as { intent?: unknown; kind?: unknown };
    const value = String(parsed.intent ?? parsed.kind ?? "")
      .toLowerCase()
      .trim();
    if (value === "yes" || value === "confirm" || value === "confirmed") return "agree";
    if (value === "agree" || value === "negotiate" || value === "chat") return value;
  } catch {
    const token = cleaned.toLowerCase().match(/\b(agree|negotiate|chat)\b/)?.[1];
    if (token === "agree" || token === "negotiate" || token === "chat") return token;
  }
  return null;
}

/** A flat no to the indication. Not a counter, and not a new enquiry. */
export function isPlainRefusal(text: string): boolean {
  const t = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || t.length > 40) return false;
  if (/\b(but|too|high|lower|price|port|qty|quantity|mt|usd|can|could)\b/.test(t)) return false;
  return /^(no|nope|nah|no thanks|no thank you|not interested|not for us|pass|decline|declined|stop|cancel|no offer)$/.test(t);
}

/** Latest standalone price in the negotiation, skipping the order quantity. */
export function agreedPriceFromThread(input: {
  quantityMt: number | null;
  messages: Array<{ from: string; text: string }>;
}): number | null {
  let found: number | null = null;
  for (const msg of input.messages) {
    if (msg.from !== "buyer" && msg.from !== "desk") continue;
    const match = msg.text.trim().match(/^(?:usd|us\$|\$)?\s*(\d{2,5}(?:\.\d{1,2})?)\s*(?:\/\s*mt|per\s*mt)?$/i);
    if (!match) continue;
    const price = Number(match[1]);
    if (!Number.isFinite(price) || price < 20 || price > 5000) continue;
    if (input.quantityMt != null && price === input.quantityMt) continue;
    found = price;
  }
  return found;
}

/** A change to price, volume, or terms, said without the words the keyword list already catches. */
export function looksLikeCounter(text: string): boolean {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  return /\b(can you|could you|what about|how about|your best|best price|last price|target price|target|instead of|do better|come down)\b/.test(t);
}

export function classifyBuyerReply(text: string): BuyerReplyKind {
  const t = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return "chat";
  if (
    /\b(no|not|dont|don't|cannot|cant|too high|too much|lower|reduce|negotiate|counter|expensive|load port)\b/.test(
      t,
    )
  ) {
    return "negotiate";
  }
  if (
    /^(yes|yeah|yep|ok|okay|sure|agree|agreed|confirm|confirmed|accept|accepted|proceed|interested|deal|go ahead|i agree|we agree|happy with that|that works)(\s|$)/.test(
      t,
    )
  ) {
    return "agree";
  }
  if (/\b(yes|agree|confirm|accept|interested)\b/.test(t) && t.length < 80) return "agree";
  return "chat";
}

export type MillFirmOfferPayload = {
  event: "firm_offer_sent_mill";
  dealId: string;
  requestId: string;
  supplierName: string;
  wechatOpenId: string;
  product: string;
  quantityMt: number | null;
  packing: string;
  documentation: string;
  incoterm: string;
  destination: string;
  shipping: string;
  paymentTerms: string;
  currency: string;
  supplierUnitPrice: number;
  millMessage: string;
};

function millDocsReq(deal: DeskDeal): string {
  const kinds = new Set((deal.foPack?.attachments ?? []).map((item) => item.kind));
  const parts: string[] = [];
  if (kinds.has("coa")) parts.push("COA");
  if (kinds.has("tds")) parts.push("TDS");
  if (parts.length) return `${parts.join("/")} req`;
  return (deal.execution?.documentation || deal.firmOffer?.order.documents || "").trim();
}

/** Supplier-facing text may only show their quote. Never indication, margin, or buyer unit. */
export function hideBuyerPriceFromSupplier(text: string, buyerPrice: number | null | undefined, supplierUnit: number) {
  if (buyerPrice == null || !(buyerPrice > 0) || Math.abs(buyerPrice - supplierUnit) < 0.001) return text;
  const tokens = new Set(
    [String(buyerPrice), buyerPrice.toFixed(2), buyerPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })].filter(
      (token) => token && token !== String(supplierUnit),
    ),
  );
  let next = text;
  for (const token of tokens) next = next.split(token).join("");
  return next;
}

/** WeChat to the chosen mill after Matt emails the FO. Price is mill RFQ quote only. */
export function millFirmOfferWeChat(deal: DeskDeal): MillFirmOfferPayload | null {
  const offer = selectedOffer(deal);
  if (!offer || !(offer.unitPrice > 0)) return null;
  const fo = deal.firmOffer?.order;
  const exec = deal.execution;
  const qty = deal.quantityMt ?? offer.quantityMt;
  const packing = exec?.packing || fo?.packing || "";
  const destination = exec?.destinationPort || fo?.discharge_port || deal.destination || offer.destination || "";
  const incoterm = exec?.incoterm || fo?.incoterm || deal.incoterm || offer.incoterm || "";
  const shipping = exec?.shipmentWindow || fo?.shipping || "";
  const payment = (exec?.paymentTerms || fo?.payment_terms || "").trim() || "TBA";
  const documentation = millDocsReq(deal);
  const product = deal.product || fo?.product || "";
  const specification = shownSpecification(product, deal.specification || exec?.specification || fo?.form_grade || "") || "to confirm";
  const currency = offer.currency || deal.currency || "USD";
  const qtyBit = qty ? `${qty}MT` : "";
  const line2 = [product && qtyBit ? `${product} ${qtyBit}` : product || qtyBit, specification, packing, documentation]
    .filter(Boolean)
    .join(" | ");
  const line3 = [`${incoterm} ${destination}`.trim(), shipping ? `Ship: ${shipping}` : ""].filter(Boolean).join(" | ");
  const price = `${currency} ${offer.unitPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / MT`;
  let millMessage = [
    `Firm Offer: AQ Trade ID ${displayRfqCode(deal.requestId)}`,
    line2,
    line3,
    `Payment/Validity: ${payment}`,
    `Price: ${price}`,
    "Please check email & reply with best offer.",
  ]
    .filter(Boolean)
    .join("\n");
  millMessage = hideBuyerPriceFromSupplier(millMessage, deal.buyerPrice, offer.unitPrice);
  return {
    event: "firm_offer_sent_mill",
    dealId: deal.id,
    requestId: deal.requestId,
    supplierName: offer.supplierName,
    wechatOpenId: offer.wechatOpenId || fo?.supplier.wechat_open_id || "",
    product,
    quantityMt: qty,
    packing,
    documentation,
    incoterm,
    destination,
    shipping,
    paymentTerms: payment,
    currency,
    supplierUnitPrice: offer.unitPrice,
    millMessage,
  };
}

export function isIndicationAsk(text: string): boolean {
  return /reply yes to confirm firm interest/i.test(text);
}

export type DeskConversation = {
  id: string;
  status: string;
  updatedAt: string;
  /** Still collecting firm-offer terms on this trade. */
  collectingTerms?: boolean;
  messages: Array<{ at: string; from: string; text: string }>;
};

export type WhatsAppRoute =
  | { kind: "accept"; id: string }
  | { kind: "hold"; id: string }
  | { kind: "continue_terms"; id: string }
  | { kind: "open"; indicationId?: string };

const DESK_OWNED_STATUS = new Set(["waiting_desk", "indication_sent", "negotiating"]);

function timeOf(value: string) {
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : 0;
}

function lastDeskLine(deal: DeskConversation) {
  for (let i = deal.messages.length - 1; i >= 0; i -= 1) {
    if (deal.messages[i].from === "desk" && deal.messages[i].text.trim()) return deal.messages[i];
  }
  return null;
}

function activityAt(deal: DeskConversation) {
  const latest = deal.messages.reduce((max, row) => Math.max(max, timeOf(row.at)), 0);
  return Math.max(latest, timeOf(deal.updatedAt));
}

function sameLine(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** The trade whose last desk line is the WhatsApp the buyer is actually answering. */
function dealBeingAnswered(deals: DeskConversation[], lastOutbound: string) {
  const outbound = lastOutbound.trim();
  if (outbound) {
    const matched = deals.filter((deal) => {
      const line = lastDeskLine(deal);
      return Boolean(line && sameLine(line.text, outbound));
    });
    if (matched.length) return matched.sort((a, b) => activityAt(b) - activityAt(a))[0];
    if (isIndicationAsk(outbound)) {
      const waiting = deals.filter(
        (deal) => deal.status === "indication_sent" && isIndicationAsk(lastDeskLine(deal)?.text || ""),
      );
      if (waiting.length) return waiting.sort((a, b) => activityAt(b) - activityAt(a))[0];
    }
    return null;
  }
  const withDesk = deals.filter((deal) => lastDeskLine(deal));
  if (!withDesk.length) return null;
  return withDesk.sort((a, b) => timeOf(lastDeskLine(b)!.at) - timeOf(lastDeskLine(a)!.at))[0];
}

function newestOwned(deals: DeskConversation[]) {
  const owned = deals.filter((deal) => DESK_OWNED_STATUS.has(deal.status));
  if (!owned.length) return null;
  return [...owned].sort((a, b) => activityAt(b) - activityAt(a))[0];
}

/** A greeting stays on the trade the desk last spoke on, not on a firm-offer summary. */
function dealForGreeting(deals: DeskConversation[]) {
  const owned = deals.filter((deal) => DESK_OWNED_STATUS.has(deal.status));
  if (!owned.length) return null;
  const human = owned.filter((deal) => {
    const line = lastDeskLine(deal);
    return !line || !isUnsolicitedFirmSummary(line.text);
  });
  const pool = human.length ? human : owned;
  return [...pool].sort((a, b) => {
    const aAt = timeOf(lastDeskLine(a)?.at || a.updatedAt);
    const bAt = timeOf(lastDeskLine(b)?.at || b.updatedAt);
    return bAt - aAt;
  })[0];
}

/**
 * Bind one WhatsApp to a single trade.
 * YES accepts an indication only when that indication is the message just sent.
 * A later desk line, including a phone-call question, keeps the reply on that conversation.
 */
export function routeWhatsAppToDeal(input: {
  text: string;
  startingNew: boolean;
  lastOutbound?: string;
  deals: DeskConversation[];
}): WhatsAppRoute {
  if (isBuyerGreeting(input.text)) {
    const greeted = dealForGreeting(input.deals);
    if (greeted) return { kind: "hold", id: greeted.id };
  }
  const answered = dealBeingAnswered(input.deals, input.lastOutbound || "");
  const question = (input.lastOutbound || "").trim() || (answered ? lastDeskLine(answered)?.text || "" : "");
  const answeringIndication = Boolean(
    answered && answered.status === "indication_sent" && isIndicationAsk(question),
  );
  const askedAt = answered ? timeOf(lastDeskLine(answered)?.at || "") : 0;
  const laterDeskLine = Boolean(
    answered &&
      input.deals.some((deal) => {
        if (deal.id === answered.id) return false;
        const line = lastDeskLine(deal);
        return Boolean(line && timeOf(line.at) > askedAt);
      }),
  );
  if (!input.startingNew && answeringIndication && answered && !laterDeskLine) {
    if (classifyBuyerReply(input.text) === "agree" && !isPlainRefusal(input.text)) {
      return { kind: "accept", id: answered.id };
    }
    if (
      classifyBuyerReply(input.text) === "negotiate" ||
      isPlainRefusal(input.text) ||
      looksLikeCounter(input.text)
    ) {
      return { kind: "open", indicationId: answered.id };
    }
  }
  if (!input.startingNew && answered?.collectingTerms && !isIndicationAsk(question) && !laterDeskLine) {
    return { kind: "continue_terms", id: answered.id };
  }
  if (!input.startingNew) {
    const collecting = input.deals.filter((deal) => deal.collectingTerms);
    if (collecting.length) {
      const live = [...collecting].sort((a, b) => activityAt(b) - activityAt(a))[0];
      return { kind: "continue_terms", id: live.id };
    }
  }
  if (!input.startingNew) {
    if (!laterDeskLine && answered && DESK_OWNED_STATUS.has(answered.status)) return { kind: "hold", id: answered.id };
    const live = newestOwned(input.deals);
    if (live) return { kind: "hold", id: live.id };
  }
  return { kind: "open", indicationId: answeringIndication && answered ? answered.id : undefined };
}

/** Agents stay off a desk-owned thread unless this line is a new enquiry. */
export function inboundAgentEvent(input: {
  wake: boolean;
  openingNew: boolean;
  status: string;
  fallbackEvent: string;
  latestRfqOwnedByDesk: boolean;
}) {
  const status = input.status.trim();
  const humanOwns = status === "waiting_desk" || status === "indication_sent" || status === "negotiating";
  if (humanOwns) return "desk";
  if (status === "firm_interest") return input.openingNew ? "chat" : "firm_interest";
  if (input.wake && input.openingNew) return "chat";
  if ((input.fallbackEvent === "chat" || input.wake) && input.latestRfqOwnedByDesk && !input.openingNew) return "desk";
  if (input.wake) return "chat";
  if (humanOwns) return "desk";
  return input.fallbackEvent || "chat";
}

/** Once they have said YES, never resend the indication WhatsApp. */
export function retireQueuedIndicationAsks<T extends { from: string; text: string; outboundStatus?: "queued" | "sent" | "failed" }>(
  messages: T[],
): T[] {
  return messages.map((msg) =>
    msg.from === "desk" && msg.outboundStatus === "queued" && isIndicationAsk(msg.text)
      ? { ...msg, outboundStatus: "sent" as const }
      : msg,
  );
}

export function indicationWhatsApp(deal: DeskDeal): string {
  const offer = selectedOffer(deal);
  const qty = deal.quantityMt ? `${deal.quantityMt} MT` : "your volume";
  const price =
    deal.buyerPrice != null
      ? `${deal.currency} ${deal.buyerPrice.toLocaleString("en-GB", { maximumFractionDigits: 2 })} / MT`
      : "price on request";
  const dest = deal.destination || offer?.destination || "";
  const specification = shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || (deal.product ? "to confirm" : "");
  const lines = [
    `Aquifert desk — ${deal.product}`,
    specification ? `Specification: ${specification}` : "",
    `${qty}${dest ? ` to ${dest}` : ""}${deal.incoterm || offer?.incoterm ? `, ${deal.incoterm || offer?.incoterm}` : ""}.`,
    `Indication: ${price}.`,
    "Reply YES to confirm firm interest, or tell us what you need changed.",
  ];
  return lines.filter(Boolean).join("\n");
}

export function emptyExecution(partial?: Partial<DeskExecution>): DeskExecution {
  return {
    packing: "",
    origin: "",
    destinationPort: "",
    incoterm: "",
    shipmentWindow: "",
    paymentTerms: "",
    inspection: "",
    documentation: "",
    specification: "",
    urgency: "",
    notes: "",
    confirmedAt: "",
    ...partial,
  };
}

/** A lone YES after the indication — not a packing or payment answer. */
export function isBareConfirm(text: string): boolean {
  return /^(yes|yeah|yep|ok|okay|sure|agree|agreed|confirm|confirmed|accept|accepted|proceed|deal|go ahead|i agree|we agree)[\s!.]*$/i.test(
    text.trim(),
  );
}

export function firmOfferPackingAsk(input: {
  product?: string;
  quantityMt?: string | number | null;
  currency?: string;
  buyerPrice?: number | null;
}): string {
  const product = String(input.product || "the product").trim() || "the product";
  const qty = input.quantityMt != null && String(input.quantityMt).trim() ? `${input.quantityMt} MT of ` : "";
  const price =
    input.buyerPrice != null
      ? ` at ${input.currency || "USD"} ${Number(input.buyerPrice).toLocaleString("en-GB")} / MT`
      : "";
  return `Good — we can proceed${price}. How would you like the ${qty}${product} packed? 25kg bags, jumbo bags, or bulk?`;
}

function labelledField(text: string, key: string): string {
  const re = new RegExp(`(?:^|[\\n\\r·•\\-*])\\s*${key}\\s*[:\\-]\\s*([^\\n\\r]+)`, "i");
  const hit = text.match(re);
  return hit ? hit[1].replace(/\s+/g, " ").trim().slice(0, 160) : "";
}

export function looksLikePackingAnswer(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 80 || isBareConfirm(t)) return false;
  return /^(bulk|jumbo(\s+bags?)?|big bags?|tonne bags?|25\s*kg(\s+bags?)?|50\s*kg(\s+bags?)?)$/i.test(t) || /\b(bulk|jumbo|big bags?|25\s*kg|50\s*kg)\b/i.test(t);
}

export function looksLikePaymentAnswer(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 120 || isBareConfirm(t)) return false;
  return /\b(lc(\s+at\s+sight)?|sblc|cad|tt\b|t\/t|da\b|dp\b|bl\s*\+?\s*\d+)\b/i.test(t);
}

/** RFQ recap and trade-book fields already agreed — do not re-ask or overwrite with YES. */
export function knownFirmTermsFromThread(messages: Array<{ text?: string } | string>): Partial<DeskExecution> {
  let packing = "";
  let shipmentWindow = "";
  let incoterm = "";
  let destinationPort = "";
  let specification = "";
  for (const row of messages) {
    const t = typeof row === "string" ? row : String(row?.text || "");
    packing = labelledField(t, "packing") || packing;
    shipmentWindow = labelledField(t, "shipping(?: window)?") || labelledField(t, "shipment") || shipmentWindow;
    const portLine = labelledField(t, "incoterms?\\s*/\\s*port") || labelledField(t, "incoterms?");
    if (portLine) {
      const term = portLine.match(/\b(CIF|CFR|FOB|CPT|CIP|DAP|DDP|FCA|EXW)\b/i);
      if (term) incoterm = term[1].toUpperCase();
      destinationPort =
        portLine.replace(/\b(CIF|CFR|FOB|CPT|CIP|DAP|DDP|FCA|EXW)\b/gi, "").replace(/^[\s,/-]+|[\s,/-]+$/g, "").trim() || destinationPort;
    }
    const product = labelledField(t, "product");
    const grade = product.match(/\(([^)]+)\)/);
    if (grade) specification = grade[1].trim();
    specification = labelledField(t, "specifications?") || specification;
  }
  if (!packing) {
    for (const row of messages) {
      const t = typeof row === "string" ? row : String(row?.text || "").trim();
      if (looksLikePackingAnswer(t) && t.length < 40) packing = t;
    }
  }
  return { packing, shipmentWindow, incoterm, destinationPort, specification };
}

export function seedFirmExecution(exec: DeskExecution, ...known: Array<Partial<DeskExecution> | null | undefined>): DeskExecution {
  const next = { ...exec };
  for (const src of known) {
    if (!src) continue;
    for (const key of [
      "packing",
      "origin",
      "destinationPort",
      "incoterm",
      "shipmentWindow",
      "paymentTerms",
      "inspection",
      "documentation",
      "specification",
      "urgency",
    ] as const) {
      if (!String(next[key] || "").trim() && src[key]) next[key] = String(src[key]).trim();
    }
  }
  return emptyExecution(next);
}

const FIRM_TERM_FIELDS = [
  "packing",
  "origin",
  "destinationPort",
  "incoterm",
  "shipmentWindow",
  "paymentTerms",
  "inspection",
  "documentation",
] as const satisfies readonly (keyof DeskExecution)[];

const FIRM_TERM_QUESTIONS: Record<(typeof FIRM_TERM_FIELDS)[number], string> = {
  packing: "How would you like it packed — 25kg bags, jumbo bags, or bulk?",
  origin: "Any origin you can accept, or origins you cannot take?",
  destinationPort: "Which discharge port should we use?",
  incoterm: "Is this FOB, CFR, or CIF?",
  shipmentWindow: "What shipment window do you need?",
  paymentTerms: "How would you like to pay — LC at sight, CAD, or BL plus 30, 60, or 90 days?",
  inspection: "Do you want inspection — SGS, Bureau Veritas, or none?",
  documentation: "Which documents do you need — COA, certificate of origin, phytosanitary, or an import permit?",
};

function nextFirmGap(exec: DeskExecution) {
  return FIRM_TERM_FIELDS.find((key) => !String(exec[key] || "").trim()) ?? null;
}

/** Fill the next blank commercial field from the buyer's WhatsApp answer. */
export function applyBuyerTermAnswer(exec: DeskExecution, text: string): DeskExecution {
  const value = text.trim().slice(0, 500);
  if (!value || isBareConfirm(value)) return exec;
  if (looksLikePackingAnswer(value)) return { ...exec, packing: value };
  const gap = nextFirmGap(exec);
  if (!gap) return { ...exec, notes: [exec.notes, value].filter(Boolean).join(" · ") };
  if (gap === "origin" && /^(no|nope|nah|none|any|any origin|no restriction|no restrictions)$/i.test(value)) {
    return { ...exec, origin: "Any origin" };
  }
  if (gap === "inspection" && /^(no|nope|nah|none|no inspection)$/i.test(value)) {
    return { ...exec, inspection: "none" };
  }
  return { ...exec, [gap]: value };
}

export type ConfirmationFields = {
  reference?: string;
  buyerName?: string;
  company?: string;
  product?: string;
  specification?: string;
  quantity?: string;
  packing?: string;
  origin?: string;
  destination?: string;
  incoterm?: string;
  shipmentWindow?: string;
  payment?: string;
  inspection?: string;
  documents?: string;
};

/** The last check before a firm offer. Same labelled lines as the indication. */
export function finalConfirmationText(fields: ConfirmationFields) {
  const line = (label: string, value?: string) => {
    const text = (value || "").trim();
    return text ? `${label}: ${text}` : "";
  };
  const who = [fields.buyerName, fields.company].map((item) => (item || "").trim()).filter(Boolean);
  const details = [
    line("Product", fields.product),
    fields.product?.trim() ? line("Specification", shownSpecification(fields.product, fields.specification) || "to confirm") : "",
    line("Quantity", fields.quantity),
    line("Packing", fields.packing),
    line("Origin", fields.origin),
    line("Destination", fields.destination),
    line("Incoterm", fields.incoterm),
    line("Delivery window", fields.shipmentWindow),
    line("Payment", fields.payment),
    line("Inspection", fields.inspection),
    line("Documents", fields.documents),
  ].filter(Boolean);
  return [
    fields.reference?.trim() ? `Please confirm these details — ${fields.reference.trim()}` : "Please confirm these details",
    "",
    ...who,
    ...(who.length ? [""] : []),
    ...details,
    "",
    "Reply YES if that is correct, or tell us what to change.",
  ].join("\n").trim();
}

export function firmTermsRecap(exec: DeskExecution, enquiry?: Omit<ConfirmationFields, "packing" | "payment" | "inspection" | "documents">) {
  return finalConfirmationText({
    ...enquiry,
    packing: exec.packing,
    origin: enquiry?.origin || exec.origin,
    destination: enquiry?.destination || exec.destinationPort,
    incoterm: enquiry?.incoterm || exec.incoterm,
    shipmentWindow: enquiry?.shipmentWindow || exec.shipmentWindow,
    payment: exec.paymentTerms,
    inspection: exec.inspection,
    documents: exec.documentation,
  });
}

export function nextFirmAsk(exec: DeskExecution): { kind: "question" | "recap"; text: string } {
  const gap = nextFirmGap(exec);
  if (!gap) return { kind: "recap", text: firmTermsRecap(exec) };
  return { kind: "question", text: FIRM_TERM_QUESTIONS[gap] };
}

const FIRM_ASK_ALREADY = /how would you like it packed|how would you like the .+ packed|origin you can accept|discharge port|fob, cfr, or cif|shipment window do you need|how would you like to pay|want inspection|which documents do you need/i;

export function firmOfferNextAsk(
  _exec: DeskExecution,
  deal?: { product?: string; quantityMt?: number | null; currency?: string; buyerPrice?: number | null },
  _lastDesk = "",
): { kind: "question" | "recap"; text: string } {
  const price =
    deal?.buyerPrice != null
      ? `USD ${Number(deal.buyerPrice).toLocaleString("en-GB")} / MT`
      : "the agreed price";
  return {
    kind: "question",
    text: `Please confirm you want to proceed at ${price}. Reply YES and the desk will send the firm offer.`,
  };
}

const num = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
};
const text = (value: unknown, max = 240) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function parseShortlistBody(body: unknown): {
  requestId: string;
  product: string;
  quantityMt: number | null;
  destination: string;
  incoterm: string;
  buyerName: string;
  buyerPhone: string;
  buyerCompany: string;
  buyerEmail: string;
  packing: string;
  shipmentWindow: string;
  specification: string;
  offers: DeskOffer[];
  callbackUrl: string | null;
  currency: string;
} | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  const requestId = text(raw.requestId || raw.request_id, 80);
  const product = text(raw.product, 120);
  if (!requestId || !product) return null;

  const offersRaw = Array.isArray(raw.offers) ? raw.offers : [];
  const offers: DeskOffer[] = offersRaw
    .map((item, index): DeskOffer | null => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const unitPrice = num(o.unitPrice ?? o.unit_price ?? o.price);
      if (unitPrice === null || unitPrice <= 0) return null;
      return {
        id: text(o.id, 64) || `off-${index + 1}`,
        supplierName: text(o.supplierName ?? o.supplier_name ?? o.supplier, 120) || `Supplier ${index + 1}`,
        unitPrice,
        currency: text(o.currency, 8) || text(raw.currency, 8) || "USD",
        incoterm: text(o.incoterm, 24),
        quantityMt: num(o.quantityMt ?? o.quantity_mt ?? o.qty),
        loadPort: text(o.loadPort ?? o.load_port, 120),
        destination: text(o.destination ?? o.dest, 120),
        receivedAt: text(o.receivedAt ?? o.received_at, 40),
        notes: text(o.notes, 500),
        wechatOpenId: text(o.wechatOpenId ?? o.wechat_open_id ?? o.openid ?? o.openId ?? o.wechatId, 80),
        product: text(o.product, 120) || product,
        supplierEmail: text(o.supplierEmail ?? o.supplier_email ?? o.email, 160),
        channel: text(o.channel, 16) === "whatsapp" ? "whatsapp" : text(o.wechatOpenId ?? o.wechat_open_id ?? o.openid ?? o.openId ?? o.wechatId, 80) ? "wechat" : "email",
        shortlisted: typeof o.shortlisted === "boolean" ? o.shortlisted : index < 3,
      };
    })
    .filter((o): o is DeskOffer => Boolean(o));

  if (!offers.length) return null;

  const buyer = raw.buyer && typeof raw.buyer === "object" ? (raw.buyer as Record<string, unknown>) : {};
  return {
    requestId,
    product,
    quantityMt: num(raw.quantityMt ?? raw.quantity_mt ?? raw.qty),
    destination: text(raw.destination ?? raw.dest, 120),
    incoterm: text(raw.incoterm, 24),
    buyerName: text(buyer.name ?? raw.buyerName, 120),
    buyerPhone: text(buyer.phone ?? raw.buyerPhone ?? raw.phone, 40).replace(/\s+/g, ""),
    buyerCompany: text(buyer.company ?? raw.buyerCompany, 160),
    buyerEmail: text(buyer.email ?? raw.buyerEmail ?? raw.email, 160),
    packing: text(raw.packing, 80),
    shipmentWindow: text(raw.shipmentWindow ?? raw.shipment_window ?? raw.shipping, 120),
    specification: text(raw.specification, 160),
    offers,
    callbackUrl: text(raw.callbackUrl ?? raw.resumeUrl ?? raw.waitUrl, 2000) || null,
    currency: text(raw.currency, 8) || offers[0].currency || "USD",
  };
}
