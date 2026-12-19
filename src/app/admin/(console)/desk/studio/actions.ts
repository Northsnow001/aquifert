"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { askStudio, replyWithoutFile, saveStudioIntoSystem, startStudioFromDeal, startStudioSample, startStudioSession, studioKindOf } from "@/lib/document-studio/session";
import { getSession } from "@/lib/session";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

function refresh(id?: string) {
  revalidatePath("/admin/desk/studio");
  if (id) revalidatePath(`/admin/desk/studio/${id}`);
}

export async function startStudioUploadAction(form: FormData): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  await requireAdmin();
  const kind = studioKindOf(String(form.get("kind") ?? ""));
  const file = form.get("file");
  const instruction = String(form.get("instruction") ?? "").trim();
  if (!kind) return { ok: false, message: "Choose the document type first." };
  if (!(file instanceof File) || file.size <= 0) {
    if (instruction) {
      try {
        return { ok: false, message: await replyWithoutFile(instruction) };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : "Document Studio could not answer." };
      }
    }
    return { ok: false, message: "Attach a supplier document." };
  }
  try {
    const session = await startStudioSession({
      kind,
      filename: file.name || `supplier-${kind}.pdf`,
      contentType: file.type || "application/pdf",
      bytes: Buffer.from(await file.arrayBuffer()),
      instruction,
    });
    refresh(session.id);
    return { ok: true, id: session.id };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not convert that document." };
  }
}

export async function startStudioSampleAction(kind: string): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  await requireAdmin();
  const studioKind = studioKindOf(kind);
  if (!studioKind) return { ok: false, message: "Choose a sample." };
  try {
    const session = await startStudioSample(studioKind);
    refresh(session.id);
    return { ok: true, id: session.id };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not convert the sample." };
  }
}

export async function sendToDocumentStudioAction(input: { dealId: string; offerId: string; slot: "coa" | "tds" }): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  await requireAdmin();
  if (input.slot !== "coa" && input.slot !== "tds") return { ok: false, message: "Send a COA or a TDS." };
  try {
    const session = await startStudioFromDeal(input);
    refresh(session.id);
    return { ok: true, id: session.id };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not send that file to Document Studio." };
  }
}

export async function askStudioAction(input: { id: string; instruction: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  try {
    await askStudio(input.id, input.instruction);
    refresh(input.id);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not update that document." };
  }
}

export async function saveStudioAction(id: string): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const user = await requireAdmin();
  try {
    await saveStudioIntoSystem(id, user.name || user.email);
    refresh(id);
    return { ok: true, message: "Saved into the Aquifert system." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not save that document." };
  }
}
