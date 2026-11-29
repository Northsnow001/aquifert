import "server-only";

import { getDeskSettings } from "@/lib/desk-settings/store";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { listDeskDeals, recordDealSend, saveDeskFollowUp } from "@/lib/desk-hitl/store";
import type { CadenceFrequency, DeskCadence, DeskDeal, DeskFollowUp } from "@/lib/desk-hitl/types";
import { sendEmail } from "@/lib/mailer";
import { displayRfqCode } from "@/lib/trade/rfq-code";

const HOURS: Record<CadenceFrequency, number> = { Daily: 24, "Every 2 days": 48, "Twice a week": 84, Weekly: 168 };

export function nextCadenceAt(frequency: CadenceFrequency, from = new Date()) {
  return new Date(from.getTime() + HOURS[frequency] * 60 * 60 * 1000).toISOString();
}

export function fillCadence(template: string, deal: DeskDeal) {
  const offer = selectedOffer(deal);
  const tracking = deal.followUp?.tracking;
  const stage = tracking?.stage ? tracking.stage.replaceAll("_", " ") : "to confirm";
  return template
    .replaceAll("[RFQ]", displayRfqCode(deal.requestId))
    .replaceAll("[PRODUCT]", deal.product || "the product")
    .replaceAll("[QTY]", deal.quantityMt ? `${deal.quantityMt} MT` : "the quantity")
    .replaceAll("[STAGE]", stage)
    .replaceAll("[VESSEL NAME]", tracking?.vessel.trim() || "to confirm")
    .replaceAll("[LOAD PORT]", tracking?.loadPort.trim() || "to confirm")
    .replaceAll("[ETA]", tracking?.eta.trim() || "to confirm")
    .replaceAll("[SUPPLIER EMAIL]", offer?.supplierEmail?.trim() || "the supplier");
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

async function mail(deal: DeskDeal, audience: "supplier" | "buyer", actor: string) {
  const follow = blankFollowUp(deal.followUp);
  const cadence = audience === "supplier" ? follow.supplierCadence : follow.buyerCadence;
  const offer = selectedOffer(deal);
  const to = audience === "supplier" ? offer?.supplierEmail?.trim() || "" : deal.buyerEmail?.trim() || deal.firmOffer?.order.buyer.email?.trim() || "";
  if (!to.includes("@")) return { error: audience === "supplier" ? "The chosen supplier has no email." : "The buyer has no email." };
  const settings = await getDeskSettings();
  const subject = fillCadence(cadence.subject, deal).trim();
  const text = fillCadence(cadence.body, deal).trim();
  if (!subject || !text) return { error: "Write a subject and a message before sending." };
  const mailed = await sendEmail(
    { kind: "desk-cadence", to, subject, text, html: `<p>${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("\n", "<br/>")}</p>` },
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
  const saved = await saveDeskFollowUp({ id: deal.id, followUp: next, actor, note: `emailed the ${audience} update to ${to}.` });
  if (saved && "error" in saved) return saved;
  await recordDealSend({ id: deal.id, actor, channel: "email", to, subject, body: text });
  return { ok: true as const };
}

export async function sendCadenceNow(id: string, audience: "supplier" | "buyer", actor: string) {
  const deal = (await listDeskDeals()).find((item) => item.id === id);
  if (!deal) return { error: "That shortlist was not found." };
  return mail({ ...deal, followUp: blankFollowUp(deal.followUp) }, audience, actor);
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
