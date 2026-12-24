import { displayRfqCode, extractRfqCode, normalizeRfqCode } from "@/lib/trade/rfq-code";

const NEW_TRADE_PHRASE =
  /\b(?:new\s+(?:order|rfq|request|enquiry|inquiry|supply|trade)|another\s+(?:order|rfq|product|supply|trade|one)|different\s+product|start\s+(?:over|again|a\s+new)|fresh\s+(?:rfq|enquiry|trade|one)|a\s+new\s+one)\b/i;

/** Natural ways of asking to buy, not only the words "new order". */
const WANTS_TO_ORDER =
  /\b(?:make|place|put|raise)\s+(?:an?\s+)?(?:new\s+)?(?:order|rfq|enquiry|inquiry|request)\b|\b(?:want|need|like|looking|wish)\s+to\s+(?:buy|order|purchase|place)\b|\b(?:buy|order|purchase)\s+(?:some\s+)?(?:fertilisers?|fertilizers?)\b|\b(?:need|want)\s+(?:to\s+)?(?:order|buy)\b|\blooking\s+for\s+(?:a\s+)?(?:fertilisers?|fertilizers?|product)\b/i;

const COURTESY_RE =
  /^(hi+|hello|hey|yo|gm|good\s+(morning|afternoon|evening)|start|thanks|thank you|thx|ok|okay|okey|noted|cheers|great|perfect|cool|alright|all good)(([\s!,.]+(thanks|thank you|thx))*)?([\s!.]*)$/i;

const FRESH_GREETING =
  /^(hi+|hello|hey|hiya|yo|gm|good\s+(morning|afternoon|evening)|start)[\s!.]*$/i;

const WAITING_STATUSES = new Set(["open", "rfq_sent", "awaiting_desk"]);

export type BuyerDeskPhase = "rfq" | "waiting_indication" | "post_yes" | "offer_review" | "pi_sent";
export type TradeBindKind = "courtesy" | "same_trade" | "new_trade" | "unclear";

export function isCourtesyMessage(text: string) {
  const t = text.trim();
  if (!t || t.length > 80) return false;
  return COURTESY_RE.test(t);
}

/** A greeting or an explicit new order. The RFQ agent should answer, even if another Trade ID is already with the desk. */
export function buyerIsStartingFresh(text: string) {
  const t = text.trim();
  if (!t || t.length > 120) return false;
  return FRESH_GREETING.test(t) || NEW_TRADE_PHRASE.test(t);
}

/** Price talk stays with the desk, even if a new enquiry was opened earlier. */
export function looksLikeDeskNegotiation(text: string) {
  return /\b(price|cheaper|discount|usd|per\s*mt|indication|too high|too expensive|can you do|lower|counter)\b|\$/i.test(
    text.trim(),
  );
}

/** A short fertiliser name or grade, including a brand plus number such as Lenny 56 or Dap3. */
export function looksLikeProductGrade(text: string) {
  const t = text.trim();
  if (!t || t.length > 40) return false;
  if (isCourtesyMessage(t) || buyerIsStartingFresh(t) || looksLikeDeskNegotiation(t)) return false;
  if (looksLikeFertiliserSku(t)) return true;
  if (!/^[A-Za-z][A-Za-z0-9]*(?:[ -][A-Za-z0-9]+){0,3}$/.test(t)) return false;
  return /[A-Za-z]/.test(t) && /\d/.test(t);
}

const INTAKE_WINDOW_MS = 3 * 60 * 60 * 1000;

/** True while the buyer is answering the RFQ agent and a new Trade ID has not been issued yet. */
export function rfqIntakeIsOpen(extras: unknown, now = Date.now()) {
  if (!extras || typeof extras !== "object" || Array.isArray(extras)) return false;
  const at = Date.parse(String((extras as Record<string, unknown>).new_intake_at || ""));
  return Number.isFinite(at) && now - at >= 0 && now - at < INTAKE_WINDOW_MS;
}

/**
 * The RFQ agent should hear this turn: a greeting, a new order, a product grade,
 * or any follow-up while that new enquiry is still being collected.
 */
export function buyerTurnBelongsToRfqAgent(text: string, extras?: unknown, now = Date.now()) {
  if (looksLikeDeskNegotiation(text)) return false;
  if (buyerIsStartingFresh(text) || looksLikeProductGrade(text)) return true;
  return rfqIntakeIsOpen(extras, now);
}

export type IntakeDecision = {
  wake: boolean;
  /** This line belongs to a new enquiry, so it must not get the holding reply for the trade already with the desk. */
  continueNewOrder: boolean;
  openIntake: boolean;
  closeIntake: boolean;
};

/**
 * A desk-owned Trade ID only yields to an explicit new order, and then to the
 * answers that follow it (the product, the quantity, the destination).
 * A product name on its own stays with the trade already on the desk.
 */
export function intakeDecision(input: { text: string; deskOwns: boolean; extras?: unknown; now?: number }): IntakeDecision {
  const text = input.text.trim();
  const open = rfqIntakeIsOpen(input.extras, input.now);
  if (looksLikeDeskNegotiation(text)) {
    return { wake: false, continueNewOrder: false, openIntake: false, closeIntake: open };
  }
  if (NEW_TRADE_PHRASE.test(text)) {
    return { wake: true, continueNewOrder: true, openIntake: true, closeIntake: false };
  }
  if (input.deskOwns && open && buyerTurnBelongsToRfqAgent(text, input.extras, input.now)) {
    return { wake: true, continueNewOrder: true, openIntake: false, closeIntake: false };
  }
  if (input.deskOwns) {
    return { wake: false, continueNewOrder: false, openIntake: false, closeIntake: false };
  }
  const wake = buyerTurnBelongsToRfqAgent(text, input.extras, input.now);
  return {
    wake,
    continueNewOrder: false,
    openIntake: (buyerIsStartingFresh(text) || looksLikeProductGrade(text)) && !open,
    closeIntake: false,
  };
}

export type OpenTrade = {
  id: string;
  code: string;
  status: string;
  product: string;
  specification?: string;
  createdAt?: string;
  updatedAt?: string;
  quantityMt?: number | null;
  destination?: string;
  buyerPrice?: number | null;
};

/** The new order being collected in this chat, kept off every Trade ID already with the desk. */
export type EnquiryIntake = {
  id: string;
  openedAt: string;
  lines: string[];
};

export type EnquiryRoute = {
  kind: "enquiry";
  intakeId: string;
  opening: boolean;
  lines: string[];
  openedAt: string;
  /** Product and quantity of the draft just set aside, when this turn starts another order. */
  savedNote?: string;
  /** They asked to pick up an enquiry that was set aside. */
  resumed?: boolean;
  /** Short desk record to answer "do I have trades?" without leaving this order. */
  tradeBrief?: string;
};

