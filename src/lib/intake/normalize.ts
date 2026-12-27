/**
 * Turns the (already schema-validated) AI output into form drafts the user can review.
 * This is where we stop trusting the model: unknown models become "missing", numbers are range-checked,
 * and a value labelled "stated" is downgraded to "inferred" if the number never appears in what the user wrote.
 */
import { cachingDefaultFor, getModel } from "@/lib/data/models";
import { newDraft, newId, type DraftField, type DraftWorkload } from "@/lib/draft";
import { PROVIDERS, QUALITY_LEVELS, TASK_TYPES, type ProviderId, type Quality, type TaskType } from "@/lib/types";
import type { ExtractedWorkload, Extraction } from "./schema";

/** Every number the user typed, with k / m / thousand / million suffixes expanded ("40k" -> 40000). */
export function extractNumbers(text: string): number[] {
  const found: number[] = [];
  const pattern = /(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million|billion)?\b/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const base = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(base)) continue;
    const suffix = (match[2] ?? "").toLowerCase();
    const multiplier = suffix === "k" || suffix === "thousand" ? 1e3 : suffix === "m" || suffix === "million" ? 1e6 : suffix === "billion" ? 1e9 : 1;
    found.push(base * multiplier);
  }
  return found;
}

function appearsInText(value: number, numbers: number[]): boolean {
  return numbers.some((n) => Math.abs(n - value) <= Math.max(Math.abs(value) * 0.005, 0.5));
}

type Source = "stated" | "inferred" | "missing";

function provenanceFor(value: unknown, claimed: Source, numbers: number[] | null): "stated" | "inferred" | "missing" {
  if (value === null || value === undefined) return "missing";
  if (claimed === "missing") return "inferred";
  if (claimed === "stated" && typeof value === "number" && numbers && !appearsInText(value, numbers)) return "inferred";
  return claimed;
}

function intInRange(value: number | null, min: number, max: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= min && rounded <= max ? rounded : null;
}

function pctInRange(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  return value >= 0 && value <= 100 ? value : null;
}

function normalizeOne(item: ExtractedWorkload, index: number, numbers: number[]): DraftWorkload {
  const provenance: Record<string, "stated" | "inferred" | "missing" | "user"> = {};
  const set = (field: DraftField, value: unknown, claimed: Source, checkNumbers = true) => {
    provenance[field] = provenanceFor(value, claimed, checkNumbers ? numbers : null);
  };

  // Provider and model must agree and the model must exist in OUR catalogue.
  let provider: ProviderId | null = (PROVIDERS as readonly string[]).includes(item.provider.value ?? "") ? (item.provider.value as ProviderId) : null;
  let providerClaim: Source = item.provider.source;
  let modelId: string | null = item.modelId.value;
  let modelClaim: Source = item.modelId.source;
  const model = modelId ? getModel(modelId) : undefined;
  if (model && (!provider || provider === model.provider)) {
    if (!provider) providerClaim = "inferred";
    provider = model.provider;
  } else {
    modelId = null;
    modelClaim = "missing"; // unknown model, or it belongs to a different provider: the user must pick one
  }
  set("provider", provider, providerClaim, false);
  set("modelId", modelId, modelClaim, false);

  const requests = intInRange(item.requestsPerMonth.value, 1, 10_000_000_000);
  const inputTokens = intInRange(item.inputTokens.value, 1, 2_000_000);
  const outputTokens = intInRange(item.outputTokens.value, 0, 500_000);
  const taskType = (TASK_TYPES as readonly string[]).includes(item.taskType.value ?? "") ? (item.taskType.value as TaskType) : null;
  const quality = (QUALITY_LEVELS as readonly string[]).includes(item.quality.value ?? "") ? (item.quality.value as Quality) : null;
  const prefixPct = pctInRange(item.prefixPct.value);
  const waitPct = pctInRange(item.waitPct.value);

  set("requestsPerMonth", requests, item.requestsPerMonth.source);
  set("inputTokens", inputTokens, item.inputTokens.source);
  set("outputTokens", outputTokens, item.outputTokens.source);
  set("taskType", taskType, item.taskType.source, false);
  set("quality", quality, item.quality.source, false);
  set("prefixPct", prefixPct, item.prefixPct.source);
  set("waitPct", waitPct, item.waitPct.source);

  // Caching: believe the visitor if they STATED it; otherwise use the provider's documented default
  // (automatic providers start ticked), whatever the model guessed.
  const statedCaching = item.alreadyCaching.source === "stated" && item.alreadyCaching.value !== null;
  const alreadyCaching = statedCaching ? item.alreadyCaching.value === true : modelId ? cachingDefaultFor(modelId) : false;
  const alreadyBatching = item.alreadyBatching.value === true;
  provenance.alreadyCaching = statedCaching ? "stated" : "inferred";
  provenance.alreadyBatching = item.alreadyBatching.value === null ? "inferred" : provenanceFor(alreadyBatching, item.alreadyBatching.source, null);

  return newDraft({
    id: newId(),
    label: item.label.trim() || `Workload ${index + 1}`,
    provider,
    modelId,
    requestsPerMonth: requests,
    inputTokens,
    outputTokens,
    taskType,
    quality,
    prefixPct,
    waitPct,
    alreadyCaching,
    alreadyBatching,
    provenance,
  });
}

export function normalizeExtraction(extraction: Extraction, description: string): { drafts: DraftWorkload[]; notes: string[] } {
  const numbers = extractNumbers(description);
  return {
    drafts: extraction.workloads.map((item, i) => normalizeOne(item, i, numbers)),
    notes: extraction.clarifications.filter((c) => c.trim().length > 0),
  };
}
