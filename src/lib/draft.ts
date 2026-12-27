/**
 * A "draft" is a workload line while the user is still filling it in: any field can be empty.
 * Drafts are what we store in the browser, and what the AI intake produces.
 * validateDrafts() turns drafts into complete, validated Workloads (or returns friendly error messages).
 */
import { z } from "zod";
import { cachingDefaultFor, defaultModelFor } from "@/lib/data/models";
import { PROVIDERS, QUALITY_LEVELS, TASK_TYPES, DEFAULT_ASSUMPTIONS, type Workload } from "@/lib/types";
import { assumptionsSchema, OVERRIDE_LIMITS, workloadSchema, type OverrideKey } from "@/lib/validation";

export const DRAFT_FIELDS = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "taskType",
  "quality",
  "prefixPct",
  "waitPct",
  "alreadyCaching",
  "alreadyBatching",
] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];

const nullableNumber = z.number().nullable();

export const draftSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(80),
  provider: z.enum(PROVIDERS).nullable(),
  modelId: z.string().nullable(),
  requestsPerMonth: nullableNumber,
  inputTokens: nullableNumber,
  outputTokens: nullableNumber,
  taskType: z.enum(TASK_TYPES).nullable(),
  quality: z.enum(QUALITY_LEVELS).nullable(),
  prefixPct: nullableNumber,
  waitPct: nullableNumber,
  alreadyCaching: z.boolean(),
  alreadyBatching: z.boolean(),
  overrides: z
    .object({
      routingSharePct: nullableNumber.optional(),
      cacheHitRatePct: nullableNumber.optional(),
      tokenRatio: nullableNumber.optional(),
    })
    .default({}),
  /** Where each value came from: stated by the user, inferred by the AI, missing, or edited by the user. */
  provenance: z.record(z.string(), z.enum(["stated", "inferred", "missing", "user"])).default({}),
});
export type DraftWorkload = z.output<typeof draftSchema>;

export const formStateSchema = z.object({
  version: z.literal(1),
  workloads: z.array(draftSchema).max(20),
  assumptions: assumptionsSchema,
  /** True after AI intake fills the form: the user must confirm the suggested values before calculating. */
  reviewPending: z.boolean(),
  intakeNotes: z.array(z.string().max(400)).max(10),
  /** True only after the visitor pressed "Calculate": /results refuses to show an estimate for untouched starter values. */
  calculated: z.boolean().default(false),
});
export type FormState = z.output<typeof formStateSchema>;

export function newId(): string {
  return globalThis.crypto.randomUUID();
}

/** A new line with friendly starting values. They are labelled as starting values in the UI. */
export function newDraft(partial: Partial<DraftWorkload> = {}): DraftWorkload {
  const model = defaultModelFor("openai");
  const modelId = partial.modelId === undefined ? model.id : partial.modelId;
  return {
    id: newId(),
    label: "",
    provider: model.provider,
    modelId: model.id,
    requestsPerMonth: 10_000,
    inputTokens: 1_000,
    outputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    prefixPct: 0,
    waitPct: 0,
    // Providers that cache automatically already give the team this discount, so we start it ticked.
    alreadyCaching: modelId ? cachingDefaultFor(modelId) : false,
    alreadyBatching: false,
    overrides: {},
    provenance: {},
    ...partial,
  };
}

export function emptyFormState(): FormState {
  return {
    version: 1,
    workloads: [newDraft()],
    assumptions: { ...DEFAULT_ASSUMPTIONS },
    reviewPending: false,
    intakeNotes: [],
    calculated: false,
  };
}

export type FieldErrors = Partial<Record<string, string>>;

export interface ValidationOutcome {
  ok: boolean;
  workloads: Workload[];
  /** Error messages keyed by workload id, then by field name. */
  errors: Record<string, FieldErrors>;
}

/**
 * Keeps only per-workload overrides that are numbers inside their allowed range. An invalid override
 * (for example from an old saved form, or a half-typed value) is dropped instead of blocking the whole
 * results page: the default assumption is used until a valid value is entered.
 */
function cleanOverrides(overrides: DraftWorkload["overrides"]) {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(overrides)) {
    const limits = OVERRIDE_LIMITS[key as OverrideKey];
    if (limits && typeof value === "number" && Number.isFinite(value) && value >= limits.min && value <= limits.max) out[key] = value;
  }
  return Object.keys(out).length ? out : undefined;
}

export function validateDrafts(drafts: DraftWorkload[]): ValidationOutcome {
  const workloads: Workload[] = [];
  const errors: Record<string, FieldErrors> = {};
  for (const draft of drafts) {
    const candidate = {
      id: draft.id,
      label: draft.label,
      provider: draft.provider ?? undefined,
      modelId: draft.modelId ?? undefined,
      requestsPerMonth: draft.requestsPerMonth ?? undefined,
      inputTokens: draft.inputTokens ?? undefined,
      outputTokens: draft.outputTokens ?? undefined,
      taskType: draft.taskType ?? undefined,
      quality: draft.quality ?? undefined,
      prefixPct: draft.prefixPct ?? undefined,
      waitPct: draft.waitPct ?? undefined,
      alreadyCaching: draft.alreadyCaching,
      alreadyBatching: draft.alreadyBatching,
      overrides: cleanOverrides(draft.overrides),
    };
    const parsed = workloadSchema.safeParse(candidate);
    if (parsed.success) {
      workloads.push(parsed.data);
    } else {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      errors[draft.id] = fieldErrors;
    }
  }
  if (drafts.length === 0) errors["form"] = { form: "Add at least one workload" };
  return { ok: Object.keys(errors).length === 0, workloads, errors };
}
