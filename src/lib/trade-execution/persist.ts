import "server-only";

import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { assertLocalAllowed, dataClient, isMissingTable } from "@/lib/data/db";

export type StageRow = { deal_id: string; stage: "close_trade" | "trade_execution"; accepted_at: string | null; accepted_by: string | null };
export type TrackerRow = { id: string; deal_id: string; step: number; at: string; note: string | null; moved_by: string | null };
export type VisibilityRow = { id: string; deal_id: string; doc_id: string; visible: boolean; changed_by: string | null; changed_at: string };
export type CertificateTypeName = "COA" | "COO" | "TDS" | "FINAL_COA" | "FINAL_TDS";
export type CertificateRow = { id: string; deal_id: string; cert_type: CertificateTypeName; state: string; original_path: string | null; extracted: unknown; rules: unknown; copy_path: string | null; approved_by: string | null; approved_at: string | null };
export type AuditRow = { id: string; deal_id: string; stage: string | null; area: string | null; at: string; channel: string | null; actor: string | null; what: string; detail: string | null };
export type SummaryRow = { id: string; deal_id: string; version: "interim" | "final"; generated_at: string; storage_path: string | null };
export type SendRow = { id: string; deal_id: string; recipient: "buyer" | "supplier"; to_email: string | null; subject: string | null; body: string | null; document_ids: string[]; mode: string; scheduled_at: string | null; status: string; attempts: number; last_error: string | null; idempotency_key: string | null };

type Bundle = {
  stages: StageRow[];
  events: TrackerRow[];
  visibility: VisibilityRow[];
  certificates: CertificateRow[];
  audits: AuditRow[];
  summaries: SummaryRow[];
  sends: SendRow[];
};

const empty = (): Bundle => ({ stages: [], events: [], visibility: [], certificates: [], audits: [], summaries: [], sends: [] });
const filePath = () => path.join(process.cwd(), "data", "trade-execution.json");

async function readLocal(): Promise<Bundle> {
  try {
    const raw = await readFile(filePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<Bundle>;
    return { ...empty(), ...parsed };
  } catch {
    return empty();
  }
}

async function writeLocal(bundle: Bundle) {
  assertLocalAllowed();
  await mkdir(path.dirname(filePath()), { recursive: true });
  await writeFile(filePath(), JSON.stringify(bundle, null, 2));
}

async function remoteAvailable() {
  const db = dataClient();
  if (!db) return null;
  const probe = await db.from("trade_stages").select("deal_id").limit(1);
  if (probe.error && isMissingTable(probe.error)) return null;
  if (probe.error) {
    console.error("[trade-execution] read stages", probe.error.code ?? "", probe.error.message);
    return null;
  }
  return db;
}

export async function loadBundle(): Promise<Bundle> {
  const db = await remoteAvailable();
  if (!db) return readLocal();
  const [stages, events, visibility, certificates, audits, summaries, sends] = await Promise.all([
    db.from("trade_stages").select("*"),
    db.from("trade_tracker_events").select("*"),
    db.from("trade_doc_visibility").select("*"),
    db.from("trade_certificates").select("*"),
    db.from("trade_audit_events").select("*"),
    db.from("trade_summaries").select("*"),
    db.from("trade_doc_sends").select("*"),
  ]);
  const failed = [stages, events, visibility, certificates, audits, summaries, sends].find((result) => result.error);
  if (failed?.error) {
    console.error("[trade-execution] load", failed.error.message);
    return readLocal();
  }
  return {
    stages: (stages.data ?? []) as StageRow[],
    events: (events.data ?? []) as TrackerRow[],
    visibility: (visibility.data ?? []) as VisibilityRow[],
    certificates: (certificates.data ?? []) as CertificateRow[],
    audits: (audits.data ?? []) as AuditRow[],
    summaries: (summaries.data ?? []) as SummaryRow[],
    sends: (sends.data ?? []) as SendRow[],
  };
}

export async function saveBundle(bundle: Bundle) {
  const db = await remoteAvailable();
  if (!db) {
    try {
      await writeLocal(bundle);
      return true;
    } catch (error) {
      console.error("[trade-execution] local save", error instanceof Error ? error.message : error);
      return false;
    }
  }
  const tables: [string, unknown[]][] = [
    ["trade_stages", bundle.stages],
    ["trade_tracker_events", bundle.events],
    ["trade_doc_visibility", bundle.visibility],
    ["trade_certificates", bundle.certificates],
    ["trade_audit_events", bundle.audits],
    ["trade_summaries", bundle.summaries],
    ["trade_doc_sends", bundle.sends],
  ];
  let saved = true;
  for (const [table, rows] of tables) {
    if (!rows.length) continue;
    const { error } = await db.from(table).upsert(rows);
    if (error) {
      saved = false;
      console.error(`[trade-execution] save ${table}`, error.message);
    }
  }
  return saved;
}
