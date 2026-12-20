import "server-only";

const BASE = "https://generativelanguage.googleapis.com";
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;
export const EXTRACTION_MODEL = "gemini-3.8-flash";
const EMBED_BATCH = 100;
const INLINE_LIMIT = 18 * 1024 * 1024;

export function geminiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
}

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "GeminiError";
  }
  get rateLimited() {
    return this.status === 429 || /quota|rate limit|resource exhausted/i.test(this.message);
  }
  /** Google is out of capacity or quota for this model right now; another model or a later try usually works. */
  get busy() {
    return this.rateLimited || this.status === 500 || this.status === 503 || /high demand|overloaded|unavailable|try again later/i.test(this.message);
  }
}

const FALLBACKS: Record<string, string[]> = {
  "gemini-3.8-flash": ["gemini-3.5-flash", "gemini-3.5-flash-lite"],
  "gemini-3.1-pro-preview": ["gemini-3.8-flash", "gemini-3.5-flash"],
  "gemini-3.5-flash-lite": ["gemini-3.5-flash"],
};
const BUSY_RETRY_MS = 1200;

/** Runs on the requested model; when Google reports it busy, retries once, then moves to the next model in line. */
async function withFallback<T>(model: string, signal: AbortSignal | undefined, run: (model: string) => Promise<T>): Promise<T> {
  const attempts = [model, model, ...(FALLBACKS[model] ?? [])];
  let last: unknown;
  for (const [index, candidate] of attempts.entries()) {
    if (index === 1) await new Promise((resolve) => setTimeout(resolve, BUSY_RETRY_MS));
    if (signal?.aborted) break;
    try {
      return await run(candidate);
    } catch (error) {
      if (!(error instanceof GeminiError && error.busy) || signal?.aborted) throw error;
      last = error;
    }
  }
  throw last ?? new GeminiError("Gemini request was cancelled.");
}

function headers(extra: Record<string, string> = {}) {
  const key = geminiKey();
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set.");
  return { "content-type": "application/json", "x-goog-api-key": key, ...extra };
}

async function post<T>(path: string, body: unknown, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}/v1beta/${path}`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new GeminiError(error instanceof Error && error.name === "TimeoutError" ? `Gemini did not respond within ${Math.round(timeoutMs / 1000)}s.` : "Could not reach Gemini.");
  }
  const json = (await response.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!response.ok || !json) throw new GeminiError(json?.error?.message ?? `Gemini returned HTTP ${response.status}.`, response.status);
  return json;
}

function unit(values: number[]) {
  let sum = 0;
  for (const value of values) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  return values.map((value) => value / norm);
}

type EmbedTask = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

async function embed(texts: string[], taskType: EmbedTask, title?: string) {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH);
    const json = await post<{ embeddings?: { values: number[] }[] }>(
      `models/${EMBEDDING_MODEL}:batchEmbedContents`,
      {
        requests: batch.map((text) => ({
          model: `models/${EMBEDDING_MODEL}`,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS,
          ...(title && taskType === "RETRIEVAL_DOCUMENT" ? { title } : {}),
        })),
      },
      60_000,
    );
    const vectors = json.embeddings ?? [];
    if (vectors.length !== batch.length) throw new GeminiError(`Gemini returned ${vectors.length} embeddings for ${batch.length} chunks.`);
    out.push(...vectors.map((vector) => unit(vector.values)));
  }
  return out;
}

export const embedDocuments = (texts: string[], title?: string) => embed(texts, "RETRIEVAL_DOCUMENT", title);
export const embedQueries = (texts: string[]) => embed(texts, "RETRIEVAL_QUERY");

export type Turn = { role: "user" | "model"; text: string };

type GenerateOptions = {
  model: string;
  system?: string;
  turns: Turn[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Keeps thinking to the minimum the model allows, for short utility calls such as query rewriting. */
  fast?: boolean;
  /** Asks for a JSON reply instead of prose. */
  json?: boolean;
};

type Candidate = { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string };
type GenerateResponse = { candidates?: Candidate[]; promptFeedback?: { blockReason?: string }; usageMetadata?: Record<string, number> };

/** Gemini 2.x takes a thinking budget; Gemini 3 takes a thinking level and can loop when temperature is set below its default. */
const legacyModel = (model: string) => /^gemini-2\./i.test(model);
const MINIMAL_THINKING = /flash-lite|^gemini-3(\.5|\.6)?-flash/i;

function generationConfig(model: string, options: { temperature?: number; maxOutputTokens?: number; fast?: boolean; json?: boolean }) {
  const legacy = legacyModel(model);
  const thinkingConfig = !options.fast
    ? null
    : legacy
      ? /flash/i.test(model)
        ? { thinkingBudget: 0 }
        : null
      : { thinkingLevel: MINIMAL_THINKING.test(model) ? "minimal" : "low" };
  return {
    ...(legacy ? { temperature: options.temperature ?? 0.7 } : {}),
    ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
    ...(thinkingConfig ? { thinkingConfig } : {}),
    ...(options.json ? { responseMimeType: "application/json" } : {}),
  };
}

function generationBody(options: GenerateOptions) {
  return {
    ...(options.system ? { systemInstruction: { parts: [{ text: options.system }] } } : {}),
    contents: options.turns.filter((turn) => turn.text.trim()).map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    generationConfig: generationConfig(options.model, options),
  };
}

function candidateText(json: GenerateResponse) {
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text)
    .join("");
}

export async function generateText(options: GenerateOptions) {
  const json = await withFallback(options.model, options.signal, (model) =>
    post<GenerateResponse>(`models/${encodeURIComponent(model)}:generateContent`, generationBody({ ...options, model }), options.timeoutMs ?? 60_000, options.signal),
  );
  if (json.promptFeedback?.blockReason) throw new GeminiError(`Gemini blocked the request (${json.promptFeedback.blockReason}).`);
  return { text: candidateText(json).trim(), usage: json.usageMetadata ?? {} };
}

async function openStream(options: GenerateOptions, timeoutMs: number) {
  let response: Response;
  try {
    response = await fetch(`${BASE}/v1beta/models/${encodeURIComponent(options.model)}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(generationBody(options)),
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new GeminiError("Could not reach Gemini.");
  }
  if (!response.ok || !response.body) {
    const json = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new GeminiError(json?.error?.message ?? `Gemini returned HTTP ${response.status}.`, response.status);
  }
  return response.body;
}

