"use server";

import { revalidatePath } from "next/cache";
import { putLibraryFile } from "@/lib/data/files";
import { getRecord, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { acceptIntoExecution } from "@/lib/trade-execution/service";
import { tradeFlags } from "@/lib/trade-execution/flags";

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";

export async function acceptQuoteAction(id: string) {
  if (!tradeFlags().buyerTrades) return { ok: false as const, message: "Trades are not open." };
  const user = await getSession();
  if (!user || !isAdminUser(user)) return { ok: false as const, message: "Sign in to accept this firm offer." };
  const deal = await getDeskDeal(id);
  if (!deal || mail(deal.buyerEmail) !== mail(user.email)) return { ok: false as const, message: "That trade was not found." };
  if (deal.firmOffer?.status !== "sent") return { ok: false as const, message: "There is no firm offer waiting for you." };
  const result = await acceptIntoExecution(deal, user.email);
  if ("error" in result) return { ok: false as const, message: result.error };
  revalidatePath("/hub/trade");
  revalidatePath(`/hub/trade/${id}`);
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/execution");
  return { ok: true as const, message: "Firm offer accepted. Trade execution has started." };
}

async function ownDeal(id: string) {
  if (!tradeFlags().buyerTrades) return { error: "Trades are not open." };
  const user = await getSession();
  if (!user || !isAdminUser(user)) return { error: "Sign in to continue." };
  const deal = await getRecord(DESK_DEALS, id);
  if (!deal || mail(deal.buyerEmail) !== mail(user.email)) return { error: "That trade was not found." };
  return { user, deal };
}

async function note(deal: DeskDeal, text: string) {
  const next = { ...deal, updatedAt: new Date().toISOString(), messages: [...deal.messages, { id: `msg-${Date.now().toString(36)}`, at: new Date().toISOString(), from: "buyer" as const, channel: "app" as const, text }] };
  await putRecords(DESK_DEALS, [next]);
  revalidatePath("/hub/trade");
  revalidatePath(`/hub/trade/${deal.id}`);
  revalidatePath(`/admin/desk/${deal.id}`);
}

export async function askDeskAction(id: string, question: string) {
  const owned = await ownDeal(id);
  if ("error" in owned) return { ok: false as const, message: owned.error };
  const text = question.trim().slice(0, 1000);
  if (text.length < 3) return { ok: false as const, message: "Write the question first." };
  await note(owned.deal, `Question for the desk: ${text}`);
  return { ok: true as const, message: "The desk has your question." };
}

export async function declineQuoteAction(id: string, reason: string) {
  const owned = await ownDeal(id);
  if ("error" in owned) return { ok: false as const, message: owned.error };
  if (owned.deal.firmOffer?.status !== "sent") return { ok: false as const, message: "There is no firm offer waiting for you." };
  await note(owned.deal, `Buyer declined the firm offer. ${reason.trim().slice(0, 500)}`);
  return { ok: true as const, message: "The desk has your decline. This trade stays in Trade Negotiation." };
}

export async function buyerUploadAction(formData: FormData) {
  const id = String(formData.get("id") || "");
  const kind = String(formData.get("kind") || "");
  const owned = await ownDeal(id);
  if ("error" in owned) return { ok: false as const, message: owned.error };
  if (kind === "consignee") {
    const details = String(formData.get("details") || "").trim().slice(0, 500);
    if (details.length < 3) return { ok: false as const, message: "Add the consignee details." };
    await note(owned.deal, `Consignee details: ${details}`);
    return { ok: true as const, message: "Consignee details sent to the desk." };
  }
  if (kind !== "contract" && kind !== "sblc") return { ok: false as const, message: "Choose a document the desk asked for." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false as const, message: "Choose a file." };
  if (file.size > 10 * 1024 * 1024) return { ok: false as const, message: "That file is over 10 MB." };
  const name = file.name.replace(/[^\w.-]+/g, "-").slice(0, 80) || `${kind}.pdf`;
  await putLibraryFile(`buyer-upload-${id}-${kind}`, name, new Uint8Array(await file.arrayBuffer()), file.type || "application/octet-stream");
  await note(owned.deal, kind === "contract" ? "Buyer uploaded the signed contract." : "Buyer uploaded the SBLC copy.");
  return { ok: true as const, message: "Uploaded. The desk can see it on the trade." };
}
