"use server";

import { headers } from "next/headers";
import { submitUpload } from "@/lib/trade-book/service";
import { allowPublicHit } from "@/lib/trade-book/tokens";

export async function submitUploadAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const note = String(formData.get("note") ?? "");
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowPublicHit(`u:${ip}:${token.slice(0, 8)}`, 12)) return { ok: false as const, message: "Too many uploads just now. Try again in a minute." };
  const files: { documentId: string; name: string; mime: string; bytes: Uint8Array }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("file-") || !(value instanceof File) || !value.size) continue;
    files.push({ documentId: key.slice(5), name: value.name, mime: value.type, bytes: new Uint8Array(await value.arrayBuffer()) });
  }
  try {
    const result = await submitUpload(token, files, note);
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The documents could not be uploaded." };
  }
}
