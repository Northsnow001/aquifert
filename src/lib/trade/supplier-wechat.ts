import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

/** WeChat supplier onboarding, catalogue chat, and RFQ matching. Nothing here sends a message or writes a store. */

export type SupplierStatus = "pending_approval" | "active" | "suspended" | "opted_out";
export type CapabilityStatus = "active" | "removed" | "suspended";
export type CapacityField = "quantity" | "unit" | "period" | "min" | "ports";

export type CatalogueProduct = { id: string; name: string; category: string; synonyms: string[] };

export type Capability = {
  supplierId: string;
  productId: string;
  productName: string;
  category: string;
  status: CapabilityStatus;
  capacity: number | null;
  unit: string;
  period: string;
  minOrder: number | null;
  regions: string[];
  source: "onboarding" | "catalogue_chat" | "approver";
  validFrom: string | null;
  validTo: string | null;
};

export type DraftProduct = {
  productId: string;
  name: string;
  category: string;
  capacity: number | null;
  unit: string;
  period: string;
  minOrder: number | null;
  regions: string[];
  done: boolean;
};

export type PendingChange = {
  intent: "add_product" | "remove_product" | "update_capacity" | "pause_notifications" | "resume_notifications";
  productId: string;
  name: string;
  capacity: number | null;
};

export type Conversation = {
  openId: string;
  workflow: "onboarding" | "catalogue";
  step: "company_name" | "contact" | "email" | "products" | "pick" | "capacity" | "confirm";
  capacityField: CapacityField;
  invited: boolean;
  companyName: string;
  contactName: string;
  contactRole: string;
  email: string;
  products: DraftProduct[];
  productIndex: number;
  options: CatalogueProduct[];
  remainder: string[];
  pending: PendingChange | null;
  unclear: number;
  messageIds: string[];
  startedAt: string;
  lastMessageAt: string;
  expiresAt: string;
};

export type Audit = { action: string; entity: string; before: string; after: string; source: string };

export type Turn = {
  handled: boolean;
  reply: string;
  state: Conversation | null;
  duplicate: boolean;
  write:
    | null
    | { kind: "onboarding"; companyName: string; contactName: string; contactRole: string; email: string; products: DraftProduct[] }
    | { kind: "invited"; contactName: string; contactRole: string; email: string; products: DraftProduct[] }
    | { kind: "email"; email: string }
    | { kind: "catalogue"; change: PendingChange; product: DraftProduct | null }
    | { kind: "pause"; paused: boolean };
  audits: Audit[];
  gap: string;
};

const DAY = 86_400_000;

export function matchStatusFromRow(tradeStatus: string, matchStatus: string): SupplierStatus {
  if (matchStatus === "pending_approval" || matchStatus === "active" || matchStatus === "suspended" || matchStatus === "opted_out") return matchStatus;
  return tradeStatus === "active" ? "active" : "suspended";
}

const empty = (openId: string, now: string, workflow: Conversation["workflow"]): Conversation => ({
  openId,
  workflow,
  step: workflow === "onboarding" ? "company_name" : "products",
  capacityField: "quantity",
  invited: false,
  companyName: "",
  contactName: "",
  contactRole: "",
  email: "",
  products: [],
  productIndex: 0,
  options: [],
  remainder: [],
  pending: null,
  unclear: 0,
  messageIds: [],
  startedAt: now,
  lastMessageAt: now,
  expiresAt: new Date(Date.parse(now) + 7 * DAY).toISOString(),
});

function idle(state: Conversation): Conversation {
  const next = empty(state.openId, state.lastMessageAt, "catalogue");
  next.messageIds = state.messageIds.slice(-200);
  next.startedAt = state.startedAt;
  next.expiresAt = state.expiresAt;
  return next;
}

function norm(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+\s-]/g, " ").replace(/\s+/g, " ").trim();
}

export function resolveProduct(catalogue: CatalogueProduct[], written: string) {
  const name = norm(written);
  if (!name) return { kind: "unknown" as const };
  const hits = catalogue.filter((item) => norm(item.name) === name || item.synonyms.some((synonym) => norm(synonym) === name));
  if (hits.length === 1) return { kind: "one" as const, product: hits[0] };
  if (hits.length > 1) return { kind: "ambiguous" as const, options: hits };
  const contained = catalogue.filter((item) => {
    const names = [item.name, ...item.synonyms].map(norm).filter((part) => part.length >= 3);
    return names.some((part) => name === part || name.includes(part) || part.includes(name));
  });
  if (contained.length === 1) return { kind: "one" as const, product: contained[0] };
  if (contained.length > 1) return { kind: "ambiguous" as const, options: contained };
  return { kind: "unknown" as const };
}

function names(text: string) {
  return text
    .split(/\s*(?:,|\/|;|\band\b)\s*/i)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2);
}

function supplyText(text: string) {
  const trimmed = text.trim();
  const stripped = trimmed.replace(/^(please[, ]+)?((?:i|we)\s+(?:can\s+|also\s+)?supply(?:ing)?)\s+/i, "").trim();
  return stripped || trimmed;
}

function shownName(value: string) {
  const trimmed = value.trim();
  return /^[a-z0-9]{2,5}$/i.test(trimmed) ? trimmed.toUpperCase() : trimmed;
}

