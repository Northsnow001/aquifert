"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { readLibraryFile } from "@/lib/data/files";
import { readStudioPdf } from "@/lib/document-studio/session";
import { getStudioSession } from "@/lib/document-studio/store";
import { startStudioSession } from "@/lib/document-studio/session";
import {
  acceptFirmOffer,
  addDocument,
  confirmPrepayment,
  flagDocument,
  markStudioSaved,
  recordSigningCheck,
  refreshComparison,
  regenerateSummary,
  removeDocument,
  saveComparisonEdits,
  sendDocuments,
  adminUpload,
  ensurePartyDocuments,
  sendRequest,
  sendSummary,
  setCurrentVersion,
  setVisibility,
  uploadSignedSupplierContract,
  verifyDocument,
  withdrawFirmOffer,
} from "@/lib/trade-book/service";
import { seedTradeBook, type SeedStage } from "@/lib/trade-book/seed";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import type { Party, TermFields } from "@/lib/trade-book/types";

async function actor() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user.name || user.email || "Trade desk";
}

function refresh(ref: string) {
  revalidatePath("/admin/desk/execution");
  revalidatePath(`/admin/desk/execution/${ref}`);
  revalidatePath(`/admin/desk/negotiation/${ref}`);
}

export async function acceptOfferAction(ref: string) {
  const who = await actor();
  try {
    await acceptFirmOffer(ref, who);
    refresh(ref);
    return { ok: true as const, href: `/admin/desk/execution/${encodeURIComponent(ref)}` };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The firm offer could not be accepted." };
  }
}

export async function withdrawOfferAction(ref: string) {
  const who = await actor();
  try {
    await withdrawFirmOffer(ref, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The firm offer could not be withdrawn." };
  }
}

export async function addDocumentAction(formData: FormData) {
  const who = await actor();
  const ref = String(formData.get("ref") ?? "");
  const file = formData.get("file");
  try {
    const uploaded = file instanceof File && file.size ? { name: file.name, mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()) } : undefined;
    const created = await addDocument({
      ref,
      type: String(formData.get("type") ?? "custom"),
      name: String(formData.get("name") ?? ""),
      counterparty: formData.get("counterparty") === "supplier" ? "supplier" : "buyer",
      source: formData.get("source") === "upload" ? "upload" : "request",
      actor: who,
      file: uploaded,
    });
    refresh(ref);
    return { ok: true as const, ...created };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The document could not be added." };
  }
}

export async function visibilityAction(documentId: string, visible: boolean, ref: string) {
  const who = await actor();
  try {
    const message = await setVisibility(documentId, visible, who);
    refresh(ref);
    return { ok: true as const, message };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The visibility could not be saved." };
  }
}

export async function removeDocumentAction(documentId: string, ref: string) {
  const who = await actor();
  await removeDocument(documentId, who);
  refresh(ref);
  return { ok: true as const };
}

export async function sendRequestAction(input: { ref: string; party: Party; documentIds: string[]; to: string; cc: string; subject: string; body: string; includeUploadLink: boolean }) {
  const who = await actor();
  try {
    const result = await sendRequest({ ...input, actor: who });
    refresh(input.ref);
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The request could not be sent." };
  }
}

export async function prepareRequestAction(ref: string, party: Party) {
  const who = await actor();
  try {
    await ensurePartyDocuments(ref, party, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The request could not be prepared." };
  }
}

export async function adminUploadAction(formData: FormData) {
  const who = await actor();
  const ref = String(formData.get("ref") ?? "");
  const documentId = String(formData.get("documentId") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false as const, message: "Choose the file to upload." };
  try {
    await adminUpload({ documentId, name: file.name, mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()), actor: who });
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The file could not be uploaded." };
  }
}

export async function compareAction(documentId: string) {
  await actor();
  await refreshComparison(documentId);
  return { ok: true as const };
}

