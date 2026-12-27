/**
 * A small client for Google's Gemini API (generateContent). Server-side only: the API key never reaches the browser.
 * We call the REST endpoint directly with fetch, so there is no SDK to learn or bundle.
 */
import { EXTRACTION_JSON_SCHEMA } from "./schema";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const MAX_OUTPUT_TOKENS = 1500;
export const DEFAULT_TIMEOUT_MS = 15_000;
const REQUEST_OVERHEAD_RESERVE_TOKENS = 256;

/**
 * Prices used ONLY for the spending-cap ledger: Gemini 3.5 Flash-Lite's paid list price (USD per 1M tokens).
 * The free tier costs nothing, but we count every call at the paid price so the $5/day cap would still hold
 * if billing were ever switched on for the key.
 */
export const LEDGER_PRICE = { inputPerM: 0.3, outputPerM: 2.5 };

export type GeminiErrorKind = "timeout" | "bad_request" | "upstream" | "empty";

export class GeminiError extends Error {
  constructor(
    public kind: GeminiErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface GeminiCall {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userText: string;
  /** true = ask Gemini to follow our JSON Schema. false = plain request relying on the prompt alone (fallback). */
  useSchema: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface GeminiResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  /**
   * true only if Gemini reported how many tokens it used. When it did not, the caller must NOT refund the
   * reserved budget: we cannot prove the call was cheap, so the spending cap keeps counting the worst case.
   */
  usageKnown: boolean;
}

/** Worst-case dollars for one call, using Gemini's free token count plus conservative request/schema overhead. */
export function worstCaseCostUsd(countedInputTokens: number, useSchema: boolean): number {
  const schemaBytes = useSchema ? new TextEncoder().encode(JSON.stringify(EXTRACTION_JSON_SCHEMA)).length : 0;
  // CountTokens excludes responseJsonSchema and a little service framing. A byte-per-token allowance for the
  // schema plus 256 framing tokens stays conservative without guessing at English characters per token.
  const inputTokens = countedInputTokens + schemaBytes + REQUEST_OVERHEAD_RESERVE_TOKENS;
  return (inputTokens * LEDGER_PRICE.inputPerM + MAX_OUTPUT_TOKENS * LEDGER_PRICE.outputPerM) / 1_000_000;
}

export function actualCostUsd(inputTokens: number, outputTokens: number): number {
  return (inputTokens * LEDGER_PRICE.inputPerM + outputTokens * LEDGER_PRICE.outputPerM) / 1_000_000;
}

function generationConfig(useSchema: boolean): Record<string, unknown> {
  const config: Record<string, unknown> = { maxOutputTokens: MAX_OUTPUT_TOKENS };
  if (useSchema) {
    config.responseMimeType = "application/json";
    config.responseJsonSchema = EXTRACTION_JSON_SCHEMA;
  }
  return config;
}

function generateContentRequest(call: Pick<GeminiCall, "model" | "systemPrompt" | "userText" | "useSchema">) {
  return {
    model: `models/${call.model}`,
    systemInstruction: { parts: [{ text: call.systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: call.userText }] }],
    generationConfig: generationConfig(call.useSchema),
  };
}

/** Free preflight count for the same prompt used by generateContent. */
export async function countGeminiInputTokens(call: GeminiCall): Promise<number> {
  const doFetch = call.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), call.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${call.model}:countTokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": call.apiKey },
      body: JSON.stringify({ generateContentRequest: generateContentRequest(call) }),
      signal: controller.signal,
    });
    if (response.status === 400) throw new GeminiError("bad_request", "Gemini rejected the token-count request format.");
    if (!response.ok) throw new GeminiError("upstream", `Gemini returned HTTP ${response.status} while counting tokens.`);
    const data = (await response.json()) as { totalTokens?: unknown };
    if (typeof data.totalTokens !== "number" || !Number.isSafeInteger(data.totalTokens) || data.totalTokens < 0) {
      throw new GeminiError("upstream", "Gemini returned an invalid token count.");
    }
    return data.totalTokens;
  } catch (error) {
    if (error instanceof GeminiError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new GeminiError("timeout", "Gemini took too long to count tokens.");
    throw new GeminiError("upstream", "Could not count Gemini input tokens.");
  } finally {
    clearTimeout(timer);
  }
}

export async function callGemini(call: GeminiCall): Promise<GeminiResult> {
  const doFetch = call.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), call.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${call.model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": call.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: call.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: call.userText }] }],
        generationConfig: generationConfig(call.useSchema),
      }),
      signal: controller.signal,
    });
    if (response.status === 400) throw new GeminiError("bad_request", "Gemini rejected the request format.");
    if (!response.ok) throw new GeminiError("upstream", `Gemini returned HTTP ${response.status}.`);
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    if (!text.trim()) throw new GeminiError("empty", "Gemini returned no text.");
    return {
      text,
      usageKnown:
        typeof data.usageMetadata?.promptTokenCount === "number" &&
        typeof data.usageMetadata.candidatesTokenCount === "number" &&
        typeof data.usageMetadata.thoughtsTokenCount === "number",
      inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
    };
  } catch (error) {
    if (error instanceof GeminiError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new GeminiError("timeout", "Gemini took too long to answer.");
    throw new GeminiError("upstream", "Could not reach Gemini.");
  } finally {
    clearTimeout(timer);
  }
}

/** Gemini sometimes wraps JSON in a ```json fence even when asked not to; remove it before parsing. */
export function stripCodeFence(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}
