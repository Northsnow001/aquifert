"use server";

import { acceptFinalUpload, acceptSupplierPhotos, acceptSupplierUpload, findIntake } from "@/lib/desk-hitl/supplier-intake-store";
import { FORM_SLOT_LABEL, resolveUploadType, SLOT_TEMPLATE, type FinalSlot } from "@/lib/desk-hitl/supplier-intake";

export async function submitSupplierForm(formData: FormData): Promise<{ ok: true; received: string[] } | { ok: false; message: string }> {
  const token = String(formData.get("token") || "");
  const found = await findIntake(token);
  if (!found) return { ok: false, message: "This link is no longer active." };
  const slots = found.kind === "quality" ? (["coa", "tds", "photos"] as const) : found.kind === "final_quality" ? (["final_coa", "final_tds"] as const) : (["firm_offer"] as const);
  const received: string[] = [];
  for (const slot of slots) {
    if (slot === "final_coa" || slot === "final_tds") {
      const files = formData.getAll(slot).filter((item): item is File => item instanceof File && item.size > 0);
      if (files.length === 0) continue;
      for (const file of files) {
        const fields = SLOT_TEMPLATE[slot].map((label) => ({ label, value: String(formData.get(`${slot}:${label}`) || "") }));
        const result = await acceptFinalUpload({
          token,
          slot: slot as FinalSlot,
          filename: file.name || `${slot}.pdf`,
          contentType: resolveUploadType(file.name || "", file.type || ""),
          bytes: new Uint8Array(await file.arrayBuffer()),
          fields,
          note: String(formData.get(`${slot}:note`) || ""),
        });
        if ("error" in result) return { ok: false, message: result.error };
      }
      received.push(FORM_SLOT_LABEL[slot]);
      continue;
    }
    const files = formData.getAll(slot).filter((item): item is File => item instanceof File && item.size > 0);
    if (files.length === 0) continue;
    if (slot === "photos") {
      const fields = SLOT_TEMPLATE.photos.map((label) => ({ label, value: String(formData.get(`photos:${label}`) || "") }));
      const result = await acceptSupplierPhotos({
        token,
        fields,
        note: String(formData.get("photos:note") || ""),
        files: await Promise.all(files.map(async (file) => ({
          filename: file.name || "photo.jpg",
          contentType: resolveUploadType(file.name || "", file.type || ""),
          bytes: new Uint8Array(await file.arrayBuffer()),
        }))),
      });
      if ("error" in result) return { ok: false, message: result.error };
      received.push(FORM_SLOT_LABEL.photos);
      continue;
    }
    for (const file of files) {
    const fields = SLOT_TEMPLATE[slot].map((label) => ({ label, value: String(formData.get(`${slot}:${label}`) || "") }));
    const result = await acceptSupplierUpload({
      token,
      slot,
      filename: file.name || `${slot}.pdf`,
      contentType: resolveUploadType(file.name || "", file.type || ""),
      bytes: new Uint8Array(await file.arrayBuffer()),
      fields,
      note: String(formData.get(`${slot}:note`) || ""),
    });
    if ("error" in result) return { ok: false, message: result.error };
    }
    received.push(FORM_SLOT_LABEL[slot]);
  }
  if (received.length === 0) return { ok: false, message: "Add at least one file. You can come back to this same link for the others." };
  return { ok: true, received };
}