export type ParkedEnquiry = EnquiryIntake & { parkedAt: string };

export type BuyerTradeRoute =
  | EnquiryRoute
  | { kind: "desk"; trade: OpenTrade }
  | { kind: "choose"; trades: OpenTrade[] }
  | { kind: "list"; trades: OpenTrade[] }
  | { kind: "about"; trade: OpenTrade }
  | { kind: "chat"; reply: string }
  | { kind: "talk" };

const TRADE_LIST_PHRASE =
  /\b(active trades?|open trades?|existing trades?|my trades?|my orders?|my rfqs?|my enquiries|my inquiries|my deals?|anything open|have i (?:got|any)|do (?:you know if )?i have(?:\s+\w+){0,6}\s+(?:trades?|orders?|rfqs?|deals?)|list(?:\s+\w+){0,6}\s+(?:trades?|orders?|rfqs?|enquiries|inquiries)|what (?:trades?|orders?|rfqs?|deals?)|which (?:trades?|orders?|rfqs?)|show me my)\b/i;

const TRADE_QUESTION =
  /\?|\b(status|update|where|what(?:'s|s| is)|how (?:much|many)|when|quantity|qty|destination|port|price|indication|happening|progress|tell me about|details)\b/i;

const CLOSED_TRADE = new Set(["closed", "lost", "expired", "won"]);

export function liveTrades(trades: OpenTrade[]) {
  return trades.filter((trade) => trade.code.trim() && !CLOSED_TRADE.has(trade.status.trim()));
}

export function deskTrades(trades: OpenTrade[]) {
  return liveTrades(trades).filter((trade) => deskOwnsBuyerChat(trade.status));
}

function sameTradeCode(code: string, named: string) {
  return normalizeRfqCode(code) === normalizeRfqCode(named);
}

function issuedSince(trades: OpenTrade[], intake: EnquiryIntake) {
  const opened = Date.parse(intake.openedAt);
  if (!Number.isFinite(opened)) return null;
  return (
    deskTrades(trades).find((trade) => {
      const created = Date.parse(trade.createdAt || "");
      return Number.isFinite(created) && created >= opened - 5000;
    }) || null
  );
}

export function asksForTradeList(text: string) {
  return TRADE_LIST_PHRASE.test(text.trim());
}

function isBuyerCounter(text: string) {
  return /\b(can you do|cheaper|discount|too high|too expensive|lower the|counter)\b|\$/i.test(text);
}

export function looksLikeTradeQuestion(text: string) {
  const t = text.trim();
  if (!t || NEW_TRADE_PHRASE.test(t) || isBuyerCounter(t)) return false;
  return TRADE_QUESTION.test(t);
}

function productMentioned(text: string, product: string) {
  const name = normProduct(product);
  if (!name || name.length < 3) return false;
  return normProduct(text).includes(name);
}

function activityStamp(trade: OpenTrade) {
  const updated = Date.parse(trade.updatedAt || "");
  const created = Date.parse(trade.createdAt || "");
  return Math.max(Number.isFinite(updated) ? updated : 0, Number.isFinite(created) ? created : 0);
}

function byRecent(trades: OpenTrade[]) {
  return [...trades].sort((a, b) => activityStamp(b) - activityStamp(a));
}

function rememberLine(lines: string[], text: string) {
  const next = text.trim();
  if (!next) return lines.slice(-12);
  if (lines[lines.length - 1] === next) return lines.slice(-12);
  return [...lines, next].slice(-12);
}

const PARKED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const DRAFT_PRODUCT =
  /\b(urea|dap|mop|map|npk|sop|kcl|tsp|ssp|uan|ammonium|nitrate|phosphate|sulphate|sulfate|potash|compound)\b/i;

function labelDraftProduct(word: string) {
  if (/^(dap|mop|map|npk|sop|kcl|tsp|ssp)$/i.test(word)) return word.toUpperCase();
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** Product and quantity already given on an unfinished enquiry, such as "600 MT of NPK". */
export function enquirySummary(lines: string[]) {
  let product = "";
  let qty = "";
  for (const line of lines) {
    const amount = line.match(/(\d+(?:[.,]\d+)?)\s*mt\b/i);
    if (amount) qty = `${amount[1].replace(/,/g, "")} MT`;
    const sku = line.replace(/\bfertilisers?\b|\bfertilizers?\b/gi, " ").match(DRAFT_PRODUCT);
    if (sku) product = labelDraftProduct(sku[1]);
  }
  if (product && qty) return `${qty} of ${product}`;
  if (product) return product;
  if (qty) return qty;
  return "";
}

function parkDraft(intake: EnquiryIntake, now: number): ParkedEnquiry {
  return { id: intake.id, openedAt: intake.openedAt, lines: intake.lines, parkedAt: new Date(now).toISOString() };
}

export function parseParkedEnquiries(value: unknown, now = Date.now()): ParkedEnquiry[] {
  if (!Array.isArray(value)) return [];
  const drafts: ParkedEnquiry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id || "").trim();
    const openedAt = String(row.openedAt || "").trim();
    const parkedAt = String(row.parkedAt || openedAt).trim();
    const parkedMs = Date.parse(parkedAt);
    if (!id || !openedAt || !Number.isFinite(parkedMs) || now - parkedMs < 0 || now - parkedMs >= PARKED_WINDOW_MS) continue;
    const lines = Array.isArray(row.lines) ? row.lines.map((line) => String(line || "").trim()).filter(Boolean).slice(-12) : [];
    if (!enquirySummary(lines).includes(" of ")) continue;
    drafts.push({ id, openedAt, lines, parkedAt });
  }
  return drafts.slice(-3);
}

function openParked(value: ParkedEnquiry[] | undefined, now: number) {
  return parseParkedEnquiries(value, now);
}

function intakeToResume(text: string, parked: ParkedEnquiry[], intake: EnquiryIntake | null) {
  if (!parked.length || NEW_TRADE_PHRASE.test(text) || WANTS_TO_ORDER.test(text)) return null;
  const named = parked.filter((draft) => {
    const product = enquirySummary(draft.lines).replace(/^\d+(?:[.,]\d+)?\s*MT of\s+/i, "");
    return productMentioned(text, product);
  });
  if (named.length === 1) return named[0];
  const asksBack = /\b(saved|unfinished|paused|held|previous draft|pick it up|continue that|go back)\b/i.test(text);
  if (parked.length === 1 && (asksBack || (!intake && /\b(continue|resume|pick up|carry on)\b/i.test(text)))) return parked[0];
  return null;
}

/**
 * One WhatsApp line belongs to one trade.
 * A new order stays on its own enquiry until that enquiry receives a Trade ID.
 * A line that names neither trade, when several are with the desk, asks which one.
 */
export function routeBuyerWhatsApp(input: {
  text: string;
  trades: OpenTrade[];
  intake: EnquiryIntake | null;
  parked?: ParkedEnquiry[];
  now?: number;
  intakeId?: string;
}): { route: BuyerTradeRoute; nextIntake: EnquiryIntake | null; nextParked?: ParkedEnquiry[] } {
  const now = input.now ?? Date.now();
  const text = input.text.trim();
  const trades = liveTrades(input.trades);
  const owned = deskTrades(trades);
  let intake = input.intake && rfqIntakeIsOpen({ new_intake_at: input.intake.openedAt }, now) ? input.intake : null;
  const parked = openParked(input.parked, now);
  const issued = intake ? issuedSince(trades, intake) : null;
  if (issued) intake = null;
  const namedCode = extractRfqCode(text);
  const named = namedCode ? trades.find((trade) => sameTradeCode(trade.code, namedCode)) || null : null;
  const visible = trades.filter((trade) => trade.product.trim() || trade.status.trim() !== "collecting");
  const newest = byRecent(visible)[0];
  const startingNew = NEW_TRADE_PHRASE.test(text) || WANTS_TO_ORDER.test(text);
  if (!intake && newest && buyerAgentStaysQuiet(newest.status) && !startingNew) {
    return { route: { kind: "desk", trade: newest }, nextIntake: null };
  }

  if (asksForTradeList(text)) {
    const trades = byRecent(visible);
    const brief = tradeListReply(trades);
    if (intake) {
      const lines = rememberLine(intake.lines, text);
      return {
        route: { kind: "enquiry", intakeId: intake.id, opening: false, lines, openedAt: intake.openedAt, tradeBrief: brief },
        nextIntake: { ...intake, lines },
      };
    }
    return { route: { kind: "list", trades }, nextIntake: null };
  }
  if (named && (looksLikeDeskNegotiation(text) || isBuyerCounter(text)) && !looksLikeTradeQuestion(text)) {
    return { route: { kind: "desk", trade: named }, nextIntake: null };
  }
  if (named && (looksLikeTradeQuestion(text) || text.length < 48)) {
    return { route: { kind: "about", trade: named }, nextIntake: intake };
  }
  if (looksLikeTradeQuestion(text) && !intake) {
    const matched = visible.filter((trade) => productMentioned(text, trade.product));
    if (matched.length === 1) return { route: { kind: "about", trade: matched[0] }, nextIntake: null };
    if (matched.length > 1) return { route: { kind: "choose", trades: byRecent(matched) }, nextIntake: null };
    if (visible.length === 1) return { route: { kind: "about", trade: visible[0] }, nextIntake: null };
    if (visible.length > 1) return { route: { kind: "choose", trades: byRecent(visible) }, nextIntake: null };
  }
  if (named && deskOwnsBuyerChat(named.status)) {
    return { route: { kind: "desk", trade: named }, nextIntake: null };
  }
  if (looksLikeDeskNegotiation(text) && !looksLikeTradeQuestion(text)) {
    if (owned.length > 1) return { route: { kind: "choose", trades: byRecent(owned) }, nextIntake: null };
    if (owned.length === 1) return { route: { kind: "desk", trade: owned[0] }, nextIntake: null };
  }
  if (isBuyerSmallTalk(text) && !intake) {
    return { route: { kind: "chat", reply: buyerChatReply(text) }, nextIntake: null };
  }
  const resume = intakeToResume(text, parked, intake);
  if (resume) {
    const lines = rememberLine(resume.lines, text);
    const openedAt = new Date(now).toISOString();
    const beside = intake && intake.id !== resume.id && enquirySummary(intake.lines).includes(" of ") ? parkDraft(intake, now) : null;
    return {
      route: { kind: "enquiry", intakeId: resume.id, opening: false, lines, openedAt, resumed: true },
      nextIntake: { id: resume.id, openedAt, lines },
      nextParked: [...parked.filter((draft) => draft.id !== resume.id), ...(beside ? [beside] : [])].slice(-3),
    };
  }
  if (intake && NEW_TRADE_PHRASE.test(text)) {
    const savedNote = enquirySummary(intake.lines);
    if (savedNote.includes(" of ")) {
      const openedAt = new Date(now).toISOString();
      const intakeId = input.intakeId && input.intakeId !== intake.id ? input.intakeId : `enq-${now.toString(36)}`;
      const next = { id: intakeId, openedAt, lines: text ? [text] : [] };
      return {
        route: { kind: "enquiry", intakeId, opening: true, lines: next.lines, openedAt, savedNote },
        nextIntake: next,
        nextParked: [...parked.filter((draft) => draft.id !== intake.id), parkDraft(intake, now)].slice(-3),
      };
    }
  }
  if (intake && !NEW_TRADE_PHRASE.test(text)) {
    const lines = rememberLine(intake.lines, text);
    const next = { ...intake, lines };
    return {
      route: { kind: "enquiry", intakeId: intake.id, opening: false, lines, openedAt: intake.openedAt },
      nextIntake: next,
    };
  }
  const startingEnquiry =
    NEW_TRADE_PHRASE.test(text) ||
    WANTS_TO_ORDER.test(text) ||
    (!intake && !owned.length && (looksLikeFertiliserSku(text) || looksLikeProductGrade(text)));
  if (startingEnquiry) {
    if (intake) {
      const lines = rememberLine(intake.lines, text);
      const next = { ...intake, lines };
      return {
        route: { kind: "enquiry", intakeId: intake.id, opening: false, lines, openedAt: intake.openedAt },
        nextIntake: next,
      };
    }
    const openedAt = new Date(now).toISOString();
    const intakeId = input.intakeId || `enq-${now.toString(36)}`;
    const next = { id: intakeId, openedAt, lines: text ? [text] : [] };
    return {
      route: { kind: "enquiry", intakeId, opening: true, lines: next.lines, openedAt },
      nextIntake: next,
    };
  }
  if (owned.length > 1 && (looksLikeDeskNegotiation(text) || looksLikeTradeQuestion(text))) {
    return { route: { kind: "choose", trades: byRecent(owned) }, nextIntake: null };
  }
  if (owned.length === 1 && (looksLikeDeskNegotiation(text) || looksLikeTradeQuestion(text) || looksLikeFertiliserSku(text))) {
    return { route: { kind: "desk", trade: owned[0] }, nextIntake: null };
  }
  return { route: { kind: "talk" }, nextIntake: intake };
}

/** A hello, thanks, or other line that is not a request about a trade. */
export function isBuyerSmallTalk(text: string) {
  const t = text.trim();
  if (!t || t.length > 160) return false;
  if (asksForTradeList(t) || NEW_TRADE_PHRASE.test(t) || extractRfqCode(t)) return false;
  if (looksLikeDeskNegotiation(t) || looksLikeTradeQuestion(t) || looksLikeFertiliserSku(t) || looksLikeProductGrade(t)) return false;
  if (isCourtesyMessage(t)) return true;
  return /^(how are you(?: doing(?: today)?)?|how'?s it going|how are things|i'?m (fine|good|well|ok)|im (fine|good)|just checking( in)?|not much|nothing much)[\s!.]*$/i.test(t);
}

export function buyerChatReply(text: string) {
  const t = text.trim();
  if (/\bhow are you\b|\bhow'?s it going\b|\bhow are things\b/i.test(t)) return "I'm well, thanks. What can I help you with?";
  if (/^(thanks|thank you|thx|cheers)\b/i.test(t)) return "You're welcome. How can I help?";
  if (FRESH_GREETING.test(t) || /^(hi+|hello|hey|good\s+(morning|afternoon|evening))\b/i.test(t)) return "Hi. How can I help?";
  return "I'm here. What would you like to do?";
}

function namesSpecificProduct(text: string) {
  const specific = text.replace(/\bfertilisers?\b|\bfertilizers?\b/gi, " ").replace(/\s+/g, " ").trim();
  if (!specific) return false;
  return looksLikeFertiliserSku(specific) || looksLikeProductGrade(specific);
}

/** A line the buyer agent should answer in its own words, not with a fixed menu. */
export function conversationAgentBody(text: string) {
  return [
    text.trim(),
    "",
    "CONVERSATION. Reply like a person on WhatsApp. Do not use a fixed line such as \"What would you like to do?\" and do not repeat a question they have already answered.",
    "If they want to buy, order, or get fertiliser, ask which fertiliser, once.",
    "If they say you are repeating yourself, apologise in one short line and ask only for the next missing detail. If you still have no fertiliser, ask which one.",
    "Do not mention another Trade ID unless they asked about one.",
  ].join("\n");
}

/** The buyer desk agent, told to write a letter instead of a WhatsApp line. */
export function emailEnquiryNote(name: string, detail: string) {
  return [
    detail.trim(),
    "",
    "EMAIL. The reply is a professional trade email, not a chat message.",
    `Open with "Dear ${name || "there"},". Use complete sentences and two or three short paragraphs.`,
    "Collect the same enquiry: product, quantity in MT, packing, incoterm and port, and shipping window.",
    "When those are filled, recap with lines that start Product:, Quantity:, Packing:, Incoterm:, Shipping: and ask them to confirm if the details are correct.",
    "Do not use emoji. Do not mention WhatsApp. Sign off with Kind regards, then Aquifert.",
  ].join("\n");
}

export function shapeBuyerEmail(name: string, reply: string) {
  const body = reply.trim();
  const greeted = /^dear\b/i.test(body) ? body : `Dear ${name || "there"},\n\n${body}`;
  return /kind regards/i.test(greeted) ? greeted : `${greeted}\n\nKind regards,\nAquifert`;
}

const EMAIL_PRODUCT =
  /\b(urea|dap|mop|map|npk|sop|kcl|tsp|ssp|uan|ammonium|nitrate|phosphate|sulphate|sulfate|potash)\b/i;

/** A letter that asks for a product price, rather than a reply on a document already sent. */
export function emailOpensEnquiry(text: string) {
  const t = text.trim();
  if (t.length < 12 || t.length > 4000) return false;
  if (/\b(reject|rejected|decline|declined|do not accept|not accepted)\b/i.test(t)) return false;
  if (/\b(received|receipt)\b/i.test(t) && !EMAIL_PRODUCT.test(t)) return false;
  if (EMAIL_PRODUCT.test(t) && /\b(quote|quotation|price|enquiry|inquiry|rfq|\d[\d,]*\s*(?:mt|tons?|tonnes?))\b/i.test(t)) return true;
  return /\b(want|need|looking)\b[\s\S]{0,48}\b(buy|order|quote|fertiliser|fertilizer)\b/i.test(t);
}

export function enquiryAgentBody(input: {
  text: string;
  opening: boolean;
  lines: string[];
  savedNote?: string;
  resumed?: boolean;
  tradeBrief?: string;
}) {
  const said = input.text.trim();
  const prior = input.lines.map((line) => line.trim()).filter((line) => line && line !== said).slice(-8);
  const soFar = prior.length ? ` Answers already given on this enquiry: ${prior.join(" | ")}.` : "";
  if (input.tradeBrief) {
    return [
      said,
      "",
      "THIS ENQUIRY ONLY. They asked about trades they already have.",
      "Answer in one or two short sentences from BUYER TRADES below. Name at most three. If there are more, give the count and say they can name a Trade ID.",
      "Then ask the next missing detail on this order. Do not start over. Never invent a trade. Never mention a supplier price.",
      "",
      "BUYER TRADES:",
      input.tradeBrief,
    ].join("\n");
  }
  if (input.resumed) {
    return `${said}\n\nTHIS ENQUIRY ONLY. They are picking this saved enquiry back up. Continue it from the answers already given. Ask only the next missing detail. Do not start a new order.${soFar}`;
  }
  if (input.opening && input.savedNote) {
    return [
      said,
      "",
      "NEW TRADE. This is a separate enquiry. Ignore every earlier Trade ID.",
      `SAVED DRAFT: ${input.savedNote}. It stays on their account and they can pick it up later by asking to continue it.`,
      "Tell them that in one short sentence, in your own words. Do not say database. Do not ask anything else about that draft.",
      "Then ask which fertiliser this new order is for.",
    ].join("\n");
  }
  if (input.opening) {
    const named = namesSpecificProduct(said);
    return [
      said,
      "",
      named
        ? "NEW TRADE. This is a separate enquiry. Ignore every earlier Trade ID, product, price, and indication. They already named the fertiliser in this message. Ask the quantity in MT next."
        : "NEW TRADE. This is a separate enquiry. Ignore every earlier Trade ID, product, price, and indication. Ask which fertiliser this new order is for.",
    ].join("\n");
  }
  return `${said}\n\nTHIS ENQUIRY ONLY. Continue this new order. Do not mention any other Trade ID unless they asked whether they have trades. If they did, answer from BUYER TRADES or the Look up buyer trades tool, in one or two sentences, then return to the missing detail. Do not start over.${soFar}`;
}

export function chooseTradeReply(trades: OpenTrade[]) {
  const latest = byRecent(trades)[0];
  if (!latest) return "Name the Trade ID this message is about, or ask me to list your trades.";
  const id = displayRfqCode(latest.code);
  const named = latest.product.trim() ? `${id} (${latest.product.trim()})` : id;
  if (trades.length < 2) return `${named} is the open trade. Reply here if you need anything on it.`;
  return `You have ${trades.length} trades with the desk. The latest is ${named}. Name a Trade ID, or ask me to list them.`;
}

function formatMt(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value) || value <= 0) return "";
  const rounded = Math.round(value * 1000) / 1000;
  return `${rounded.toLocaleString("en-GB")} MT`;
}

