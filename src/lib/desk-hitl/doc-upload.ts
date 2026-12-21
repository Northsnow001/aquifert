import "server-only";

import { randomBytes } from "node:crypto";
import { putLibraryFile } from "@/lib/data/files";
import { getRecord, listRecords, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import type { DeskDeal, DeskDocUpload, DeskManualFile } from "@/lib/desk-hitl/types";

export function uploadOrigin() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://aquifert.com").replace(/\/$/, "");
}

export function uploadUrl(token: string) {
  return `${uploadOrigin()}/upload/${token}`;
}

export function attachUploadLink(deal: DeskDeal, input: { docId: string; title: string; party: "buyer" | "supplier"; email: string }) {
  const current = deal.docUploads?.find((item) => item.docId === input.docId && item.party === input.party);
  const link: DeskDocUpload = {
    token: current?.token ?? randomBytes(18).toString("base64url"),
    docId: input.docId,
    title: input.title,
    party: input.party,
    email: input.email,
    createdAt: current?.createdAt ?? new Date().toISOString(),
  };
  const docUploads = [link, ...(deal.docUploads ?? []).filter((item) => item.token !== link.token)];
  return { deal: { ...deal, docUploads }, link, url: uploadUrl(link.token) };
}

export function uploadMail(title: string, url: string) {
  const safeTitle = title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const text = `Upload the document on this page:\n${url}`;
  const html = `<p style="font-family:'Segoe UI',sans-serif;font-size:11pt;">Upload the ${safeTitle} on this page. The file is added to the trade.</p><p style="margin:16px 0;"><a href="${url}" style="display:inline-block;background:#178F6B;color:#ffffff;font-family:'Segoe UI',sans-serif;font-size:14px;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;">Upload ${safeTitle}</a></p><p style="font-family:'Segoe UI',sans-serif;font-size:11pt;">${url}</p>`;
  return { text, html };
}

export async function findDocUpload(token: string) {
  const key = token.trim();
  if (!key) return null;
  const deals = await listRecords(DESK_DEALS);
  for (const deal of deals) {
    const link = deal.docUploads?.find((item) => item.token === key);
    if (link) return { deal, link };
  }
  return null;
}

function contentTypeFor(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

export async function saveDocUpload(token: string, file: File): Promise<{ ok: true; title: string; dealId: string } | { error: string }> {
  const found = await findDocUpload(token);
  if (!found) return { error: "This upload page is not active. Ask the desk to send it again." };
  if (!(file instanceof File) || file.size <= 0) return { error: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { error: "The file must be 4 MB or smaller." };
  const filename = file.name.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || "document";
  const contentType = contentTypeFor(filename);
  if (!contentType) return { error: "Upload a PDF or an image." };
  const fresh = (await getRecord(DESK_DEALS, found.deal.id)) ?? found.deal;
  const link = fresh.docUploads?.find((item) => item.token === found.link.token) ?? found.link;
  const { keepManualVersion } = await import("@/lib/trade-execution/sop-versions");
  const kept = await keepManualVersion(fresh, link.docId);
  const fileId = `manual-${fresh.id}-${link.docId.replace(/[^\w.-]+/g, "_").slice(0, 80)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  await putLibraryFile(fileId, filename, bytes, contentType);
  const uploaded: DeskManualFile = { docId: link.docId, fileId, filename, contentType, uploadedAt: new Date().toISOString() };
  const who = link.party === "buyer" ? "buyer" : "supplier";
  const next: DeskDeal = {
    ...kept,
    updatedAt: uploaded.uploadedAt,
    manualFiles: [uploaded, ...(kept.manualFiles ?? []).filter((item) => item.docId !== link.docId)],
    messages: [...fresh.messages, { id: `msg-${Date.now().toString(36)}`, at: uploaded.uploadedAt, from: "system", channel: "email", text: `The ${who} uploaded ${link.title} (${filename}). It is on the document row.` }],
  };
  await putRecords(DESK_DEALS, [next]);
  return { ok: true, title: link.title, dealId: fresh.id };
}