/** Streams answer text from `streamGenerateContent` (server-sent events). */
export async function* streamText(options: GenerateOptions): AsyncGenerator<{ text: string; usage?: Record<string, number> }> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const body = await withFallback(options.model, options.signal, (model) => openStream({ ...options, model }, timeoutMs));

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const event = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
      const data = event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("");
      if (!data) continue;
      const json = JSON.parse(data) as GenerateResponse & { error?: { message?: string } };
      if (json.error) throw new GeminiError(json.error.message ?? "Gemini stream error.");
      const text = candidateText(json);
      if (text || json.usageMetadata) yield { text, usage: json.usageMetadata };
    }
  }
}

type UploadedFile = { name: string; uri: string; state?: string; mimeType?: string };

async function uploadFile(data: Buffer, mimeType: string, displayName: string): Promise<UploadedFile> {
  const start = await fetch(`${BASE}/upload/v1beta/files`, {
    method: "POST",
    headers: headers({
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(data.length),
      "X-Goog-Upload-Header-Content-Type": mimeType,
    }),
    body: JSON.stringify({ file: { display_name: displayName.slice(0, 120) } }),
    signal: AbortSignal.timeout(60_000),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) throw new GeminiError(`Gemini file upload could not start (HTTP ${start.status}).`, start.status);

  const finish = await fetch(uploadUrl, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: new Uint8Array(data),
    signal: AbortSignal.timeout(300_000),
  });
  const json = (await finish.json().catch(() => null)) as { file?: UploadedFile } | null;
  let file = json?.file;
  if (!finish.ok || !file) throw new GeminiError(`Gemini file upload failed (HTTP ${finish.status}).`, finish.status);

  for (let attempt = 0; file.state === "PROCESSING" && attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const poll: Response = await fetch(`${BASE}/v1beta/${file.name}`, { headers: headers(), signal: AbortSignal.timeout(30_000) });
    const latest = (await poll.json().catch(() => null)) as UploadedFile | null;
    if (latest) file = latest;
  }
  if (file.state === "FAILED") throw new GeminiError("Gemini could not process the uploaded file.");
  return file;
}

async function deleteFile(name: string) {
  await fetch(`${BASE}/v1beta/${name}`, { method: "DELETE", headers: headers(), signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
}

/** Reads a PDF or image with Gemini using an extraction rule. Large files go through the Files API. */
export async function extractWithGemini(input: {
  data: Buffer;
  mimeType: string;
  prompt: string;
  displayName: string;
  extraFiles?: { data: Buffer; mimeType: string; displayName: string }[];
  fast?: boolean;
  json?: boolean;
}) {
  const uploaded: UploadedFile[] = [];
  const filePart = async (data: Buffer, mimeType: string, displayName: string) => {
    if (data.length > INLINE_LIMIT) {
      const file = await uploadFile(data, mimeType, displayName);
      uploaded.push(file);
      return { file_data: { mime_type: mimeType, file_uri: file.uri } };
    }
    return { inline_data: { mime_type: mimeType, data: data.toString("base64") } };
  };
  try {
    const parts = [await filePart(input.data, input.mimeType, input.displayName)];
    for (const extra of input.extraFiles ?? []) {
      parts.push(await filePart(extra.data, extra.mimeType, extra.displayName));
    }
    const json = await withFallback(EXTRACTION_MODEL, undefined, (model) =>
      post<GenerateResponse>(
        `models/${model}:generateContent`,
        {
          contents: [{ role: "user", parts: [...parts, { text: input.prompt }] }],
          generationConfig: generationConfig(model, { temperature: 0, maxOutputTokens: 65_536, fast: input.fast !== false, json: input.json }),
        },
        300_000,
      ),
    );
    const text = candidateText(json).trim();
    if (!text) throw new GeminiError(json.promptFeedback?.blockReason ? `Gemini blocked the file (${json.promptFeedback.blockReason}).` : "Gemini returned no text for this file.");
    return text;
  } finally {
    for (const file of uploaded) await deleteFile(file.name);
  }
}