function buyerMayHearPrice(status: string) {
  return ["indication_sent", "negotiating", "firm_interest", "firm_offer_sent", "pi_sent"].includes(status.trim());
}

export function tradeStatusSentence(status: string) {
  const s = status.trim();
  if (s === "pi_sent") return "The proforma invoice is with you.";
  if (s === "firm_offer_sent" || s === "firm_interest") return "The firm offer is in your email.";
  if (s === "indication_sent" || s === "negotiating") return "The indication is with you.";
  if (s === "collecting") return "We are still collecting the details.";
  return "It is with the desk. We'll come back with an indication.";
}

export function tradeAboutReply(trade: OpenTrade) {
  const id = displayRfqCode(trade.code);
  const specification = shownSpecification(trade.product, trade.specification || "") || (trade.product.trim() ? "to confirm" : "");
  const detail = [trade.product.trim(), specification ? `specification ${specification}` : "", formatMt(trade.quantityMt), trade.destination?.trim() ? `to ${trade.destination.trim()}` : ""]
    .filter(Boolean)
    .join(", ")
    .replace(/, to /g, " to ");
  const head = detail ? `${id} is ${detail}.` : `${id}.`;
  const price =
    trade.buyerPrice != null && trade.buyerPrice > 0 && buyerMayHearPrice(trade.status)
      ? ` Indication: USD ${trade.buyerPrice.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT.`
      : "";
  return `${head} ${tradeStatusSentence(trade.status)}${price}`;
}

