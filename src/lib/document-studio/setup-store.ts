import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { exampleFromVersion, liveStudioRules, setupOf, type StudioLog, type StudioSetup } from "@/lib/document-studio/setup";
import type { StudioKind, StudioVersion } from "@/lib/document-studio/types";

export async function readStudioSetup() {
  return setupOf(await readDocument("document-studio-setup"));
}

export async function studioPromptExtras(kind: StudioKind, mode: "live" | "test" = "live") {
  const setup = await readStudioSetup();
  const rules = mode === "test" ? setup.rules.test : liveStudioRules(setup);
  return { rules, examples: setup.examples, kind };
}

async function writeSetup(change: (current: StudioSetup) => StudioSetup) {
  return updateDocument("document-studio-setup", (raw) => change(setupOf(raw)));
}

export async function saveStudioTestRules(test: string) {
  return writeSetup((current) => ({ ...current, rules: { ...current.rules, test: test.trim().slice(0, 8000) } }));
}

export async function publishStudioRules() {
  return writeSetup((current) => ({
    ...current,
    rules: {
      test: current.rules.test,
      previous: current.rules.published,
      published: current.rules.test,
      publishedAt: new Date().toISOString(),
    },
  }));
}

export async function keepStudioExample(input: { kind: StudioKind; filename: string; version: StudioVersion; actor: string }) {
  const example = exampleFromVersion({ ...input, at: new Date().toISOString() });
  return writeSetup((current) => ({ ...current, examples: [example, ...current.examples.filter((item) => item.filename !== example.filename || item.kind !== example.kind)].slice(0, 20) }));
}

export async function keepStudioCorrection(rule: string) {
  const line = rule.trim().slice(0, 400);
  if (!line) return readStudioSetup();
  return writeSetup((current) => ({
    ...current,
    rules: { ...current.rules, test: [current.rules.test.trim(), line].filter(Boolean).join("\n") },
  }));
}

export async function logStudioOutcome(entry: Omit<StudioLog, "id" | "at">) {
  const at = new Date().toISOString();
  return writeSetup((current) => ({
    ...current,
    logs: [{ ...entry, id: `log-${at}`, at, detail: entry.detail.slice(0, 400) }, ...current.logs].slice(0, 80),
  }));
}
