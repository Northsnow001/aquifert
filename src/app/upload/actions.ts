"use server";

import { revalidatePath } from "next/cache";
import { saveDocUpload } from "@/lib/desk-hitl/doc-upload";

export async function submitDocUploadAction(formData: FormData): Promise<{ ok: true; title: string } | { ok: false; message: string }> {
  const token = String(formData.get("token") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, message: "Choose a file." };
  const saved = await saveDocUpload(token, file);
  if ("error" in saved) return { ok: false, message: saved.error };
  revalidatePath(`/admin/desk/${saved.dealId}`);
  return { ok: true, title: saved.title };
}