export function tradeListReply(trades: OpenTrade[]) {
  if (!trades.length) return "You have no active trades. Which fertiliser would you like to order?";
  const recent = byRecent(trades).slice(0, 3);
  const lines = recent.map((trade) => {
    const id = displayRfqCode(trade.code);
    const specification = shownSpecification(trade.product, trade.specification || "") || (trade.product.trim() ? "to confirm" : "");
    const detail = [trade.product.trim(), specification ? `specification ${specification}` : "", formatMt(trade.quantityMt), trade.destination?.trim()].filter(Boolean).join(", ");
    return detail ? `${id} — ${detail}. ${tradeStatusSentence(trade.status)}` : `${id}. ${tradeStatusSentence(trade.status)}`;
  });
  const noun = trades.length === 1 ? "trade" : "trades";
  const rest = trades.length - recent.length;
  const tail =
    rest > 0
      ? `${rest} more ${rest === 1 ? "is" : "are"} open. Name a Trade ID to ask about one.`
      : "Name a Trade ID to ask about one of them.";
  const reply = [`You have ${trades.length} active ${noun}.`, ...lines, tail].join("\n");
  return reply.length > 1400 ? `${reply.slice(0, 1399)}…` : reply;
}

export function parseEnquiryIntake(value: unknown, now = Date.now()): EnquiryIntake | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = String(row.id || "").trim();
  const openedAt = String(row.openedAt || "").trim();
  if (!id || !rfqIntakeIsOpen({ new_intake_at: openedAt }, now)) return null;
  const lines = Array.isArray(row.lines) ? row.lines.map((line) => String(line || "").trim()).filter(Boolean).slice(-12) : [];
  return { id, openedAt, lines };
}

