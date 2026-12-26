"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { addMilestone, advanceMockTrack, approveBuyerDraft, cancelCargoMessage, fileCargoAttachment, reachMilestone, recordSupplierReply, runDueCargo, saveCadence, saveCargoMessage, sendCargoMessage, startCargo } from "@/lib/trade-book/cargo-service";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import type { BookMilestone } from "@/lib/trade-book/types";

async function actor() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user.name || user.email || "Trade desk";
}

function refresh(ref: string) {
  revalidatePath("/admin/desk/execution");
  revalidatePath(`/admin/desk/execution/${ref}`);
  revalidatePath(`/admin/desk/execution/${ref}/cargo`);
  revalidatePath(`/admin/desk/execution/${ref}/cargo/setup`);
}

export async function startCargoAction(ref: string) {
  const who = await actor();
  try {
    await startCargo(ref, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The trade could not be moved." };
  }
}

export async function saveCadenceAction(input: { ref: string; milestones: Pick<BookMilestone, "id" | "supplierEnabled" | "supplierTrigger" | "supplierSendAt" | "buyerEnabled" | "buyerTrigger" | "buyerSendAt">[]; chaseAfterDays: number; chaseMax: number; requireBuyerApproval: boolean }) {
  const who = await actor();
  try {
    await saveCadence({ ...input, actor: who });
    refresh(input.ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The cadence could not be saved." };
  }
}

export async function addMilestoneAction(ref: string, name: string) {
  const who = await actor();
  try {
    await addMilestone(ref, name, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The milestone could not be added." };
  }
}

export async function saveCargoMessageAction(formData: FormData) {
  const who = await actor();
  const ref = String(formData.get("ref") ?? "");
  const uploads = formData.getAll("file").filter((item): item is File => item instanceof File && item.size > 0);
  try {
    const id = await saveCargoMessage({
      ref,
      messageId: String(formData.get("messageId") ?? "") || undefined,
      milestoneId: String(formData.get("milestoneId") ?? ""),
      audience: formData.get("audience") === "buyer" ? "buyer" : "supplier",
      to: String(formData.get("to") ?? ""),
      cc: String(formData.get("cc") ?? ""),
      subject: String(formData.get("subject") ?? ""),
      body: String(formData.get("body") ?? ""),
      when: formData.get("when") === "schedule" ? "schedule" : formData.get("when") === "draft" ? "draft" : "now",
      scheduledFor: String(formData.get("scheduledFor") ?? ""),
      postToPortal: formData.get("postToPortal") === "yes",
      saveTemplate: formData.get("saveTemplate") === "yes",
      chase: formData.get("chase") !== "no",
      versionIds: String(formData.get("versionIds") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      uploads: await Promise.all(uploads.map(async (file) => ({ name: file.name, mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }))),
      actor: who,
    });
    refresh(ref);
    return { ok: true as const, id };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The message could not be saved." };
  }
}

export async function approveBuyerDraftAction(input: { messageId: string; ref: string; to: string; subject: string; body: string; postToPortal: boolean }) {
  const who = await actor();
  try {
    await approveBuyerDraft({ ...input, actor: who });
    refresh(input.ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The buyer update could not be sent." };
  }
}

export async function sendCargoMessageAction(messageId: string, ref: string) {
  const who = await actor();
  try {
    await sendCargoMessage(messageId, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The message could not be sent." };
  }
}

export async function cancelCargoMessageAction(messageId: string, ref: string) {
  const who = await actor();
  try {
    await cancelCargoMessage(messageId, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The message could not be cancelled." };
  }
}

export async function recordReplyAction(formData: FormData) {
  await actor();
  const ref = String(formData.get("ref") ?? "");
  const files = formData.getAll("file").filter((item): item is File => item instanceof File && item.size > 0);
  try {
    const result = await recordSupplierReply({
      ref,
      milestoneId: String(formData.get("milestoneId") ?? ""),
      body: String(formData.get("body") ?? ""),
      from: String(formData.get("from") ?? ""),
      attachments: await Promise.all(files.map(async (file) => ({ name: file.name, mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }))),
    });
    if (result.draftId && !result.holdForApproval) await sendCargoMessage(result.draftId, "System");
    refresh(ref);
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The reply could not be recorded." };
  }
}

export async function fileAttachmentAction(messageId: string, attachmentId: string, documentName: string, ref: string) {
  const who = await actor();
  try {
    await fileCargoAttachment({ messageId, attachmentId, documentName, actor: who });
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The file could not be filed." };
  }
}

export async function advanceTrackAction(ref: string) {
  const who = await actor();
  try {
    await runDueCargo();
    await advanceMockTrack(ref, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The vessel position could not be updated." };
  }
}

export async function dischargeAction(ref: string, outturnMt: number) {
  const who = await actor();
  try {
    const book = await readTradeBook();
    const trade = tradeByRef(book, ref);
    const milestone = book.milestones.find((row) => row.tradeId === trade?.id && row.key === "discharge");
    if (!milestone) return { ok: false as const, message: "The discharge milestone is not on this trade." };
    await reachMilestone(ref, milestone.id, "admin", who, outturnMt);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "Discharge could not be recorded." };
  }
}
