import "server-only";

import { putLibraryFile, safeFileName } from "@/lib/data/files";
import type { DeskReplyFile } from "@/lib/desk-hitl/types";

const MAX_BYTES = 2.5 * 1024 * 1024;
const MAX_FILES = 4;

function contentTypeFor(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
  if (lower.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".txt")) return "text/plain";
  return "";
}

function asList(raw: unknown) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") return [raw];
  return [];
}

/** Stores reply attachments and returns the names the desk can download. Oversized or unknown files are skipped. */
export async function storeReplyFiles(ownerId: string, raw: unknown): Promise<DeskReplyFile[]> {
  const saved: DeskReplyFile[] = [];
  const owner = ownerId.replace(/[^\w.-]+/g, "_").slice(0, 40) || "reply";
  for (const item of asList(raw).slice(0, MAX_FILES)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const filename = safeFileName(String(row.filename ?? row.name ?? "attachment"), "attachment");
    const contentType = contentTypeFor(filename);
    if (!contentType) continue;
    const encoded = String(row.content ?? row.data ?? row.base64 ?? "").replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
    if (!encoded) continue;
    const bytes = new Uint8Array(Buffer.from(encoded, "base64"));
    if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) continue;
    const id = `reply-${owner}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await putLibraryFile(id, filename, bytes, contentType);
      saved.push({ id, filename, contentType });
    } catch (error) {
      console.error("[reply-file]", error);
    }
  }
  return saved;
}