/** The desk owns WhatsApp from the moment a Trade ID exists until the firm-offer agent is handed the thread. */
export function deskOwnsBuyerChat(status: string) {
  const s = status.trim();
  return WAITING_STATUSES.has(s) || s === "indication_sent" || s === "negotiating" || s === "firm_interest";
}

/** After a Trade ID, WhatsApp stays silent until the firm-offer agent is handed the thread. */
export function buyerAgentStaysQuiet(status: string) {
  const s = status.trim();
  return WAITING_STATUSES.has(s) || s === "indication_sent" || s === "negotiating";
}

export function buyerPhaseFromStatus(status: string): BuyerDeskPhase {
  const s = status.trim();
  if (s === "pi_sent" || s === "won") return "pi_sent";
  if (s === "firm_offer_sent") return "offer_review";
  if (s === "firm_interest") return "post_yes";
  if (s === "indication_sent" || s === "negotiating") return "offer_review";
  if (WAITING_STATUSES.has(s)) return "waiting_indication";
  return "rfq";
}

/** A short reply when the desk already owns the trade, so a greeting is not left unanswered. */
export function deskHoldingReply(input: { code?: string; product?: string; status?: string; firmOfferSent?: boolean; piSent?: boolean }) {
  const id = displayRfqCode(String(input.code || "").trim()) || "this trade";
  const product = String(input.product || "").trim();
  const named = product ? `${id} (${product})` : id;
  const status = String(input.status || "").trim();
  if (input.piSent || status === "pi_sent") {
    return `Hi — we're here. The proforma invoice for ${named} is with you. Reply here if you need anything on it.`;
  }
  if (status === "firm_interest") {
    return `Please confirm you want to proceed at the agreed price on ${named}. Reply YES and the desk will send the firm offer.`;
  }
  if (input.firmOfferSent || status === "firm_offer_sent") {
    return `Hi — we're here. The firm offer for ${named} is in your email. Reply here if you want anything changed.`;
  }
  if (status === "indication_sent" || status === "negotiating") {
    return `Hi — we're here. ${named} is with the desk. Reply here if you want anything changed.`;
  }
  return `Hi — we're here. ${named} is with the desk. We'll come back to you shortly.`;
}

export function waitingIndicationReply(code: string, product = "") {
  const id = displayRfqCode(code.trim()) || "this request";
  const prod = product.trim();
  return prod
    ? `Noted — ${id} (${prod}) is with the desk. We'll come back shortly with an indication.`
    : `Noted — ${id} is with the desk. We'll come back shortly with an indication.`;
}

const COMMERCIAL_ROUTE = new Set([
  "commercial_collect",
  "firm_offer_ready",
  "pi_ready",
  "await_review",
  "await_payment",
]);

