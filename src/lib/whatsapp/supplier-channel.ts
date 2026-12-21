export type SupplierChannel = "whatsapp" | "email" | "wechat";

export type WhatsAppOnboardingState = "not_invited" | "invited" | "opted_in" | "opted_out" | "invalid";

export type WhatsAppOnboarding = {
  number: string;
  verified: boolean;
  verifiedAt: string | null;
  consent: boolean;
  consentAt: string | null;
  consentSource: string;
  optedOut: boolean;
  optedOutAt: string | null;
  preferredChannels: SupplierChannel[];
  multiChannel: boolean;
  state: WhatsAppOnboardingState;
  invitedAt: string | null;
};

export type ChannelAvailability = {
  whatsapp: { ok: boolean; reason: string };
  email: { ok: boolean; reason: string };
  wechat: { ok: boolean; reason: string };
};

export type RouteDecision = {
  channels: SupplierChannel[];
  fallbackFrom: SupplierChannel | null;
  reason: string;
  unreachable: boolean;
};

const E164 = /^\+[1-9]\d{7,14}$/;

export function emptyWhatsAppOnboarding(): WhatsAppOnboarding {
  return {
    number: "",
    verified: false,
    verifiedAt: null,
    consent: false,
    consentAt: null,
    consentSource: "",
    optedOut: false,
    optedOutAt: null,
    preferredChannels: [],
    multiChannel: false,
    state: "not_invited",
    invitedAt: null,
  };
}

export function internationalNumber(raw: string) {
  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return "";
  return `+${digits}`;
}

export function validInternationalNumber(raw: string) {
  return E164.test(internationalNumber(raw));
}

export function onboardingOf(raw: unknown, fallbackNumber = ""): WhatsAppOnboarding {
  const row = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const preferred = Array.isArray(row.preferredChannels)
    ? row.preferredChannels.filter((item): item is SupplierChannel => item === "whatsapp" || item === "email" || item === "wechat")
    : [];
  const number = internationalNumber(String(row.number || fallbackNumber || ""));
  const optedOut = Boolean(row.optedOut);
  const verified = Boolean(row.verified);
  const consent = Boolean(row.consent);
  const invitedAt = typeof row.invitedAt === "string" ? row.invitedAt : null;
  let state: WhatsAppOnboardingState = "not_invited";
  if (number && !validInternationalNumber(number)) state = "invalid";
  else if (optedOut) state = "opted_out";
  else if (verified && consent) state = "opted_in";
  else if (invitedAt) state = "invited";
  return {
    number,
    verified,
    verifiedAt: typeof row.verifiedAt === "string" ? row.verifiedAt : null,
    consent,
    consentAt: typeof row.consentAt === "string" ? row.consentAt : null,
    consentSource: typeof row.consentSource === "string" ? row.consentSource : "",
    optedOut,
    optedOutAt: typeof row.optedOutAt === "string" ? row.optedOutAt : null,
    preferredChannels: preferred,
    multiChannel: Boolean(row.multiChannel),
    state,
    invitedAt,
  };
}

export function whatsappRoutable(input: { approved: boolean; onboarding: WhatsAppOnboarding }) {
  if (!input.approved) return { ok: false as const, reason: "The supplier is not approved." };
  if (!input.onboarding.number) return { ok: false as const, reason: "No WhatsApp number is recorded." };
  if (!validInternationalNumber(input.onboarding.number)) return { ok: false as const, reason: "The WhatsApp number is not in international format." };
  if (input.onboarding.optedOut) return { ok: false as const, reason: "The supplier opted out of WhatsApp." };
  if (!input.onboarding.verified) return { ok: false as const, reason: "The WhatsApp number is not verified." };
  if (!input.onboarding.consent) return { ok: false as const, reason: "WhatsApp consent is not recorded." };
  return { ok: true as const, reason: "" };
}

export function channelAvailability(input: {
  approved: boolean;
  email: string;
  wechatOpenid: string | null;
  onboarding: WhatsAppOnboarding;
}): ChannelAvailability {
  const whatsapp = whatsappRoutable({ approved: input.approved, onboarding: input.onboarding });
  const emailOk = input.approved && input.email.includes("@");
  const wechatOk = input.approved && Boolean(input.wechatOpenid?.trim());
  return {
    whatsapp: { ok: whatsapp.ok, reason: whatsapp.ok ? "" : whatsapp.reason },
    email: { ok: emailOk, reason: emailOk ? "" : input.approved ? "No email is recorded." : "The supplier is not approved." },
    wechat: { ok: wechatOk, reason: wechatOk ? "" : input.approved ? "No WeChat ID is recorded." : "The supplier is not approved." },
  };
}