export async function saveEditsAction(documentId: string, edits: TermFields, ref: string) {
  const who = await actor();
  try {
    await saveComparisonEdits(documentId, edits, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The edits could not be saved." };
  }
}

export async function flagAction(documentId: string, note: string, ref: string) {
  const who = await actor();
  await flagDocument(documentId, note, who);
  refresh(ref);
  return { ok: true as const };
}

export async function verifyAction(documentId: string, note: string, ref: string) {
  const who = await actor();
  try {
    await verifyDocument(documentId, note, who);
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The document could not be verified." };
  }
}

export async function setCurrentAction(documentId: string, versionId: string, ref: string) {
  const who = await actor();
  await setCurrentVersion(documentId, versionId, who);
  refresh(ref);
  return { ok: true as const };
}

export async function sendDocumentsAction(input: { ref: string; party: Party; versionIds: string[]; to: string; cc: string; subject: string; body: string; signedCopy: boolean; buttonText: string; rawAcknowledged: boolean }) {
  const who = await actor();
  try {
    const result = await sendDocuments({ ...input, actor: who });
    refresh(input.ref);
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The documents could not be sent." };
  }
}

export async function signingCheckAction(ref: string, reason: string) {
  const who = await actor();
  try {
    const result = await recordSigningCheck(ref, reason, who);
    refresh(ref);
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The signing check could not be saved." };
  }
}

export async function prepaymentAction(ref: string, amount: number) {
  const who = await actor();
  await confirmPrepayment(ref, amount, who);
  refresh(ref);
  return { ok: true as const };
}

export async function signedContractAction(formData: FormData) {
  const who = await actor();
  const ref = String(formData.get("ref") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false as const, message: "Upload the signed contract." };
  try {
    await uploadSignedSupplierContract({
      ref,
      name: file.name,
      mime: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
      signer: String(formData.get("signer") ?? who),
      signedOn: String(formData.get("signedOn") ?? ""),
      initialled: formData.get("initialled") === "yes",
      actor: who,
    });
    refresh(ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The signed contract could not be stored." };
  }
}

export async function regenerateSummaryAction(ref: string) {
  await actor();
  await regenerateSummary(ref);
  refresh(ref);
  return { ok: true as const };
}

export async function sendSummaryAction(input: { ref: string; to: string; subject: string; body: string; publish: boolean }) {
  const who = await actor();
  try {
    await sendSummary({ ...input, actor: who });
    refresh(input.ref);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The summary could not be sent." };
  }
}

export async function openStudioAction(documentId: string, ref: string) {
  await actor();
  const book = await readTradeBook();
  const doc = book.documents.find((item) => item.id === documentId);
  const version = book.versions.find((item) => item.id === doc?.currentOriginalVersionId);
  if (!doc || !version) return { ok: false as const, message: "There is no original file to convert." };
  const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
  if (!bytes) return { ok: false as const, message: "The original file is missing." };
  const kind = doc.type === "coa" || doc.type === "tds" || doc.type === "purchase_contract" || doc.type === "purchase_order" || doc.type === "documentary_instructions" || doc.type === "packing_list" ? doc.type : "other";
  try {
    const session = await startStudioSession({
      kind,
      otherName: doc.name,
      filename: version.fileName,
      contentType: version.mime,
      bytes: Buffer.from(bytes),
      dealId: ref,
      docId: doc.id,
    });
    const query = new URLSearchParams({ tradeRef: ref, documentId: doc.id, sourceVersionId: version.id, returnTo: `/admin/desk/execution/${ref}` });
    return { ok: true as const, href: `/admin/desk/studio/${session.id}?${query.toString()}` };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "Document Studio could not open that file." };
  }
}

export async function saveStudioToTradeAction(input: { sessionId: string; version: number; documentId: string; sourceVersionId: string; ref: string }) {
  const who = await actor();
  const session = await getStudioSession(input.sessionId);
  if (!session) return { ok: false as const, message: "That conversion was not found." };
  const pdf = await readStudioPdf(session, input.version);
  if (!pdf) return { ok: false as const, message: "The Aquifert PDF could not be built." };
  try {
    const saved = await markStudioSaved({ documentId: input.documentId, bytes: pdf, fileName: `Aquifert_${session.filename}`, actor: who, sourceVersionId: input.sourceVersionId });
    refresh(input.ref);
    return { ok: true as const, version: saved.version };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "The Aquifert copy could not be saved to the trade." };
  }
}

export async function seedStageAction(stage: SeedStage) {
  await actor();
  if (process.env.VERCEL) return { ok: false as const, message: "Demo trades are seeded on a local machine only." };
  await seedTradeBook(stage);
  revalidatePath("/admin/desk/execution");
  return { ok: true as const };
}

export async function tradeBookHas(ref: string) {
  const book = await readTradeBook();
  return Boolean(tradeByRef(book, ref));
}