const FIRM_OFFER_TALK =
  /\b(firm offer|proforma invoice|how would you like to pay|origin preferences|inspection requirements|prepare the firm offer|keeping delivery to|cad payment confirmed)\b/i;

export type RfqExtract = Record<string, unknown> | null;

export function hasNewTradeIntent(text: string, recentInbound: string[] = []) {
  if (NEW_TRADE_PHRASE.test(text.trim())) return true;
  return recentInbound.some((line) => NEW_TRADE_PHRASE.test(line.trim()));
}

function normProduct(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function productsDiffer(a: string, b: string) {
  const left = normProduct(a);
  const right = normProduct(b);
  if (!left || !right) return false;
  return left !== right && !left.includes(right) && !right.includes(left);
}

const FERTILISER_SKU =
  /\b(urea|dap|mop|map|npk|sop|kcl|tsp|ssp|uan|ammonium|nitrate|phosphate|sulphate|sulfate|potash|compound|fertilisers?|fertilizers?)\b|[a-z0-9]*fert\b/i;

const COMMERCIAL_ANSWER =
  /\b(cad|tt\b|lc\b|sblc|origin|any origin|no preference|inspection|sgs|intertek|packing|bulk|jumbo|bags?)\b/i;

export function looksLikeFertiliserSku(text: string) {
  const t = text.trim();
  if (!t || t.length > 80 || isCourtesyMessage(t) || isRfqRecapConfirm(t) || NEW_TRADE_PHRASE.test(t)) return false;
  return FERTILISER_SKU.test(t);
}

export function isCommercialFollowUp(text: string, lastAgent = "") {
  const t = text.trim();
  if (!t) return false;
  if (/origin preference|how would you like to pay|prepare the firm offer|inspection/i.test(lastAgent)) return true;
  return COMMERCIAL_ANSWER.test(t) && !looksLikeFertiliserSku(t);
}

function standaloneProductName(text: string) {
  const t = text.trim();
  if (!t || t.length > 80 || NEW_TRADE_PHRASE.test(t)) return "";
  if (isCourtesyMessage(t) || isRfqRecapConfirm(t) || isCommercialFollowUp(t)) return "";
  if (/^(yes|no|ok|okay|cad|lc|sblc|sgs|bulk|cif|cfr|fob|thanks|thank you)\b/i.test(t)) return "";
  if (/@|https?:/i.test(t)) return "";
  if (!looksLikeFertiliserSku(t)) return "";
  if (t.split(/\s+/).filter(Boolean).length > 12) return "";
  return t;
}

export function bindInboundToTrade(input: {
  text: string;
  recentInbound?: string[];
  latestStatus?: string;
  latestProduct?: string;
  lastAgent?: string;
  geminiKind?: TradeBindKind | null;
}) {
  const status = (input.latestStatus || "").trim();
  const phase = buyerPhaseFromStatus(status);
  const named = standaloneProductName(input.text);
  if (!status || status === "collecting") {
    if (status === "collecting" && Boolean(input.latestProduct?.trim()) && NEW_TRADE_PHRASE.test(input.text.trim())) {
      return { kind: "new_trade" as const, startNew: true, phase: "rfq" as const };
    }
    return { kind: "same_trade" as const, startNew: false, phase: "rfq" as const };
  }
  if (isCommercialFollowUp(input.text, input.lastAgent || "") && !NEW_TRADE_PHRASE.test(input.text.trim())) {
    return { kind: "same_trade" as const, startNew: false, phase };
  }
  if (isCourtesyMessage(input.text) || (input.geminiKind === "courtesy" && !named)) {
    return { kind: "courtesy" as const, startNew: false, phase };
  }
  if (hasNewTradeIntent(input.text, input.recentInbound)) {
    return { kind: "new_trade" as const, startNew: true, phase: "rfq" as const };
  }
  if (named && productsDiffer(named, input.latestProduct || "")) {
    return { kind: "new_trade" as const, startNew: true, phase: "rfq" as const };
  }
  if (input.geminiKind === "new_trade" && (looksLikeFertiliserSku(input.text) || NEW_TRADE_PHRASE.test(input.text.trim()))) {
    return { kind: "new_trade" as const, startNew: true, phase: "rfq" as const };
  }
  return { kind: "same_trade" as const, startNew: false, phase };
}

export const TRADE_BIND_PROMPT = `You classify one WhatsApp line against the buyer's LIVE trade.
Return JSON only: {"kind":"courtesy"|"same_trade"|"new_trade"|"unclear"}
- courtesy: thanks, okay, hi, noted, acknowledgements. Never new_trade. Never a product.
- same_trade: follow-up on the live product, destination, price, status, Trade ID, payment, origin preference, packing, or inspection.
- new_trade: they clearly want a different enquiry (new order/request, or a fertiliser that is not the live product).
- unclear: if unsure. Prefer same_trade over new_trade when a live Trade ID exists.
Never treat thanks, okay, CAD, or "any origin is good" as a product name or a new trade.`;

export type RecapReplyKind = "confirm" | "change" | "other";

export const RECAP_REPLY_PROMPT = `You classify a reply that came immediately after a recap (buyer RFQ or mill quote).
Return JSON only: {"kind":"confirm"|"change"|"other"}
- confirm: they accept the recap as written. Any natural yes: yes, yes correct, good to go, that's right, proceed, looks good, sounds good, 确认, 好的, 没问题.
- change: they want a field changed, or they say no / not quite / make packing bulk / 6000 MT.
- other: greeting, new enquiry, thanks-only with no accept, or not a decision on this recap.
Never treat a new product name as confirm. Never invent a Trade ID.`;

export function parseRecapReplyKind(value: unknown): RecapReplyKind | null {
  const kind = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (kind === "confirm" || kind === "yes" || kind === "agree") return "confirm";
  if (kind === "change" || kind === "no" || kind === "reject") return "change";
  if (kind === "other" || kind === "chat") return "other";
  return null;
}

/** Open a new collecting RFQ instead of writing onto a live or confirmed request. */
export function shouldStartNewRfq(input: {
  text: string;
  recentInbound?: string[];
  latestStatus?: string;
  requestedPhase?: string;
  latestProduct?: string;
  geminiKind?: TradeBindKind | null;
}) {
  return bindInboundToTrade(input).startNew;
}

/** One admin mail when a product is first named on this request — not on every follow-up. */
export function shouldNotifyTradeOpened(
  previousProduct: string,
  nextProduct: string,
  alreadyNotified = false,
) {
  const next = nextProduct.trim();
  if (!next) return false;
  if (productsDiffer(previousProduct, next)) return true;
  if (alreadyNotified) return false;
  return !previousProduct.trim();
}

export function threadSinceNewTrade<T extends { direction?: string; body?: string }>(
  messages: T[],
  currentText: string,
): T[] {
  if (NEW_TRADE_PHRASE.test(currentText.trim())) return [];
  let start = -1;
  for (let i = 0; i < messages.length; i += 1) {
    const row = messages[i];
    if (row.direction === "in" && NEW_TRADE_PHRASE.test(String(row.body || ""))) start = i;
  }
  if (start < 0) return messages;
  return messages.slice(start);
}

const TRADE_SCOPED_FIELDS = [
  "destination",
  "discharge_port",
  "incoterm_pref",
  "packing",
  "origin_pref",
  "payment_pref",
  "inspection",
  "timing_notes",
  "laycan_from",
  "laycan_to",
] as const;

/** Drop ports, terms, and payment copied from another trade unless the buyer said them here. */
const SPEC_TAIL =
  /\s+((?:high\s+)?spec(?:ification)?s?\b.*|(?:prilled|granular|powder|crystalline)\b.*|\d+(?:\.\d+)?\s*%.*|\d{1,2}\s*[-–]\s*\d{1,2}\s*[-–]\s*\d{1,2}.*)$/i;

/** Keep the commodity or brand in product, and move grade or assay into specification. */
export function splitProductSpecification(product: string, specification = "") {
  const name = product.trim();
  const spec = specification.trim();
  if (!name) return { product: "", specification: spec };
  const match = name.match(SPEC_TAIL);
  if (!match || match.index == null || match.index < 2) return { product: name, specification: spec };
  const base = name.slice(0, match.index).trim();
  const extra = match[1].trim();
  if (!base || !extra) return { product: name, specification: spec };
  if (!spec) return { product: base, specification: extra };
  if (spec.toLowerCase().includes(extra.toLowerCase()) || extra.toLowerCase().includes(spec.toLowerCase())) {
    return { product: base, specification: spec };
  }
  return { product: base, specification: `${spec}; ${extra}` };
}

function escapeSpecName(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Specification line shown on the desk, the mail, and the buyer recap, for example NPK 8-12-20. */
export function shownSpecification(product: string, specification = "") {
  const split = splitProductSpecification(product, specification);
  let name = split.product.trim();
  let grade = split.specification.trim();
  if (!grade && specification.trim()) grade = specification.trim();
  if (!name && grade) {
    const dashed = grade.match(/^(.+?)\s+[-–]\s+(\S.*)$/);
    if (dashed && !/^\d/.test(dashed[1])) {
      name = dashed[1].trim();
      grade = dashed[2].trim();
    }
  }
  if (name && grade) {
    grade = grade.replace(new RegExp(`^${escapeSpecName(name)}\\s*[-–:]?\\s*`, "i"), "").trim() || grade;
  }
  if (!grade || /^(none|no|n\/a)$/i.test(grade)) return grade;
  if (!name) return grade;
  if (grade.toLowerCase() === name.toLowerCase()) return name;
  return `${name} ${grade}`;
}

export function isolateExtractToTrade(extract: RfqExtract, buyerLines: string[], currentText: string) {
  if (!extract) return extract;
  const blob = [...buyerLines, currentText].join("\n").toLowerCase();
  const next: Record<string, unknown> = { ...extract };
  for (const key of TRADE_SCOPED_FIELDS) {
    const val = String(next[key] ?? "").trim();
    if (!val) continue;
    const parts = val
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((part) => part.length >= 3);
    if (!parts.length) continue;
    if (!parts.some((part) => blob.includes(part))) delete next[key];
  }
  const split = splitProductSpecification(String(next.product ?? ""), String(next.form_grade ?? next.specs_notes ?? next.specification ?? ""));
  if (split.product) next.product = split.product;
  if (split.specification) {
    next.form_grade = split.specification;
    if (!String(next.specs_notes ?? "").trim()) next.specs_notes = split.specification;
  }
  return next;
}

function valueOf(extract: RfqExtract, key: string) {
  return String(extract?.[key] ?? "").trim();
}

const RFQ_ASKS: Array<{ key: string; ask: string }> = [
  { key: "product", ask: "What fertiliser are you looking to cover?" },
  { key: "quantity_mt", ask: "What quantity in MT are you looking for?" },
  { key: "packing", ask: "How should it be packed — bulk, jumbo bags, or 25/50 kg bags?" },
  { key: "incoterm_pref", ask: "Do you wish to buy FOB, or CFR / CIF?" },
  { key: "discharge_port", ask: "Which discharge port or country?" },
  { key: "timing_notes", ask: "What shipping window are you looking at?" },
];

function portFilled(extract: RfqExtract) {
  return Boolean(valueOf(extract, "discharge_port") || valueOf(extract, "destination"));
}

function skipPort(extract: RfqExtract) {
  return /\bFOB\b/i.test(valueOf(extract, "incoterm_pref"));
}

export function nextMissingRfqField(extract: RfqExtract) {
  for (const row of RFQ_ASKS) {
    if (row.key === "discharge_port") {
      if (skipPort(extract) || portFilled(extract)) continue;
    } else if (valueOf(extract, row.key)) continue;
    else return row;
  }
  return null;
}

export function rfqCollectComplete(extract: RfqExtract) {
  return !nextMissingRfqField(extract);
}

export function isRfqRecapConfirm(text: string, geminiKind: RecapReplyKind | null = null) {
  const t = text.trim();
  if (!t || NEW_TRADE_PHRASE.test(t)) return false;
  if (geminiKind === "confirm") return true;
  if (geminiKind === "change") return false;
  if (t.length > 120) return false;
  if (/^(yes|yep|yeah|ok|okay|sure|correct|confirmed|go ahead|proceed)(\s+(please|pls))?[\s!.]*$/i.test(t)) return true;
  if (/^(yes|yep|yeah|ok|okay|sure)[\s,!.-]+(that'?s\s+|it'?s\s+|this\s+is\s+)?(correct|right|confirmed|fine|good|ok|okay)\b[\s!.]*$/i.test(t)) return true;
  if (/^(this\s+is\s+)?(correct|confirmed)[\s!.]*$/i.test(t)) return true;
  if (/^(all\s+)?(correct|confirmed|looks\s+good|sounds\s+good|good to go)[\s!.]*$/i.test(t)) return true;
  return false;
}

const EMAIL_QUOTE_CUT =
  /(?:^|\n)\s*(?:>+\s*)?On\s+[\s\S]{0,140}?wrote:|(?:^|\n)\s*-{2,}\s*Original Message|(?:^|\n)\s*From:\s+\S+@\S+/i;

/** The buyer's own words, without the quoted email chain. */
export function buyerEmailTurnText(raw: string) {
  const text = raw.replace(/\r\n/g, "\n").trim();
  if (!text) return "";
  const cut = text.search(EMAIL_QUOTE_CUT);
  const head = (cut >= 0 ? text.slice(0, cut) : text)
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n")
    .replace(/\u00a0/g, " ")
    .trim();
  return head || text;
}

/** A recap stays open until a later desk line issues the Trade ID. */
export function openRecapText(messages: Array<{ direction?: string; from?: string; body?: string; text?: string }>) {
  let recap = "";
  for (const row of messages) {
    if (row.direction !== "out" && row.from !== "desk") continue;
    const body = String(row.body || row.text || "");
    if (isRfqRecapMessage(body)) recap = body;
    else if (recap && /your trade id is/i.test(body)) recap = "";
  }
  return recap;
}

/** Confirm against the recap still waiting, even if a later line asked the wrong question. */
export function recapForBuyerReply(
  messages: Array<{ direction?: string; from?: string; body?: string; text?: string }>,
  text: string,
) {
  const last = lastAgentText(messages);
  if (isRfqRecapMessage(last)) return last;
  const open = openRecapText(messages);
  if (open && isRfqRecapConfirm(text)) return open;
  return last;
}

export function isRfqRecapMessage(text: string) {
  const t = text.trim();
  if (!t || /prepare the firm offer/i.test(t)) return false;
  if (!/product\s*:/i.test(t)) return false;
  if (/to recap your enquiry/i.test(t)) return true;
  if (/please confirm if .{0,200}correct/i.test(t)) return true;
  if (/please confirm if .{0,160}details/i.test(t)) return true;
  return false;
}

export function lastAgentText(messages: Array<{ direction?: string; from?: string; body?: string; text?: string }>) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const row = messages[i];
    if (row.direction === "out" || row.from === "desk") return String(row.body || row.text || "");
  }
  return "";
}

