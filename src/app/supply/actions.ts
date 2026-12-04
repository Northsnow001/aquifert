"use server";

import { acceptSupplierUpload, findIntake } from "@/lib/desk-hitl/supplier-intake-store";
import { SLOT_TEMPLATE } from "@/lib/desk-hitl/supplier-intake";

export async function submitSupplierForm(formData: FormData): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const token = String(formData.get("token") || "");
  const found = await findIntake(token);
  if (!found) return { ok: false, message: "This link is no longer active." };
  const slots = found.kind === "quality" ? (["coa", "tds", "photos"] as const) : (["firm_offer"] as const);
  let saved = 0;
  for (const slot of slots) {
    const file = formData.get(slot);
    if (!(file instanceof File) || file.size === 0) continue;
    const fields = SLOT_TEMPLATE[slot].map((label) => ({ label, value: String(formData.get(`${slot}:${label}`) || "") }));
    const result = await acceptSupplierUpload({
      token,
      slot,
      filename: file.name || `${slot}.pdf`,
      contentType: (file.type || "").toLowerCase(),
      bytes: new Uint8Array(await file.arrayBuffer()),
      fields,
      note: String(formData.get(`${slot}:note`) || ""),
    });
    if ("error" in result) return { ok: false, message: result.error };
    saved += 1;
  }
  if (saved === 0) return { ok: false, message: "Add at least one file. You can come back to this same link for the others." };
  return { ok: true, message: "Received. Thank you. This link stays open if another document is still to come." };
}