export function preferredOrder(onboarding: WhatsAppOnboarding): SupplierChannel[] {
  if (onboarding.preferredChannels.length) return onboarding.preferredChannels;
  return ["wechat", "email", "whatsapp"];
}

export function chooseChannels(availability: ChannelAvailability, onboarding: WhatsAppOnboarding, override?: SupplierChannel | null): RouteDecision {
  if (override) {
    const slot = availability[override];
    if (slot.ok) return { channels: [override], fallbackFrom: null, reason: `Operator chose ${override}.`, unreachable: false };
    return { channels: [], fallbackFrom: override, reason: slot.reason, unreachable: true };
  }
  const order = preferredOrder(onboarding);
  const usable = order.filter((channel) => availability[channel].ok);
  if (!usable.length) {
    const reasons = order.map((channel) => `${channel}: ${availability[channel].reason}`).join(" ");
    return { channels: [], fallbackFrom: null, reason: reasons || "No usable channel.", unreachable: true };
  }
  if (onboarding.multiChannel) {
    return { channels: usable, fallbackFrom: null, reason: "Multi-channel sending is configured for this supplier.", unreachable: false };
  }
  const preferred = order[0];
  const chosen = usable[0];
  const fallbackFrom = preferred && preferred !== chosen ? preferred : null;
  const reason = fallbackFrom
    ? `${fallbackFrom} was not usable (${availability[fallbackFrom].reason}). Sent on ${chosen}.`
    : `Sent on the preferred channel, ${chosen}.`;
  return { channels: [chosen], fallbackFrom, reason, unreachable: false };
}

export function missingChannel(input: { approved: boolean; email: string; wechatOpenid: string | null; onboarding: WhatsAppOnboarding }) {
  if (!input.approved) return false;
  const availability = channelAvailability(input);
  return !availability.email.ok && !availability.wechat.ok && !availability.whatsapp.ok;
}

const STOP = /^(stop|unsubscribe|opt[\s-]?out|cancel)$/i;
const CONFIRM = /^(yes|confirm|ok|start)$/i;

export function isWhatsAppStop(text: string) {
  return STOP.test(text.trim());
}

export function isWhatsAppConfirm(text: string) {
  return CONFIRM.test(text.trim());
}

export function supplierMessageBlock(input: {
  text: string;
  buyerCompany?: string;
  buyerContact?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  buyerPrice?: number | null;
  margin?: number | null;
}) {
  const text = input.text.toLowerCase();
  const hits: string[] = [];
  const check = (value: string | undefined, label: string) => {
    const needle = value?.trim().toLowerCase() || "";
    if (needle.length > 2 && text.includes(needle)) hits.push(label);
  };
  check(input.buyerCompany, "the buyer company");
  check(input.buyerContact, "the buyer contact");
  check(input.buyerEmail, "the buyer email");
  check(input.buyerPhone, "the buyer phone");
  if (input.buyerPrice != null && (text.includes(String(input.buyerPrice)) || text.includes(input.buyerPrice.toFixed(2)))) hits.push("the buyer price");
  if (input.margin != null && (text.includes(String(input.margin)) || text.includes(input.margin.toFixed(2)))) hits.push("the margin");
  if (/\bmargin\b/.test(text)) hits.push("the margin");
  if (!hits.length) return "";
  return `This supplier message still contains ${hits.join(", ")}. Remove that before sending.`;
}

export function templateRequired() {
  return process.env.WHATSAPP_REQUIRE_TEMPLATE === "1";
}

export function rfqTemplateSid() {
  return process.env.WHATSAPP_RFQ_TEMPLATE_SID?.trim() || "";
}

export function whatsappTemplateBlock() {
  if (!templateRequired()) return "";
  if (rfqTemplateSid()) return "";
  return "WhatsApp requires an approved RFQ template, and none is configured. Set WHATSAPP_RFQ_TEMPLATE_SID after the provider approves the template.";
}