export function isRfqRecapConfirmTurn(
  messages: Array<{ direction?: string; from?: string; body?: string; text?: string }>,
  text: string,
  geminiKind: RecapReplyKind | null = null,
) {
  return isRfqRecapMessage(recapForBuyerReply(messages, text)) && isRfqRecapConfirm(text, geminiKind);
}

export function parseRfqRecap(text: string) {
  const grab = (label: string) => {
    const match = text.match(new RegExp(`${label}\\s*:\\s*([^\\n•]+)`, "i"));
    return match ? match[1].replace(/\s+/g, " ").trim() : "";
  };
  const quantity = grab("quantity");
  const terms = grab("incoterms?\\s*/\\s*port") || grab("incoterms?");
  const term = terms.match(/\b(CIF|CFR|FOB|CPT|CIP|DAP|DDP|FCA|EXW)\b/i)?.[1] || "";
  const port = terms
    .replace(/\b(CIF|CFR|FOB|CPT|CIP|DAP|DDP|FCA|EXW)\b/gi, "")
    .replace(/^[\s,/-]+|[\s,/-]+$/g, "")
    .trim();
  const specification = grab("specifications?") || grab("form(?:\\s+and)?\\s+grade");
  const country = grab("destination country");
  return {
    product: grab("product"),
    quantity_mt: quantity.replace(/[^\d.]/g, ""),
    packing: grab("packing"),
    incoterm_pref: term.toUpperCase(),
    discharge_port: port,
    destination: country,
    form_grade: /no specific specs/i.test(specification) ? "" : specification,
    specs_notes: /no specific specs/i.test(specification) ? "" : specification,
    timing_notes: grab("shipping(?:\\s+window)?"),
  };
}

