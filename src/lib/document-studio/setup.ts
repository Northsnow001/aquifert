import type { StudioKind, StudioVersion } from "@/lib/document-studio/types";

export type StudioRules = {
  test: string;
  published: string;
  previous: string;
  publishedAt: string;
};

export type StudioExample = {
  id: string;
  kind: StudioKind;
  filename: string;
  note: string;
  fields: { label: string; value: string }[];
  body: string;
  at: string;
  actor: string;
};

export type StudioLog = {
  id: string;
  at: string;
  sessionId: string;
  kind: string;
  filename: string;
  outcome: "converted" | "failed" | "empty" | "issues" | "saved";
  detail: string;
};

export type StudioSetup = {
  rules: StudioRules;
  examples: StudioExample[];
  logs: StudioLog[];
};

export const DEFAULT_STUDIO_RULES = [
  "Keep every measured result exactly as the supplier wrote it.",
  "If a date is missing, leave it blank and say so in issues.",
  "Do not copy a supplier name, logo, address, email, phone, or website onto the Aquifert version.",
].join("\n");

export function emptyStudioSetup(): StudioSetup {
  return {
    rules: { test: DEFAULT_STUDIO_RULES, published: "", previous: "", publishedAt: "" },
    examples: [],
    logs: [],
  };
}

export function setupOf(raw: unknown): StudioSetup {
  const base = emptyStudioSetup();
  if (!raw || typeof raw !== "object") return base;
  const row = raw as Partial<StudioSetup>;
  const rules = row.rules && typeof row.rules === "object" ? row.rules : base.rules;
  return {
    rules: {
      test: String(rules.test ?? base.rules.test),
      published: String(rules.published ?? ""),
      previous: String(rules.previous ?? ""),
      publishedAt: String(rules.publishedAt ?? ""),
    },
    examples: Array.isArray(row.examples) ? row.examples.slice(0, 20) : [],
    logs: Array.isArray(row.logs) ? row.logs.slice(0, 80) : [],
  };
}

export function liveStudioRules(setup: StudioSetup) {
  return (setup.rules.published || DEFAULT_STUDIO_RULES).trim();
}

export function studioTrainingBlock(input: { rules: string; examples: StudioExample[]; kind: StudioKind }) {
  const examples = input.examples.filter((item) => item.kind === input.kind).slice(0, 3);
  return [
    input.rules ? `Standing conversion rules:\n${input.rules}` : "",
    examples.length
      ? `Accepted examples for this document type. Follow the same layout and wording. Do not copy figures from an example onto this file.\n${examples
          .map((item, index) => `Example ${index + 1} (${item.filename}): ${item.note}\n${JSON.stringify({ fields: item.fields, body: item.body }).slice(0, 2500)}`)
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function exampleFromVersion(input: { kind: StudioKind; filename: string; version: StudioVersion; actor: string; at: string }): StudioExample {
  return {
    id: `ex-${input.at}`,
    kind: input.kind,
    filename: input.filename,
    note: input.version.note || "Accepted Aquifert version",
    fields: input.version.fields.slice(0, 40),
    body: input.version.body.slice(0, 4000),
    at: input.at,
    actor: input.actor,
  };
}
