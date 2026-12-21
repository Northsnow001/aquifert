"use client";

import { useEffect, useRef, useState } from "react";
import { discardAqDraftAction, loadAqDraftAction, restoreAqDraftAction, saveAqDraftAction } from "@/app/admin/(console)/aq-drafts/actions";
import type { DraftKind, DraftRecord } from "@/lib/aq-view-drafts/rules";

type Status = "idle" | "saving" | "saved" | "unsaved" | "retrying";

function stamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function useAqDraft(input: {
  kind: DraftKind;
  itemId: string;
  publishedAt: string | null;
  state: Record<string, unknown>;
  apply: (state: Record<string, unknown>) => void;
  uploading?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [savedAt, setSavedAt] = useState("");
  const [offer, setOffer] = useState<DraftRecord | null>(null);
  const [conflict, setConflict] = useState<DraftRecord | null>(null);
  const [versions, setVersions] = useState<DraftRecord[]>([]);
  const version = useRef(0);
  const ready = useRef(false);
  const latest = useRef(input.state);
  latest.current = input.state;
  const bufferKey = `aq-draft:${input.kind}:${input.itemId || "new"}`;

  useEffect(() => {
    let cancelled = false;
    void loadAqDraftAction(input.kind, input.itemId || "new").then((result) => {
      if (cancelled || !result.ok) return;
      setVersions(result.versions);
      if (result.draft && !result.draft.publishedAt) {
        version.current = result.draft.version;
        const newer = !input.publishedAt || Date.parse(result.draft.updatedAt) > Date.parse(input.publishedAt);
        if (newer) setOffer(result.draft);
      }
      ready.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [input.kind, input.itemId, input.publishedAt]);

  useEffect(() => {
    if (!ready.current || offer || conflict) return;
    setStatus("unsaved");
    try {
      localStorage.setItem(bufferKey, JSON.stringify({ state: latest.current, at: Date.now() }));
    } catch {
      // Local buffer is optional.
    }
    const timer = window.setTimeout(() => {
      void flush(false);
    }, 1200);
    const interval = window.setInterval(() => {
      void flush(false);
    }, 20_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [input.state, offer, conflict, bufferKey]);

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (status === "unsaved" || status === "retrying" || status === "saving" || input.uploading) event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [status, input.uploading]);

  const flush = async (force: boolean) => {
    setStatus((current) => (current === "retrying" ? "retrying" : "saving"));
    const result = await saveAqDraftAction({
      kind: input.kind,
      itemId: input.itemId || "new",
      state: latest.current,
      baseVersion: version.current,
      force,
    });
    if (!result.ok) {
      if ("conflict" in result && result.conflict) {
        setConflict(result.conflict);
        setStatus("unsaved");
        return;
      }
      setStatus("retrying");
      window.setTimeout(() => void flush(false), 4000);
      return;
    }
    version.current = result.draft.version;
    setSavedAt(stamp(result.draft.updatedAt));
    setStatus("saved");
    setConflict(null);
    try {
      localStorage.removeItem(bufferKey);
    } catch {
      // Ignore.
    }
    const loaded = await loadAqDraftAction(input.kind, input.itemId || "new");
    if (loaded.ok) setVersions(loaded.versions);
  };

  const label =
    status === "saving"
      ? "Saving…"
      : status === "saved"
        ? `Draft saved ${savedAt}`
        : status === "retrying"
          ? "Could not save — retrying"
          : status === "unsaved"
            ? "Unsaved changes"
            : "";

  return {
    label,
    offer,
    conflict,
    versions,
    restoreOffer: () => {
      if (!offer) return;
      input.apply(offer.state);
      version.current = offer.version;
      setOffer(null);
    },
    dismissOffer: () => setOffer(null),
    keepMine: () => void flush(true),
    keepTheirs: () => {
      if (!conflict) return;
      input.apply(conflict.state);
      version.current = conflict.version;
      setConflict(null);
      setStatus("saved");
      setSavedAt(stamp(conflict.updatedAt));
    },
    restoreVersion: async (next: number) => {
      const result = await restoreAqDraftAction(input.kind, input.itemId || "new", next);
      if (!result.ok) return;
      input.apply(result.draft.state);
      version.current = result.draft.version;
      setSavedAt(stamp(result.draft.updatedAt));
      setStatus("saved");
    },
    discard: async () => {
      if (!window.confirm("Discard this draft? The published version stays.")) return;
      await discardAqDraftAction(input.kind, input.itemId || "new");
      version.current = 0;
      setOffer(null);
      setStatus("idle");
    },
    saveNow: () => void flush(false),
  };
}
