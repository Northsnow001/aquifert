import "server-only";

import { fillCadence } from "@/lib/desk-hitl/cadence-fill";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { listDeskDeals, recordDealSend, saveDeskFollowUp } from "@/lib/desk-hitl/store";
import type { CadenceFrequency, DeskCadence, DeskDeal, DeskFollowUp } from "@/lib/desk-hitl/types";
import { sendEmail, type MailAttachment } from "@/lib/mailer";

export { fillCadence };

const HOURS: Record<CadenceFrequency, number> = { Daily: 24, "Every 2 days": 48, "Twice a week": 84, Weekly: 168 };

export function nextCadenceAt(frequency: CadenceFrequency, from = new Date()) {
  return new Date(from.getTime() + HOURS[frequency] * 60 * 60 * 1000).toISOString();
}

export function blankFollowUp(current: DeskFollowUp | null | undefined): DeskFollowUp {
  const base = { enabled: false, frequency: "Twice a week" as const, subject: "", body: "", nextRunAt: null, lastSentAt: null };
  return {
    tracking: current?.tracking ?? { stage: null, vessel: "", loadPort: "", eta: "" },
    supplierCadence: current?.supplierCadence?.subject
      ? current.supplierCadence
      : { ...base, subject: "[RFQ] | [PRODUCT] | Shipment status", body: "Please reply with the latest stage, vessel, ETA and any new documents for [RFQ].\n\nStage: [STAGE]\nVessel: [VESSEL NAME]\nLoad port: [LOAD PORT]\nETA: [ETA]" },
    buyerCadence: current?.buyerCadence?.subject
      ? current.buyerCadence
      : { ...base, subject: "[RFQ] | [PRODUCT] [QTY] | Shipment update", body: "Shipment update for [RFQ].\n\nStage: [STAGE]\nVessel: [VESSEL NAME]\nLoad port: [LOAD PORT]\nETA: [ETA]" },
  };
}

function due(cadence: DeskCadence | undefined, now: number) {
  return Boolean(cadence?.enabled && cadence.nextRunAt && Date.parse(cadence.nextRunAt) <= now);
}

function copyList(to: string, copies: string[] | undefined) {
  const own = to.trim().toLowerCase();
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const value of copies ?? []) {
    const email = value.trim().toLowerCase();
    if (!email || email === own || seen.has(email)) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: `${value.trim()} is not an email address.` };
    seen.add(email);
    emails.push(email);
  }
  if (emails.length > 10) return { error: "Add up to 10 copy addresses." };
  return { emails };
}

async function mail(deal: DeskDeal, audience: "supplier" | "buyer", actor: string, letter?: { subject: string; body: string; cc?: string[]; attachments?: MailAttachment[] }) {
  const follow = blankFollowUp(deal.followUp);
  const cadence = audience === "supplier" ? follow.supplierCadence : follow.buyerCadence;
  const offer = selectedOffer(deal);
  const to = audience === "supplier" ? offer?.supplierEmail?.trim() || "" : deal.buyerEmail?.trim() || deal.firmOffer?.order.buyer.email?.trim() || "";
  if (!to.includes("@")) return { error: audience === "supplier" ? "The chosen supplier has no email." : "The buyer has no email." };
  const copies = copyList(to, letter?.cc);
  if ("error" in copies) return copies;
  const settings = await getDeskSettings();
  const subject = fillCadence(letter?.subject ?? cadence.subject, deal).trim();
  const text = fillCadence(letter?.body ?? cadence.body, deal).trim();
  if (!subject || !text) return { error: "Write a subject and a message before sending." };
  const safe = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "<br/>");
  const mailed = await sendEmail(
    {
      kind: "desk-cadence",
      to,
      cc: copies.emails,
      subject,
      text,
      html: `<p style="font-family:'Segoe UI',sans-serif;font-size:11pt;">${safe}</p>`,
      attachments: letter?.attachments,
    },
    settings.delivery,
  );
  if (mailed.status === "failed") return { error: mailed.error || "The email could not be sent." };
  if (mailed.status === "held") return { error: "Email is not connected. Nothing was sent." };
  const sentAt = new Date().toISOString();
  const next: DeskFollowUp = {
    ...follow,
    [audience === "supplier" ? "supplierCadence" : "buyerCadence"]: {
      ...cadence,
      lastSentAt: sentAt,
      nextRunAt: cadence.enabled ? nextCadenceAt(cadence.frequency, new Date(sentAt)) : cadence.nextRunAt,
    },
  };
  const attachment = letter?.attachments?.[0]?.filename;
  const copied = copies.emails.length ? `, copied to ${copies.emails.join(", ")}` : "";
  const attached = attachment ? `, with ${attachment}` : "";
  const saved = await saveDeskFollowUp({ id: deal.id, followUp: next, actor, note: `emailed the ${audience} update to ${to}${copied}${attached}.` });
  if (saved && "error" in saved) return saved;
  const extra = [copies.emails.length ? `Copied to: ${copies.emails.join(", ")}` : "", attachment ? `Attachment: ${attachment}` : ""].filter(Boolean).join("\n");
  await recordDealSend({ id: deal.id, actor, channel: "email", to, subject, body: extra ? `${text}\n\n${extra}` : text });
  return { ok: true as const };
}

export async function sendCadenceNow(id: string, audience: "supplier" | "buyer", actor: string, letter?: { subject: string; body: string; cc?: string[]; attachments?: MailAttachment[] }) {
  const deal = (await listDeskDeals()).find((item) => item.id === id);
  if (!deal) return { error: "That shortlist was not found." };
  return mail({ ...deal, followUp: blankFollowUp(deal.followUp) }, audience, actor, letter);
}

export async function runDueCadences(actor = "Cadence") {
  const now = Date.now();
  let sent = 0;
  for (const deal of await listDeskDeals()) {
    if (deal.status === "closed" || !deal.followUp) continue;
    if (due(deal.followUp.supplierCadence, now)) {
      const result = await mail(deal, "supplier", actor);
      if ("ok" in result) sent += 1;
    }
    const fresh = (await listDeskDeals()).find((item) => item.id === deal.id) ?? deal;
    if (due(fresh.followUp?.buyerCadence, now)) {
      const result = await mail(fresh, "buyer", actor);
      if ("ok" in result) sent += 1;
    }
  }
  return { sent };
}
