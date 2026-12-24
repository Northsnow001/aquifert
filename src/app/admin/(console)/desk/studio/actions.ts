"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { askStudio, deleteStudioSession, listStudioTrades, replyWithoutFile, saveStudioIntoSystem, selectStudioVersion, startStudioFromDeal, startStudioSample, startStudioSession, studioKindOf } from "@/lib/document-studio/session";
import { keepStudioCorrection, publishStudioRules, saveStudioTestRules } from "@/lib/document-studio/setup-store";
import { convertStudioFile, SAMPLE_TEXT } from "@/lib/document-studio/convert";
import type { StudioSection, StudioSession } from "@/lib/document-studio/types";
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
  const otherName = String(form.get("otherName") ?? "").trim();
  if (!kind) return { ok: false, message: "Choose the document type first." };
  if (kind === "other" && !otherName) return { ok: false, message: "Name the other document." };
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
      otherName,
      filename: file.name || `supplier-${kind}.pdf`,
      contentType: file.type || "application/pdf",
      bytes: Buffer.from(new Uint8Array(await file.arrayBuffer())),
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

export async function askStudioAction(form: FormData): Promise<{ ok: true; session: StudioSession } | { ok: false; message: string }> {
  await requireAdmin();
  try {
    const file = form.get("file");
    const attachment =
      file instanceof File && file.size > 0
        ? {
            filename: file.name || "attached-document",
            contentType: file.type || "application/pdf",
            bytes: Buffer.from(new Uint8Array(await file.arrayBuffer())),
          }
        : undefined;
    const session = await askStudio(String(form.get("id") ?? ""), String(form.get("instruction") ?? ""), attachment);
    return { ok: true, session };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not update that document." };
  }
}

export async function deleteStudioAction(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  try {
    await deleteStudioSession(id);
    refresh(id);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not delete that conversion." };
  }
}

export async function selectStudioVersionAction(input: { id: string; version: number }): Promise<{ ok: true; session: StudioSession } | { ok: false; message: string }> {
  await requireAdmin();
  try {
    const session = await selectStudioVersion(input.id, input.version);
    return { ok: true, session };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not open that version." };
  }
}

export async function listStudioTradesAction(): Promise<{ ok: true; trades: Awaited<ReturnType<typeof listStudioTrades>> } | { ok: false; message: string }> {
  await requireAdmin();
  try {
    return { ok: true, trades: await listStudioTrades() };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not load the trades." };
  }
}

export async function saveStudioAction(input: {
  id: string;
  section: StudioSection;
  dealId: string;
  replace?: boolean;
  version?: number;
}): Promise<{ ok: true; message: string; href: string; session: StudioSession } | { ok: false; message: string; needsReplace?: boolean }> {
  const user = await requireAdmin();
  if (input.section !== "negotiation" && input.section !== "execution") return { ok: false, message: "Choose Trade Negotiation or Trade Execution." };
  if (!input.dealId.trim()) return { ok: false, message: "Choose the trade." };
  if (input.version != null && (!Number.isInteger(input.version) || input.version < 1)) return { ok: false, message: "Choose the version to send." };
  try {
    const saved = await saveStudioIntoSystem(input.id, user.name || user.email, input);
    refresh(input.id);
    if ("needsReplace" in saved && saved.needsReplace) return { ok: false, message: saved.message, needsReplace: true };
    revalidatePath(`/admin/desk/${input.dealId}`);
    revalidatePath(`/admin/desk/execution/${input.dealId}`);
    return { ok: true, message: saved.message, href: saved.href || `/admin/desk/${input.dealId}`, session: saved.session };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not save that document." };
  }
}

export async function saveStudioRulesAction(formData: FormData) {
  await requireAdmin();
  await saveStudioTestRules(String(formData.get("rules") ?? ""));
  revalidatePath("/admin/desk/studio/setup");
}

export async function publishStudioRulesAction(formData: FormData) {
  await requireAdmin();
  const rules = String(formData.get("rules") ?? "").trim();
  if (rules) await saveStudioTestRules(rules);
  await publishStudioRules();
  revalidatePath("/admin/desk/studio/setup");
  revalidatePath("/admin/desk/studio");
}

export async function keepStudioCorrectionAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await keepStudioCorrection(String(formData.get("rule") ?? ""));
  revalidatePath("/admin/desk/studio/setup");
  if (id) revalidatePath(`/admin/desk/studio/${id}`);
}

export async function tryStudioRulesAction(rules: string): Promise<{ ok: true; summary: string } | { ok: false; message: string }> {
  await requireAdmin();
  await saveStudioTestRules(rules);
  revalidatePath("/admin/desk/studio/setup");
  try {
    const { PDFDocument, StandardFonts } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    SAMPLE_TEXT.coa.split("\n").forEach((line, index) => page.drawText(line.slice(0, 90), { x: 48, y: 780 - index * 18, size: 12, font }));
    const converted = await convertStudioFile({
      kind: "coa",
      bytes: Buffer.from(await doc.save()),
      mimeType: "application/pdf",
      filename: "studio-rules-sample.pdf",
      instruction: "Convert this sample into an Aquifert version. Keep the figures from the sample.",
      rulesMode: "test",
    });
    return { ok: true, summary: converted.summary || converted.version.note };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The test conversion did not finish." };
  }
}
