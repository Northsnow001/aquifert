"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { blankFollowUp, nextCadenceAt, sendCadenceNow } from "@/lib/desk-hitl/cadence";
import { getDeskDeal, saveDeskFollowUp } from "@/lib/desk-hitl/store";
import { SHIPMENT_STAGES, type CadenceFrequency, type ShipmentStage } from "@/lib/desk-hitl/types";
import type { MailAttachment } from "@/lib/mailer";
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

async function attachmentOf(file: FormDataEntryValue | null): Promise<MailAttachment[] | { error: string } | undefined> {
  if (!(file instanceof File) || file.size <= 0) return undefined;
  if (file.size > 3 * 1024 * 1024) return { error: "The attachment must be 3 MB or smaller." };
  const filename = file.name.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || "attachment";
  const lower = filename.toLowerCase();
  const contentType = lower.endsWith(".pdf") ? "application/pdf" : lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".gif") ? "image/gif" : lower.endsWith(".jpg") || lower.endsWith(".jpeg") ? "image/jpeg" : "";
  if (!contentType) return { error: "Attach a PDF or an image." };
  return [{ filename, content: new Uint8Array(await file.arrayBuffer()), contentType }];
}

export async function sendCadenceNowAction(formData: FormData) {
  const name = await actor();
  const id = String(formData.get("id") ?? "").trim();
  const audienceRaw = String(formData.get("audience") ?? "");
  if (audienceRaw !== "supplier" && audienceRaw !== "buyer") return { ok: false as const, message: "Choose the supplier or the buyer." };
  const subject = String(formData.get("subject") ?? "");
  const body = String(formData.get("body") ?? "");
  const cc = formData.getAll("cc").flatMap((value) => String(value).split(/[,;\s]+/)).map((value) => value.trim()).filter(Boolean);
  const prepared = await attachmentOf(formData.get("file"));
  if (prepared && "error" in prepared) return { ok: false as const, message: prepared.error };
  const result = await sendCadenceNow(id, audienceRaw, name, { subject, body, cc, attachments: prepared });
  if ("error" in result) return { ok: false as const, message: result.error };
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true as const };
}