export function looksLikeCommercialJump(reply: string, route: string) {
  if (COMMERCIAL_ROUTE.has(route)) return true;
  return FIRM_OFFER_TALK.test(reply);
}

function notedAsk(extract: RfqExtract, ask: string) {
  const product = valueOf(extract, "product");
  const qty = valueOf(extract, "quantity_mt");
  const bits = [product, qty ? `${qty} MT` : ""].filter(Boolean);
  return bits.length ? `Noted — ${bits.join(", ")}. ${ask}` : ask;
}

export function rfqRecapText(extract: RfqExtract) {
  const port = valueOf(extract, "discharge_port") || valueOf(extract, "destination") || "to confirm";
  const term = valueOf(extract, "incoterm_pref") || "to confirm";
  const qty = valueOf(extract, "quantity_mt");
  return [
    "Please confirm if the following details are correct:",
    `• Product: ${valueOf(extract, "product") || "to confirm"}`,
    `• Specification: ${shownSpecification(valueOf(extract, "product"), valueOf(extract, "form_grade") || valueOf(extract, "specs_notes")) || "to confirm"}`,
    `• Quantity: ${qty ? `${qty} MT` : "to confirm"}`,
    `• Packing: ${valueOf(extract, "packing") || "to confirm"}`,
    `• Incoterms / Port: ${term} ${port}`.trim(),
    `• Destination country: ${valueOf(extract, "destination") || "to confirm"}`,
    `• Shipping: ${valueOf(extract, "timing_notes") || valueOf(extract, "laycan_from") || "to confirm"}`,
  ].join("\n");
}

/** Keep a new enquiry on RFQ intake: collect, recap, confirm — never a firm offer. */
export function coerceRfqPhaseTurn(input: {
  route: string;
  reply: string;
  extract: RfqExtract;
  text: string;
  recapKind?: RecapReplyKind | null;
}) {
  let route = input.route;
  let reply = input.reply;
  const extract = input.extract;
  const confirmed = isRfqRecapConfirm(input.text, input.recapKind ?? null);
  if (confirmed && rfqCollectComplete(extract)) {
    return { route: "rfq_ready", reply, extract };
  }
  const jumped = looksLikeCommercialJump(reply, route);
  if (jumped) route = "rfq_collect";
  if (route === "rfq_ready" && (!rfqCollectComplete(extract) || !confirmed)) {
    route = "rfq_collect";
  }
  if (jumped) {
    const missing = nextMissingRfqField(extract);
    reply = missing ? notedAsk(extract, missing.ask) : rfqRecapText(extract);
  } else if (route === "rfq_ready" && !rfqCollectComplete(extract)) {
    const missing = nextMissingRfqField(extract);
    reply = missing ? notedAsk(extract, missing.ask) : rfqRecapText(extract);
  } else if (route !== "rfq_ready" && rfqCollectComplete(extract) && !confirmed) {
    if (input.recapKind === "other") {
      route = "chat";
    } else {
      route = "rfq_collect";
      if (!/please confirm if the following details are correct/i.test(reply)) {
        reply = rfqRecapText(extract);
      }
    }
  }
  return { route, reply, extract };
}
