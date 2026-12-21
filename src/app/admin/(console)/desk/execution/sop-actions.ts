"use server";

import { revalidatePath } from "next/cache";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import {
  confirmGenerated,
  editBuyerPrice,
  kycFor,
  logPayment,
  markStudio,
  recordDocCheck,
  recordSupplierKyc,
  saveLcWording,
  saveSopRecord,
  sendSopMail,
  setSopStep,
  uploadSopFile,
} from "@/lib/trade-execution/sop-store";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import type { ExecutionSop, SopStatus } from "@/lib/trade-execution/sop";

async function admin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return null;
  return user;
}

function refresh(id: string) {
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/execution");
  revalidatePath(`/admin/desk/${id}`);
  revalidatePath(`/admin/desk/execution/${id}`);
  revalidatePath("/hub/trade");
}

function denied() {
  return { ok: false as const, message: "Sign in as an admin." };
}

export async function setSopStepAction(input: { id: string; step: number; status: SopStatus; reason: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await setSopStep({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The step was updated." };
}

export async function recordSupplierKycAction(input: { id: string; note: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await recordSupplierKyc({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "Supplier KYC was recorded on this trade." };
}

export async function recordDocCheckAction(input: { id: string; docId: string; result: "match" | "mismatch" | "override"; note: string; originals?: boolean }) {
  const user = await admin();
  if (!user) return denied();
  const result = await recordDocCheck({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The check was recorded." };
}

export async function confirmGeneratedAction(input: { id: string; docId: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await confirmGenerated({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The calculated document was confirmed." };
}

export async function editBuyerPriceAction(input: { id: string; price: number; reason: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await editBuyerPrice({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The buyer price was edited. Confirm the documents again before sending." };
}

export async function logPaymentAction(input: { id: string; kind: "buyer_funds" | "supplier_deposit" | "buyer_balance"; amount: number; currency: string; payer: string; payee: string; paidOn: string; reference: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await logPayment({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The payment was logged. This records a payment made outside Aquifert." };
}

export async function saveLcWordingAction(input: { id: string; applies: boolean; text: string; reason: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await saveLcWording({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The LC wording was stored exactly as entered." };
}

export async function saveSopRecordAction(input: { id: string; patch: Record<string, unknown>; what: string; detail: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await saveSopRecord({ id: input.id, actor: user.email, patch: input.patch as Partial<ExecutionSop>, what: input.what, detail: input.detail });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "Saved." };
}

export async function sendSopMailAction(input: { id: string; docId: string; party: "buyer" | "supplier"; kind: "request" | "send"; to: string; subject: string; body: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await sendSopMail({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error, draft: "draft" in result ? result.draft : undefined };
  refresh(input.id);
  return { ok: true as const, message: input.kind === "request" ? "The request was sent and logged on this trade." : "The document was sent and logged on this trade." };
}

export async function markStudioAction(input: { id: string; docId: string }) {
  const user = await admin();
  if (!user) return denied();
  const result = await markStudio({ ...input, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(input.id);
  return { ok: true as const, message: "The supplier original was sent to Document Studio.", studioId: result.studioId };
}

export async function uploadSopFileAction(form: FormData) {
  const user = await admin();
  if (!user) return denied();
  const id = String(form.get("id") ?? "").trim();
  const docId = String(form.get("docId") ?? "").trim();
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false as const, message: "Choose a file." };
  const result = await uploadSopFile({ id, docId, file, actor: user.email });
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(id);
  return { ok: true as const, message: "The file is on the checklist row." };
}

export async function loadSopKycAction(id: string) {
  const user = await admin();
  if (!user) return denied();
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  return { ok: true as const, kyc: await kycFor(deal) };
}
