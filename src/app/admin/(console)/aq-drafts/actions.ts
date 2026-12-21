"use server";

import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { discardDraft, listDraftVersions, markDraftPublished, readDraft, restoreDraftVersion, saveDraft } from "@/lib/aq-view-drafts/store";
import type { DraftKind } from "@/lib/aq-view-drafts/rules";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

const KINDS: DraftKind[] = ["analysis", "telex", "hedge", "briefing"];

function kindOf(value: string): DraftKind | null {
  return KINDS.includes(value as DraftKind) ? (value as DraftKind) : null;
}

export async function loadAqDraftAction(kind: string, itemId: string) {
  const user = await requireAdmin();
  const parsed = kindOf(kind);
  if (!parsed) return { ok: false as const, error: "Unknown draft." };
  const draft = await readDraft(user.id, parsed, itemId || "new");
  const versions = await listDraftVersions(user.id, parsed, itemId || "new");
  return { ok: true as const, draft, versions };
}

export async function saveAqDraftAction(input: { kind: string; itemId: string; state: Record<string, unknown>; baseVersion: number; force?: boolean }) {
  const user = await requireAdmin();
  const parsed = kindOf(input.kind);
  if (!parsed) return { ok: false as const, error: "Unknown draft." };
  try {
    const result = await saveDraft({
      userId: user.id,
      author: user.name || user.email,
      kind: parsed,
      itemId: input.itemId || "new",
      state: input.state,
      baseVersion: input.baseVersion,
      force: input.force,
    });
    if (!result.ok) return { ok: false as const, conflict: result.conflict };
    return { ok: true as const, draft: result.draft };

  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the draft." };
  }
}

export async function restoreAqDraftAction(kind: string, itemId: string, version: number) {
  const user = await requireAdmin();
  const parsed = kindOf(kind);
  if (!parsed) return { ok: false as const, error: "Unknown draft." };
  const draft = await restoreDraftVersion(user.id, parsed, itemId || "new", version, user.name || user.email);
  if (!draft) return { ok: false as const, error: "That draft version was not found." };
  return { ok: true as const, draft };
}

export async function discardAqDraftAction(kind: string, itemId: string) {
  const user = await requireAdmin();
  const parsed = kindOf(kind);
  if (!parsed) return { ok: false as const, error: "Unknown draft." };
  await discardDraft(user.id, parsed, itemId || "new");
  return { ok: true as const };
}

export async function publishAqDraftAction(kind: string, itemId: string) {
  const user = await requireAdmin();
  const parsed = kindOf(kind);
  if (!parsed) return { ok: false as const, error: "Unknown draft." };
  await markDraftPublished(user.id, parsed, itemId || "new");
  return { ok: true as const };
}