function damerau(left: string, right: string) {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const dist = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dist[i][0] = i;
  for (let j = 0; j < cols; j += 1) dist[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[left.length][right.length];
}

function closestProducts(catalogue: CatalogueProduct[], written: string) {
  const name = norm(written);
  if (name.length < 2) return [];
  const limit = name.length <= 4 ? 1 : 2;
  const hits = catalogue
    .map((item) => {
      const labels = [item.name, ...item.synonyms].map(norm).filter(Boolean);
      const dist = Math.min(...labels.map((label) => damerau(name, label)));
      return { item, dist };
    })
    .filter((row) => row.dist > 0 && row.dist <= limit)
    .sort((a, b) => a.dist - b.dist || a.item.name.localeCompare(b.item.name));
  if (!hits.length) return [];
  const best = hits.filter((row) => row.dist === hits[0].dist);
  const swapped = best.filter((row) => [row.item.name, ...row.item.synonyms].map(norm).some((label) => [...label].sort().join("") === [...name].sort().join("")));
  return (swapped.length ? swapped : best).map((row) => row.item);
}

function unknownProductReply(written: string, suggestions: CatalogueProduct[]) {
  const shown = shownName(written);
  if (suggestions.length === 1) return `${shown} is not currently in the Aquifert catalogue. Do you mean ${suggestions[0].name}?`;
  if (suggestions.length > 1) return `${shown} is not currently in the Aquifert catalogue. Which product do you mean?\n${numbered(suggestions)}`;
  return `${shown} is not currently in the Aquifert catalogue. Which products can you supply?`;
}

function isSkip(text: string) {
  return /^(skip|none|n\/a|unknown)$/i.test(text.trim());
}

function isConfirm(text: string) {
  return /^(confirm|confirmed|yes|yep|ok|okay)$/i.test(text.trim());
}

function isCancel(text: string) {
  return /^(cancel|no|nope)$/i.test(text.trim());
}

export function onboardingKeyword(text: string) {
  return /^(onboard|onboarding|join|register|supplier registration)\b/i.test(text.trim());
}

function capacityOf(text: string) {
  if (isSkip(text) || /\b(clear|unconfirmed)\b/i.test(text)) return null;
  const match = text.match(/(\d[\d,]*(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function unitOf(text: string) {
  const match = text.match(/\b(mt|tons?|tonnes?|kg)\b/i);
  if (!match) return "";
  return match[1].toLowerCase() === "kg" ? "KG" : "MT";
}

function periodOf(text: string) {
  const match = text.match(/\b(day|week|month|year)s?\b/i);
  return match ? match[1].toLowerCase().replace(/s$/, "") : "";
}

function quoteLike(text: string) {
  return /rfq#?\s*\d+/i.test(text) || /(\d+(?:\.\d+)?)\s*(usd|\$|美元|\/mt|\/t)/i.test(text) || /\bno offer\b/i.test(text);
}

function touch(state: Conversation, now: string, messageId: string): Conversation {
  const ids = messageId && !state.messageIds.includes(messageId) ? [...state.messageIds, messageId] : state.messageIds;
  return {
    ...state,
    lastMessageAt: now,
    expiresAt: new Date(Date.parse(now) + 7 * DAY).toISOString(),
    messageIds: ids.slice(-200),
  };
}

function productLine(product: DraftProduct) {
  return product.capacity == null ? `${product.name} — capacity unconfirmed` : `${product.name} — ${product.capacity} ${product.unit || "MT"} / ${product.period || "month"}`;
}

function summary(state: Conversation) {
  return [
    "Please confirm:",
    `Company: ${state.companyName}`,
    `Contact: ${[state.contactName, state.contactRole].filter(Boolean).join(", ")}`,
    `Email: ${state.email}`,
    ...state.products.map(productLine),
    "Reply confirm, edit, or cancel.",
  ].join("\n");
}

function draftFrom(product: CatalogueProduct, capacity: number | null): DraftProduct {
  return {
    productId: product.id,
    name: product.name,
    category: product.category,
    capacity,
    unit: "",
    period: "",
    minOrder: null,
    regions: [],
    done: false,
  };
}

function reply(state: Conversation, text: string, extra?: Partial<Pick<Turn, "audits" | "gap">>): Turn {
  return { handled: true, reply: text, state, duplicate: false, write: null, audits: extra?.audits ?? [], gap: extra?.gap ?? "" };
}

function numbered(options: CatalogueProduct[]) {
  return options.map((item, index) => `${index + 1}. ${item.name}`).join("\n");
}

function capacityAsk(product: DraftProduct, field: CapacityField) {
  if (field === "quantity") return `How much ${product.name} can you supply each month, in MT? Reply with a quantity, or skip if you are not sure.`;
  if (field === "unit") return `Unit for ${product.name}, or skip.`;
  if (field === "period") return `Period for ${product.name}, or skip.`;
  if (field === "min") return `Minimum order for ${product.name}, or skip.`;
  return `Load ports or regions for ${product.name}, or skip.`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function supplierEmailOf(text: string) {
  const value = text.trim().toLowerCase();
  return EMAIL.test(value) ? value : "";
}

function blankEmail(supplier: { email?: string } | null) {
  return Boolean(supplier && supplier.email !== undefined && !supplier.email.trim());
}

export function needsInvitedOnboarding(
  supplier: { id: string; status: SupplierStatus } | null,
  capabilities: Capability[],
) {
  if (!supplier || supplier.status !== "active") return false;
  return !capabilities.some((item) => item.supplierId === supplier.id && item.status === "active");
}

export function invitedOnboardingPrompt(state: Conversation) {
  if (state.step === "company_name") return "What is your company name?";
  if (state.step === "contact") {
    const current = state.contactName.trim() ? ` Current contact: ${state.contactName.trim()}.` : "";
    return `Who should we contact, and what is their role?${current}`;
  }
  if (state.step === "email") return "What email should we use for quote requests?";
  if (state.step === "products") return "Which products can you supply?";
  if (state.step === "pick") return `Which product do you mean?\n${numbered(state.options)}`;
  if (state.step === "capacity") {
    const product = state.products[state.productIndex];
    return product ? capacityAsk(product, state.capacityField) : "Which products can you supply?";
  }
  return summary(state);
}

export function beginInvitedOnboarding(input: {
  openId: string;
  now: string;
  companyName: string;
  contactName: string;
  email: string;
  linked?: boolean;
}): { state: Conversation; reply: string } {
  const state = empty(input.openId, input.now, "onboarding");
  state.invited = true;
  state.companyName = input.companyName.trim();
  state.contactName = input.contactName.trim();
  state.email = input.email.trim().toLowerCase();
  state.step = state.companyName ? "contact" : "company_name";
  const prompt = invitedOnboardingPrompt(state);
  if (!input.linked) return { state, reply: prompt };
  return {
    state,
    reply: [
      "You are now linked to Aquifert Ltd. Please confirm the details below so quote requests can reach you.",
      "",
      "您已绑定 Aquifert Ltd。请确认以下信息，以便接收询盘。",
      "",
      prompt,
    ].join("\n"),
  };
}

function askEmail(state: Conversation | null, input: { now: string; messageId: string; openId: string }, text: string): Turn | null {
  const email = supplierEmailOf(text);
  if (email) {
    return {
      handled: true,
      reply: "Thank you. Quote requests will also go to that email.",
      state: state ? idle(touch(state, input.now, input.messageId)) : null,
      duplicate: false,
      write: { kind: "email", email },
      audits: [{ action: "supplier.email", entity: input.openId, before: "", after: email, source: "onboarding" }],
      gap: "",
    };
  }
  if (state?.step === "email" && state.workflow === "catalogue") {
    return reply(touch(state, input.now, input.messageId), "Please send the email address we should use for quote requests.");
  }
  return null;
}

export function supplierTurn(input: {
  now: string;
  messageId: string;
  openId: string;
  text: string;
  supplier: { id: string; status: SupplierStatus; approved: boolean; email?: string; companyName?: string; contactName?: string } | null;
  state: Conversation | null;
  catalogue: CatalogueProduct[];
  capabilities: Capability[];
  onlyEmailOnboarding?: boolean;
}): Turn {
  const text = input.text.trim();
  if (input.messageId && input.state?.messageIds.includes(input.messageId)) {
    return { handled: true, reply: "", state: input.state, duplicate: true, write: null, audits: [], gap: "" };
  }
  const expired = Boolean(input.state && Date.parse(input.state.expiresAt) < Date.parse(input.now));
  const state = expired ? null : input.state ? { ...input.state, email: input.state.email || "", invited: Boolean(input.state.invited) } : null;
  const invitedNow = Boolean(state?.workflow === "onboarding" && state.invited);
  const startInvited = needsInvitedOnboarding(input.supplier, input.capabilities) && !invitedNow;
  if (input.onlyEmailOnboarding) {
    const onboardingNow = invitedNow || state?.workflow === "onboarding" || (!input.supplier && onboardingKeyword(text));
    const collectingEmail = blankEmail(input.supplier) && !startInvited && (Boolean(supplierEmailOf(text)) || state?.step === "email" || classify(text) === "unclear");
    if (!onboardingNow && !collectingEmail && !startInvited) {
      return { handled: false, reply: "", state, duplicate: false, write: null, audits: [], gap: "" };
    }
  }
  if (expired && !input.supplier && !onboardingKeyword(text)) {
    return { handled: true, reply: "That conversation expired. Reply onboard to start again.", state: null, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (state?.workflow === "onboarding") return onboarding({ ...input, state }, text);
  if (startInvited && input.supplier) {
    const begun = beginInvitedOnboarding({
      openId: input.openId,
      now: input.now,
      companyName: input.supplier.companyName || "",
      contactName: input.supplier.contactName || "",
      email: input.supplier.email || "",
    });
    return reply(touch(begun.state, input.now, input.messageId), begun.reply);
  }
  if (blankEmail(input.supplier) && !quoteLike(text)) {
    const collected = askEmail(state, input, text);
    if (collected) return collected;
    if (classify(text) === "unclear" || input.supplier?.status === "pending_approval") {
      const next = touch(state ?? empty(input.openId, input.now, "catalogue"), input.now, input.messageId);
      return reply({ ...next, workflow: "catalogue", step: "email" }, "Please send the email address we should use for quote requests.");
    }
  }
  if (state?.workflow === "catalogue" && state.step === "pick") return pickCatalogue({ ...input, state }, text);
  if (state?.workflow === "catalogue" && state.step === "capacity") return readCapacity(touch(state, input.now, input.messageId), text, input.catalogue);
  if (state?.pending) return confirmPending({ ...input, state: touch(state, input.now, input.messageId) }, text);

  if (input.supplier?.status === "pending_approval") {
    return { handled: true, reply: "Your registration is waiting for approval. You will not receive quote requests until it is approved.", state, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (input.supplier?.status === "suspended") {
    return { handled: true, reply: "This account is suspended. You will not receive quote requests.", state, duplicate: false, write: null, audits: [{ action: "supplier.refused", entity: input.supplier.id, before: "suspended", after: "suspended", source: "catalogue_chat" }], gap: "" };
  }
  if (input.supplier && quoteLike(text)) return { handled: false, reply: "", state, duplicate: false, write: null, audits: [], gap: "" };

  const intent = classify(text);
  if (input.supplier?.status === "opted_out" && intent !== "resume_notifications") {
    return { handled: true, reply: "Notifications are paused. Reply resume when you want quote requests again.", state, duplicate: false, write: null, audits: [{ action: "supplier.refused", entity: input.supplier.id, before: "opted_out", after: "opted_out", source: "catalogue_chat" }], gap: "" };
  }
  if (input.supplier && intent === "onboarding") {
    return { handled: true, reply: "You are already registered. Reply list, add, remove, capacity, pause, or resume.", state, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (input.supplier && intent !== "unclear") {
    return catalogue({ now: input.now, messageId: input.messageId, openId: input.openId, supplier: input.supplier, catalogue: input.catalogue, capabilities: input.capabilities }, text, intent);
  }
  if (!input.supplier && onboardingKeyword(text)) {
    const next = touch(empty(input.openId, input.now, "onboarding"), input.now, input.messageId);
    return { handled: true, reply: "What is your company name?", state: next, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (input.supplier && intent === "unclear") return clarify(input, state, text);
  return { handled: false, reply: "", state, duplicate: false, write: null, audits: [], gap: "" };
}

function clarify(input: { now: string; messageId: string; openId: string; supplier: { id: string } | null }, state: Conversation | null, text: string): Turn {
  if (/^\d[\d,.]*(?:\s*(usd|\$|mt))?$/i.test(text)) return { handled: false, reply: "", state, duplicate: false, write: null, audits: [], gap: "" };
  const count = (state?.unclear ?? 0) + 1;
  const base = touch(state ?? empty(input.openId, input.now, "catalogue"), input.now, input.messageId);
  if (count >= 2) {
    return {
      handled: true,
      reply: "I could not tell what to change. Reply add, remove, capacity, list, pause, or resume, or wait for a person on the Aquifert desk to follow up.",
      state: idle({ ...base, unclear: count }),
      duplicate: false,
      write: null,
      audits: [{ action: "catalogue.unclear", entity: input.supplier?.id || input.openId, before: "", after: String(count), source: "catalogue_chat" }],
      gap: "",
    };
  }
  return reply(
    { ...base, unclear: count },
    "Do you want to add a product, remove one, update a capacity, see your list, or pause quote requests?",
  );
}

function onboarding(input: { now: string; messageId: string; openId: string; catalogue: CatalogueProduct[]; state: Conversation }, text: string): Turn {
  const state = touch(input.state, input.now, input.messageId);
  if (state.step !== "company_name" && state.step !== "contact" && /^cancel$/i.test(text.trim())) {
    const replyText = state.invited ? "Reply when you are ready to list the products you supply." : "Onboarding cancelled. Nothing was saved.";
    return { handled: true, reply: replyText, state: idle(state), duplicate: false, write: null, audits: [{ action: "onboarding.cancelled", entity: input.openId, before: state.step, after: "", source: "onboarding" }], gap: "" };
  }
  if (state.step === "company_name") {
    if (text.length < 2) return reply(state, "What is your company name?");
    return reply({ ...state, companyName: text, step: "contact" }, invitedOnboardingPrompt({ ...state, companyName: text, step: "contact" }));
  }
  if (state.step === "contact") {
    const [name, role] = text.split(",").map((item) => item.trim());
    if (!name || name.length < 2) return reply(state, invitedOnboardingPrompt(state));
    const next = { ...state, contactName: name, contactRole: role || "" };
    if (state.invited && state.email) return reply({ ...next, step: "products" }, "Which products can you supply?");
    return reply({ ...next, step: "email" }, "What email should we use for quote requests?");
  }
  if (state.step === "email") {
    const email = supplierEmailOf(text);
    if (!email) return reply(state, "Please send a valid email address for quote requests.");
    return reply({ ...state, email, step: "products" }, "Which products can you supply?");
  }
  if (state.step === "pick") return pickProduct(input.catalogue, state, text);
  if (state.step === "products") return absorbNames(input.catalogue, state, text);
  if (state.step === "capacity") return readCapacity(state, text, input.catalogue);
  if (/^edit\b/i.test(text)) return reply({ ...state, step: "products", products: [], productIndex: 0, remainder: [] }, "Which products can you supply?");
  if (isCancel(text)) {
    const replyText = state.invited ? "Reply when you are ready to list the products you supply." : "Onboarding cancelled. Nothing was saved.";
    return { handled: true, reply: replyText, state: idle(state), duplicate: false, write: null, audits: [{ action: "onboarding.cancelled", entity: input.openId, before: state.step, after: "", source: "onboarding" }], gap: "" };
  }
  if (isConfirm(text) && !state.email) {
    return reply({ ...state, step: "email" }, "What email should we use for quote requests?");
  }
  if (isConfirm(text) && state.invited) {
    const products = state.products.filter((item) => item.done);
    if (!products.length) return reply({ ...state, step: "products" }, "Which products can you supply?");
    return {
      handled: true,
      reply: "Thank you. Your products are saved. You will receive quote requests for the products you listed.",
      state: idle(state),
      duplicate: false,
      write: {
        kind: "invited",
        contactName: state.contactName,
        contactRole: state.contactRole,
        email: state.email,
        products,
      },
      audits: [{ action: "supplier.invited_onboarded", entity: input.openId, before: "", after: products.map((item) => item.name).join(", "), source: "onboarding" }],
      gap: "",
    };
  }
  if (isConfirm(text)) {
    return {
      handled: true,
      reply: "Thank you. Your registration is waiting for approval. You will not receive quote requests until it is approved.",
      state: idle(state),
      duplicate: false,
      write: {
        kind: "onboarding",
        companyName: state.companyName,
        contactName: state.contactName,
        contactRole: state.contactRole,
        email: state.email,
        products: state.products.filter((item) => item.done),
      },
      audits: [{ action: "supplier.pending", entity: input.openId, before: "", after: state.companyName, source: "onboarding" }],
      gap: "",
    };
  }
  return reply({ ...state, step: "confirm" }, summary(state));
}

function askCapacity(state: Conversation, products: DraftProduct[], product: DraftProduct, audits: Audit[] = [], gap = ""): Turn {
  const productIndex = Math.max(0, products.findIndex((item) => item.productId === product.productId));
  return reply(
    { ...state, products, productIndex, step: "capacity", capacityField: "quantity", remainder: [], options: [] },
    capacityAsk(product, "quantity"),
    { audits, gap },
  );
}

function absorbNames(catalogue: CatalogueProduct[], state: Conversation, text: string): Turn {
  const products = [...state.products];
  const started = new Set(state.products.map((item) => item.productId));
  const queue = [...names(supplyText(text)), ...state.remainder];
  const gaps: string[] = [];
  const audits: Audit[] = [];
  for (let index = 0; index < queue.length; index += 1) {
    const name = queue[index];
    const found = resolveProduct(catalogue, name);
    if (found.kind === "ambiguous") {
      return reply(
        { ...state, products, options: found.options, step: "pick", remainder: queue.slice(index + 1) },
        `Which product do you mean?\n${numbered(found.options)}`,
        { audits, gap: gaps[0] || "" },
      );
    }
    if (found.kind === "unknown") {
      const suggestions = closestProducts(catalogue, name);
      audits.push({ action: "catalogue_gap", entity: name, before: "", after: "", source: state.workflow });
      if (suggestions.length) {
        return reply(
          { ...state, products, options: suggestions, step: "pick", remainder: queue.slice(index + 1) },
          unknownProductReply(name, suggestions),
          { audits, gap: name },
        );
      }
      gaps.push(name);
      continue;
    }
    if (!products.some((item) => item.productId === found.product.id)) products.push(draftFrom(found.product, null));
  }
  if (gaps.length) {
    return reply(
      { ...state, products, step: "products", options: [], remainder: [] },
      unknownProductReply(gaps[0], []),
      { audits, gap: gaps[0] || "" },
    );
  }
  const named = products.find((item) => !item.done && !started.has(item.productId));
  const pending = named ?? products.find((item) => !item.done);
  if (!pending) {
    return reply({ ...state, products, step: "products" }, "Which products can you supply?", { audits, gap: "" });
  }
  return askCapacity({ ...state, products }, products, pending, audits);
}

function currentProduct(catalogue: CatalogueProduct[], chosen: CatalogueProduct) {
  const mapped = resolveProduct(catalogue, chosen.name);
  return mapped.kind === "one" ? mapped.product : chosen;
}

function pickProduct(catalogue: CatalogueProduct[], state: Conversation, text: string): Turn {
  const raw = text.trim();
  const trimmed = supplyText(raw);
  if (isCancel(raw) || isCancel(trimmed)) {
    return reply({ ...state, options: [], step: "products", remainder: [] }, "Which products can you supply?");
  }
  const index = Number(trimmed) - 1;
  const byNumber = Number.isInteger(index) && index >= 0 ? state.options[index] : undefined;
  const byName = state.options.find((item) => norm(item.name) === norm(trimmed));
  let chosen = byNumber ?? byName ?? null;
  if (!chosen && isConfirm(raw) && state.options.length === 1) chosen = state.options[0];
  if (!chosen) {
    const found = resolveProduct(catalogue, trimmed);
    if (found.kind === "one") chosen = found.product;
    else if (found.kind === "ambiguous") {
      return reply(
        { ...state, options: found.options, step: "pick" },
        `Which product do you mean?\n${numbered(found.options)}`,
      );
    } else {
      const suggestions = closestProducts(catalogue, trimmed);
      if (suggestions.length) {
        return reply({ ...state, options: suggestions, step: "pick" }, unknownProductReply(trimmed, suggestions));
      }
      return reply({ ...state, options: [], step: "products" }, unknownProductReply(trimmed, []));
    }
  }
  chosen = currentProduct(catalogue, chosen);
  const products = state.products.some((item) => item.productId === chosen.id) ? state.products : [...state.products, draftFrom(chosen, null)];
  const next = { ...state, products, options: [], remainder: [] as string[] };
  if (state.remainder.length) return absorbNames(catalogue, next, state.remainder.join(", "));
  const product = products.find((item) => item.productId === chosen.id) ?? products.find((item) => !item.done);
  if (!product) return reply({ ...next, step: "products" }, "Which products can you supply?");
  return askCapacity(next, products, product);
}

function pickCatalogue(input: { now: string; messageId: string; catalogue: CatalogueProduct[]; state: Conversation }, text: string): Turn {
  return pickProduct(input.catalogue, touch(input.state, input.now, input.messageId), text);
}

function patchAt(state: Conversation, patch: Partial<DraftProduct>) {
  const products = state.products.map((item, index) => (index === state.productIndex ? { ...item, ...patch } : item));
  return { ...state, products };
}

function currentOf(state: Conversation) {
  return state.products[state.productIndex];
}

function advance(state: Conversation): Turn {
  const products = state.products.map((item, index) => (index === state.productIndex ? { ...item, done: true } : item));
  const marked = { ...state, products };
  const nextIndex = products.findIndex((item) => !item.done);
  if (nextIndex >= 0) {
    return reply({ ...marked, productIndex: nextIndex, step: "capacity", capacityField: "quantity" }, capacityAsk(products[nextIndex], "quantity"));
  }
  const pending = syncPending(marked);
  if (pending.workflow === "catalogue") {
    const product = pending.products[0];
    const line = product ? productLine(product) : pending.pending?.name || "that product";
    return reply({ ...pending, step: "confirm" }, `Please confirm: ${line}. Reply confirm or no.`);
  }
  return reply({ ...pending, step: "confirm" }, summary(pending));
}

function syncPending(state: Conversation) {
  const product = state.products.find((item) => item.productId === state.pending?.productId) ?? state.products[0];
  if (!state.pending || !product) return state;
  return { ...state, pending: { ...state.pending, productId: product.productId, name: product.name, capacity: product.capacity } };
}

function productReply(catalogue: CatalogueProduct[], text: string) {
  if (/\bsupply\b/i.test(text)) return true;
  const written = supplyText(text);
  const found = resolveProduct(catalogue, written);
  if (found.kind !== "unknown") return true;
  return closestProducts(catalogue, written).length > 0;
}

function readCapacity(state: Conversation, text: string, catalogue: CatalogueProduct[] = []): Turn {
  const product = currentOf(state);
  if (!product) return advance(state);
  const field = state.capacityField;
  if (field === "quantity") {
    if (state.pending?.intent === "update_capacity" && /\b(clear|unconfirmed)\b/i.test(text)) {
      return reply({ ...syncPending(patchAt(state, { capacity: null, unit: "", period: "", done: true })), step: "confirm" }, `Clear the capacity for ${product.name}? It will be unconfirmed. Reply confirm or no.`);
    }
    if (isSkip(text)) {
      if (state.pending?.intent === "update_capacity") return reply(state, `Current ${productLine(product)}. Send the new quantity, or clear.`);
      return reply({ ...patchAt(state, { capacity: null, unit: "", period: "" }), capacityField: "min" }, capacityAsk(product, "min"));
    }
    const capacity = capacityOf(text);
    if (capacity == null && state.workflow === "onboarding" && productReply(catalogue, text)) {
      return absorbNames(catalogue, { ...state, step: "products", options: [] }, text);
    }
    if (capacity == null) return reply(state, capacityAsk(product, "quantity"));
    const unit = unitOf(text);
    const period = periodOf(text);
    const patched = patchAt(state, { capacity, unit, period });
    if (state.pending?.intent === "update_capacity" && unit && period) {
      return reply({ ...syncPending(patched), step: "confirm" }, `Update ${product.name} to ${capacity} ${unit} / ${period}? Reply confirm or no.`);
    }
    if (!unit) return reply({ ...patched, capacityField: "unit" }, capacityAsk({ ...product, capacity }, "unit"));
    if (!period) return reply({ ...patched, capacityField: "period" }, capacityAsk({ ...product, capacity, unit }, "period"));
    if (state.pending?.intent === "update_capacity") {
      return reply({ ...syncPending(patched), step: "confirm" }, `Update ${product.name} to ${productLine({ ...product, capacity, unit, period })}? Reply confirm or no.`);
    }
    return reply({ ...patched, capacityField: "min" }, capacityAsk(product, "min"));
  }
  if (field === "unit") {
    const unit = isSkip(text) ? "" : unitOf(text) || text.trim();
    const patched = patchAt(state, { unit });
    if (!currentOf(patched).period && currentOf(patched).capacity != null) return reply({ ...patched, capacityField: "period" }, capacityAsk(product, "period"));
    return reply({ ...patched, capacityField: "min" }, capacityAsk(product, "min"));
  }
  if (field === "period") {
    const period = isSkip(text) ? "" : periodOf(text) || text.trim();
    return reply({ ...patchAt(state, { period }), capacityField: "min" }, capacityAsk(product, "min"));
  }
  if (field === "min") {
    if (isSkip(text)) return reply({ ...patchAt(state, { minOrder: null }), capacityField: "ports" }, capacityAsk(product, "ports"));
    const minOrder = capacityOf(text);
    if (minOrder == null) return reply(state, capacityAsk(product, "min"));
    return reply({ ...patchAt(state, { minOrder }), capacityField: "ports" }, capacityAsk(product, "ports"));
  }
  const regions = isSkip(text) ? [] : text.split(/[,;]/).map((item) => item.trim()).filter(Boolean);
  return advance(patchAt(state, { regions }));
}

function classify(text: string): PendingChange["intent"] | "list_catalogue" | "onboarding" | "unclear" {
  if (onboardingKeyword(text)) return "onboarding";
  if (/\b(list|my catalogue|what (?:can|do) (?:i|we) supply)\b/i.test(text)) return "list_catalogue";
  if (/\b(pause|stop notifications|opt out)\b/i.test(text)) return "pause_notifications";
  if (/\b(resume|start notifications)\b/i.test(text)) return "resume_notifications";
  if (/\b(remove|no longer supply|stop supplying|do not supply|don't supply)\b/i.test(text)) return "remove_product";
  if (/\b(capacity|increase|update)\b/i.test(text)) return "update_capacity";
  if (/\b(add|we can supply|supply)\b/i.test(text)) return "add_product";
  return "unclear";
}

function mentioned(text: string, name: string) {
  const needle = norm(name);
  const hay = norm(text);
  if (!needle || !hay) return false;
  if (needle.length <= 3) return new RegExp(`(?:^| )${needle}(?: |$)`).test(` ${hay} `);
  return hay === needle || hay.includes(needle);
}

function commandText(text: string) {
  return text.replace(/^(please\s+)?(we can supply|we no longer supply|no longer supply|stop supplying|do not supply|don't supply|increase our|increase|update|remove|add|capacity)\b/i, "").trim();
}

function productInText(catalogue: CatalogueProduct[], text: string) {
  const hits = catalogue
    .filter((item) => mentioned(text, item.name) || item.synonyms.some((synonym) => mentioned(text, synonym)))
    .filter((item, _index, all) => !all.some((other) => other.id !== item.id && norm(other.name).includes(norm(item.name)) && norm(other.name) !== norm(item.name) && mentioned(text, other.name)));
  if (hits.length === 1) return { kind: "one" as const, product: hits[0] };
  if (hits.length > 1) return { kind: "ambiguous" as const, options: hits };
  return { kind: "unknown" as const };
}

function catalogue(input: { now: string; messageId: string; openId: string; supplier: { id: string; status: SupplierStatus; approved: boolean } | null; catalogue: CatalogueProduct[]; capabilities: Capability[] }, text: string, intent: ReturnType<typeof classify>): Turn {
  const supplier = input.supplier;
  if (!supplier) return { handled: false, reply: "", state: null, duplicate: false, write: null, audits: [], gap: "" };
  const base = touch(empty(input.openId, input.now, "catalogue"), input.now, input.messageId);
  if (intent === "list_catalogue") {
    const active = input.capabilities.filter((item) => item.supplierId === supplier.id && item.status === "active");
    const replyText = active.length ? active.map((item) => (item.capacity == null ? `${item.productName} — capacity unconfirmed` : `${item.productName} — ${item.capacity} ${item.unit || "MT"}`)).join("\n") : "You have no active products.";
    return { handled: true, reply: replyText, state: base, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (intent === "pause_notifications" || intent === "resume_notifications") {
    if (intent === "resume_notifications" && !supplier.approved) {
      return { handled: true, reply: "Quote requests stay off until Aquifert approves the registration.", state: base, duplicate: false, write: null, audits: [], gap: "" };
    }
    const change: PendingChange = { intent, productId: "", name: "", capacity: null };
    return reply({ ...base, pending: change }, intent === "pause_notifications" ? "Pause quote requests? Reply confirm or no." : "Resume quote requests? Reply confirm or no.");
  }
  const found = productInText(input.catalogue, commandText(text));
  if (found.kind === "ambiguous") {
    const change: PendingChange = { intent: intent === "update_capacity" ? "update_capacity" : intent === "remove_product" ? "remove_product" : "add_product", productId: "", name: "", capacity: capacityOf(text) };
    return reply({ ...base, step: "pick", options: found.options, pending: change }, `Which product do you mean?\n${numbered(found.options)}`);
  }
  if (found.kind === "unknown") {
    const written = supplyText(commandText(text) || "That product");
    const suggestions = closestProducts(input.catalogue, written);
    if (suggestions.length) {
      const change: PendingChange = { intent: "add_product", productId: "", name: "", capacity: capacityOf(text) };
      return reply({ ...base, step: "pick", options: suggestions, pending: change }, unknownProductReply(written, suggestions));
    }
    return { handled: true, reply: unknownProductReply(written, []), state: base, duplicate: false, write: null, audits: [{ action: "catalogue_gap", entity: written, before: "", after: "", source: "catalogue_chat" }], gap: written };
  }
  const current = input.capabilities.find((item) => item.supplierId === supplier.id && item.productId === found.product.id && item.status === "active");
  if (intent === "add_product" && current) {
    return { handled: true, reply: `${found.product.name} is already on your catalogue. Tell me the new capacity if you want to update it.`, state: base, duplicate: false, write: null, audits: [], gap: "" };
  }
  if ((intent === "remove_product" || intent === "update_capacity") && !current) {
    return { handled: true, reply: `${found.product.name} is not an active product on your catalogue.`, state: base, duplicate: false, write: null, audits: [], gap: "" };
  }
  if (intent === "remove_product") {
    const change: PendingChange = { intent: "remove_product", productId: found.product.id, name: found.product.name, capacity: current?.capacity ?? null };
    return reply({ ...base, pending: change }, `Remove ${found.product.name}? You will stop receiving quote requests for it. Reply confirm or no.`);
  }
  const draft = draftFrom(found.product, null);
  if (intent === "update_capacity") {
    draft.capacity = current?.capacity ?? null;
    draft.unit = current?.unit || "";
    draft.period = current?.period || "";
    const stated = capacityOf(text);
    const unit = unitOf(text);
    const period = periodOf(text);
    const clearing = /\b(clear|unconfirmed)\b/i.test(text);
    const change: PendingChange = { intent: "update_capacity", productId: found.product.id, name: found.product.name, capacity: clearing ? null : stated };
    if (clearing || (stated != null && unit && period)) {
      return reply({ ...base, pending: change, products: [{ ...draft, capacity: change.capacity, unit: unit || draft.unit, period: period || draft.period, done: true }] }, `${productLine(draft)}. ${clearing ? `Clear the capacity for ${found.product.name}?` : `Update ${found.product.name} to ${stated} ${unit} / ${period}?`} Reply confirm or no.`);
    }
    return reply(
      { ...base, step: "capacity", capacityField: "quantity", products: [draft], productIndex: 0, pending: change },
      `Current ${productLine(draft)}. New quantity, or clear.`,
    );
  }
  const stated = capacityOf(text);
  const unit = unitOf(text);
  const period = periodOf(text);
  const change: PendingChange = { intent: "add_product", productId: found.product.id, name: found.product.name, capacity: stated };
  const seeded = { ...draft, capacity: stated, unit, period };
  if (stated != null && unit && period) {
    return reply({ ...base, step: "capacity", capacityField: "min", products: [seeded], pending: change }, capacityAsk(seeded, "min"));
  }
  return reply({ ...base, step: "capacity", capacityField: "quantity", products: [seeded], pending: change }, capacityAsk(seeded, "quantity"));
}

function confirmPending(input: { now: string; messageId: string; state: Conversation; supplier: { approved: boolean } | null }, text: string): Turn {
  const state = input.state;
  const change = state.pending;
  if (!change) return reply(state, "Reply confirm or no.");
  if (isCancel(text)) return { handled: true, reply: "Nothing was changed.", state: idle(state), duplicate: false, write: null, audits: [], gap: "" };
  if (!isConfirm(text)) return reply(state, "Reply confirm or no.");
  if (change.intent === "resume_notifications" && input.supplier && !input.supplier.approved) {
    return { handled: true, reply: "Quote requests stay off until Aquifert approves the registration.", state: idle(state), duplicate: false, write: null, audits: [], gap: "" };
  }
  if (change.intent === "pause_notifications" || change.intent === "resume_notifications") {
    const paused = change.intent === "pause_notifications";
    return {
      handled: true,
      reply: paused ? "Quote requests are paused." : "Quote requests are resumed.",
      state: idle(state),
      duplicate: false,
      write: { kind: "pause", paused },
      audits: [{ action: paused ? "supplier.paused" : "supplier.resumed", entity: state.openId, before: paused ? "active" : "opted_out", after: paused ? "opted_out" : "active", source: "catalogue_chat" }],
      gap: "",
    };
  }
  const product = state.products.find((item) => item.productId === change.productId) ?? null;
  const capacity = product?.capacity ?? change.capacity;
  const applied = { ...change, capacity };
  const before = change.intent === "remove_product" ? "active" : "";
  const after = change.intent === "remove_product" ? "removed" : capacity == null ? "" : String(capacity);
  const effect = change.intent === "remove_product" ? `You will no longer receive quote requests for ${change.name}.` : `You will now receive quote requests for ${change.name}.`;
  return {
    handled: true,
    reply: effect,
    state: idle(state),
    duplicate: false,
    write: { kind: "catalogue", change: applied, product },
    audits: [{ action: `catalogue.${change.intent}`, entity: change.productId, before, after, source: "catalogue_chat" }],
    gap: "",
  };
}

export type MatchInput = {
  rfqId: string;
  productId: string;
  quantity: number | null;
  region: string;
  now: string;
  suppliers: { id: string; status: SupplierStatus }[];
  capabilities: Capability[];
  already: string[];
};

export function matchSuppliers(input: MatchInput) {
  const matches: { supplierId: string; capacityUnconfirmed: boolean }[] = [];
  const exclusions: { supplierId: string; reason: string }[] = [];
  if (!input.productId) return { matches, exclusions, unresolved: true };
  for (const supplier of input.suppliers) {
    if (input.already.includes(supplier.id)) continue;
    const rows = input.capabilities.filter((item) => item.supplierId === supplier.id && item.productId === input.productId && item.status === "active");
    const capability = rows.find((item) => withinDates(item, input.now));
    let reason = "";
    if (!rows.length) reason = "product";
    else if (supplier.status !== "active") reason = supplier.status;
    else if (!capability) reason = "dates";
    else if (capability.minOrder != null && input.quantity != null && input.quantity < capability.minOrder) reason = "minimum";
    else if (capability.capacity != null && input.quantity != null && input.quantity > capability.capacity) reason = "capacity";
    else if (input.region && capability.regions.length && !capability.regions.some((region) => norm(region) === norm(input.region))) reason = "region";
    if (reason) exclusions.push({ supplierId: supplier.id, reason });
    else if (capability) matches.push({ supplierId: supplier.id, capacityUnconfirmed: capability.capacity == null });
  }
  return { matches, exclusions, unresolved: false };
}

export function exclusionSummary(exclusions: { reason: string }[]) {
  const held = exclusions.filter((item) => item.reason !== "product");
  const counts = new Map<string, number>();
  for (const item of held) counts.set(item.reason, (counts.get(item.reason) ?? 0) + 1);
  const text = [...counts.entries()].map(([reason, count]) => `${count} excluded for ${reason}`).join("; ");
  return { held: held.length, text: text || "no supplier holds this product" };
}

export function supplierNoticeText(input: { code: string; product: string; quantity: string; destination: string; timing: string; deadline: string; packing?: string; incoterm?: string; specification?: string }) {
  const show = (value: string) => value.trim() || "to be confirmed";
  return [
    `Aquifert enquiry ${input.code}`,
    `Product: ${show(input.product)}`,
    shownSpecification(input.product, input.specification || "") ? `Specification: ${shownSpecification(input.product, input.specification || "")}` : "",
    `Quantity: ${show(input.quantity)}`,
    input.packing?.trim() ? `Packing: ${input.packing.trim()}` : "",
    input.incoterm?.trim() ? `Incoterm: ${input.incoterm.trim()}` : "",
    `Destination: ${show(input.destination)}`,
    `Timing: ${show(input.timing)}`,
    `Quote deadline: ${show(input.deadline)}`,
    "Reply with this enquiry number, your price, and terms — or NO OFFER.",
  ].filter(Boolean).join("\n");
}

export function deliveryOutcome(attempt: number, ok: boolean) {
  if (ok) return { done: true, status: "sent" as const };
  if (attempt >= 3) return { done: true, status: "failed" as const };
  return { done: false, status: "queued" as const };
}

function withinDates(item: Capability, now: string) {
  const at = Date.parse(now);
  if (item.validFrom && Date.parse(item.validFrom) > at) return false;
  if (item.validTo && Date.parse(item.validTo) < at) return false;
  return true;
}
