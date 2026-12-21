import "server-only";

import { appendSupplierAudit } from "@/lib/trade/supplier-wechat-store";
import { listTradeSuppliers, saveSupplierWhatsApp } from "@/lib/trade/store";
import type { TradeSupplier } from "@/lib/trade/types";
import { sendWhatsAppText } from "@/lib/whatsapp/send";
import {
  emptyWhatsAppOnboarding,
  internationalNumber,
  onboardingOf,
  validInternationalNumber,
  whatsappTemplateBlock,
  type SupplierChannel,
  type WhatsAppOnboarding,
} from "@/lib/whatsapp/supplier-channel";

const now = () => new Date().toISOString();

async function supplierOf(id: string) {
  const rows = await listTradeSuppliers();
  return rows.find((row) => row.id === id) ?? null;
}

function current(row: TradeSupplier): WhatsAppOnboarding {
  return onboardingOf(row.whatsappOnboarding, row.whatsappE164 || "");
}

async function audit(id: string, actor: string, action: string, before: string, after: string) {
  await appendSupplierAudit({ action, entity: id, before, after, source: "whatsapp_onboarding", actor, rfqId: "" }).catch(() => undefined);
}

export async function saveWhatsAppDetails(input: {
  id: string;
  actor: string;
  number: string;
  preferredChannels: SupplierChannel[];
  multiChannel: boolean;
  consent: boolean;
  consentSource: string;
}) {
  const row = await supplierOf(input.id);
  if (!row) return { error: "That supplier was not found." };
  const number = internationalNumber(input.number);
  if (number && !validInternationalNumber(number)) return { error: "Enter the WhatsApp number in international format, starting with +." };
  const before = current(row);
  const numberChanged = number !== before.number;
  const next: WhatsAppOnboarding = {
    ...before,
    number,
    preferredChannels: input.preferredChannels,
    multiChannel: input.multiChannel,
    verified: numberChanged ? false : before.verified,
    verifiedAt: numberChanged ? null : before.verifiedAt,
    consent: input.consent,
    consentAt: input.consent ? before.consentAt || now() : null,
    consentSource: input.consent ? input.consentSource.trim() || "desk" : "",
    state: !number ? "not_invited" : !validInternationalNumber(number) ? "invalid" : before.optedOut ? "opted_out" : input.consent && !numberChanged && before.verified ? "opted_in" : before.invitedAt ? "invited" : "not_invited",
  };
  await saveSupplierWhatsApp(row.id, next);
  await audit(row.id, input.actor, "whatsapp.details", JSON.stringify({ number: before.number, consent: before.consent }), JSON.stringify({ number: next.number, consent: next.consent }));
  return { ok: true as const, onboarding: next };
}

export async function inviteSupplierWhatsApp(input: { id: string; actor: string }) {
  const row = await supplierOf(input.id);
  if (!row) return { error: "That supplier was not found." };
  if (row.matchStatus !== "active") return { error: "Approve the supplier before inviting them onto WhatsApp." };
  const before = current(row);
  if (!validInternationalNumber(before.number)) return { error: "Save a valid international WhatsApp number first." };
  if (before.optedOut) return { error: "This supplier opted out of WhatsApp." };
  const blocked = whatsappTemplateBlock();
  if (blocked) return { error: blocked };
  const text = `Aquifert would like to send quote requests to this WhatsApp number. Reply YES to confirm this number belongs to ${row.companyName || "your company"}. Reply STOP to opt out.`;
  const sent = await sendWhatsAppText(before.number, text);
  if (!sent.ok) return { error: sent.error || "WhatsApp did not accept the invite." };
  const next = { ...before, invitedAt: now(), state: "invited" as const };
  await saveSupplierWhatsApp(row.id, next);
  await audit(row.id, input.actor, "whatsapp.invited", before.state, "invited");
  return { ok: true as const };
}

export async function recordWhatsAppConsent(input: { id: string; actor: string; source: string }) {
  const row = await supplierOf(input.id);
  if (!row) return { error: "That supplier was not found." };
  const before = current(row);
  if (!validInternationalNumber(before.number)) return { error: "Save a valid international WhatsApp number first." };
  const next: WhatsAppOnboarding = {
    ...before,
    consent: true,
    consentAt: now(),
    consentSource: input.source.trim() || "offline",
    verified: true,
    verifiedAt: before.verifiedAt || now(),
    optedOut: false,
    optedOutAt: null,
    state: "opted_in",
  };
  await saveSupplierWhatsApp(row.id, next);
  await audit(row.id, input.actor, "whatsapp.consent", before.state, "opted_in");
  return { ok: true as const };
}

export async function confirmSupplierWhatsApp(phone: string, text: string) {
  const rows = await listTradeSuppliers();
  const digits = phone.replace(/\D/g, "");
  const row = rows.find((item) => (item.whatsappE164 || item.whatsappOnboarding?.number || "").replace(/\D/g, "") === digits);
  if (!row) return { handled: false as const, reply: "" };
  const before = current(row);
  if (/^(stop|unsubscribe|opt[\s-]?out|cancel)$/i.test(text.trim())) {
    const next = { ...before, optedOut: true, optedOutAt: now(), consent: false, state: "opted_out" as const };
    await saveSupplierWhatsApp(row.id, next);
    await audit(row.id, "supplier", "whatsapp.opt_out", before.state, "opted_out");
    return { handled: true as const, reply: "You will not receive further Aquifert WhatsApp messages on this number. Email or WeChat can still be used if those are on file." };
  }
  if (before.invitedAt && /^(yes|confirm|ok|start)$/i.test(text.trim())) {
    const next = { ...before, verified: true, verifiedAt: now(), consent: true, consentAt: now(), consentSource: "whatsapp_reply", state: "opted_in" as const };
    await saveSupplierWhatsApp(row.id, next);
    await audit(row.id, "supplier", "whatsapp.verified", before.state, "opted_in");
    return { handled: true as const, reply: "Thank you. This number is confirmed for Aquifert quote requests." };
  }
  return { handled: false as const, reply: "" };
}

export function missingWhatsApp(row: TradeSupplier) {
  return current(row);
}

export { emptyWhatsAppOnboarding };
