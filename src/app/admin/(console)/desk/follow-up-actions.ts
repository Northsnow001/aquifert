"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { blankFollowUp, nextCadenceAt, sendCadenceNow } from "@/lib/desk-hitl/cadence";
import { getDeskDeal, saveDeskFollowUp } from "@/lib/desk-hitl/store";
import { SHIPMENT_STAGES, type CadenceFrequency, type ShipmentStage } from "@/lib/desk-hitl/types";
import { getSession } from "@/lib/session";

async function actor() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/hub");
  return user.name || user.email;
}

export async function saveTrackingAction(input: { id: string; stage: string | null; vessel: string; loadPort: string; eta: string }) {
  const name = await actor();
  const deal = await getDeskDeal(input.id);
  if (!deal) return { ok: false as const, message: "That shortlist was not found." };
  const stage = SHIPMENT_STAGES.find((item) => item === input.stage) ?? null;
  const previous = deal.followUp?.tracking.stage ?? null;
  const follow = blankFollowUp(deal.followUp);
  follow.tracking = { stage: stage as ShipmentStage | null, vessel: input.vessel.trim(), loadPort: input.loadPort.trim(), eta: input.eta.trim() };
  const saved = await saveDeskFollowUp({
    id: deal.id,
    followUp: follow,
    actor: name,
    note: stage && stage !== previous ? `set the shipment stage to ${stage.replaceAll("_", " ")}.` : undefined,
  });
  if (saved && "error" in saved) return { ok: false as const, message: saved.error };
  if (stage && stage !== previous && follow.buyerCadence.enabled) {
    const mailed = await sendCadenceNow(deal.id, "buyer", name);
    if ("error" in mailed) return { ok: false as const, message: mailed.error };
  }
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true as const };
}

export async function saveCadenceAction(input: { id: string; audience: "supplier" | "buyer"; enabled: boolean; frequency: CadenceFrequency; subject: string; body: string }) {
  const name = await actor();
  const deal = await getDeskDeal(input.id);
  if (!deal) return { ok: false as const, message: "That shortlist was not found." };
  const follow = blankFollowUp(deal.followUp);
  const key = input.audience === "supplier" ? "supplierCadence" : "buyerCadence";
  const current = follow[key];
  const turningOn = input.enabled && !current.enabled;
  follow[key] = {
    enabled: input.enabled,
    frequency: input.frequency,
    subject: input.subject.trim(),
    body: input.body,
    lastSentAt: current.lastSentAt,
    nextRunAt: input.enabled ? (turningOn || !current.nextRunAt ? nextCadenceAt(input.frequency) : current.nextRunAt) : null,
  };
  const saved = await saveDeskFollowUp({ id: deal.id, followUp: follow, actor: name, note: `${input.enabled ? "switched on" : "switched off"} the ${input.audience} email cadence.` });
  if (saved && "error" in saved) return { ok: false as const, message: saved.error };
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true as const };
}

export async function sendCadenceNowAction(input: { id: string; audience: "supplier" | "buyer"; subject?: string; body?: string }) {
  const name = await actor();
  const letter = typeof input.subject === "string" && typeof input.body === "string" ? { subject: input.subject, body: input.body } : undefined;
  const result = await sendCadenceNow(input.id, input.audience, name, letter);
  if ("error" in result) return { ok: false as const, message: result.error };
  revalidatePath(`/admin/desk/${input.id}`);
  return { ok: true as const };
}
