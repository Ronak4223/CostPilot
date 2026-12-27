/**
 * Zod schemas: the single definition of "valid input", used by the browser form AND by the server.
 * (Client-side checks are for friendliness; the server re-checks everything because it cannot trust the browser.)
 */
import { z } from "zod";
import { getModel } from "@/lib/data/models";
import { PROVIDERS, QUALITY_LEVELS, SPEND_BANDS, TASK_TYPES } from "@/lib/types";

const pct = (name: string) =>
  z.number({ error: `Enter ${name} as a number from 0 to 100` }).min(0, "Must be 0 or more").max(100, "Cannot be more than 100");

/** The allowed range of each per-workload assumption. Shared by the editor, the sanitiser and the schema. */
export const OVERRIDE_LIMITS = {
  routingSharePct: { min: 0, max: 100 },
  cacheHitRatePct: { min: 0, max: 100 },
  tokenRatio: { min: 0.25, max: 4 },
} as const;
export type OverrideKey = keyof typeof OVERRIDE_LIMITS;

export const lineOverridesSchema = z.object({
  routingSharePct: pct("the routing share").optional(),
  cacheHitRatePct: pct("the cache hit rate").optional(),
  tokenRatio: z
    .number()
    .min(OVERRIDE_LIMITS.tokenRatio.min, `Use a value from ${OVERRIDE_LIMITS.tokenRatio.min} to ${OVERRIDE_LIMITS.tokenRatio.max}`)
    .max(OVERRIDE_LIMITS.tokenRatio.max, `Use a value from ${OVERRIDE_LIMITS.tokenRatio.min} to ${OVERRIDE_LIMITS.tokenRatio.max}`)
    .optional(),
});

export const workloadSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().trim().max(80, "Keep the name under 80 characters"),
    provider: z.enum(PROVIDERS, { error: "Choose a provider" }),
    modelId: z.string({ error: "Choose a model" }).refine((id) => getModel(id) !== undefined, "Choose a model from the list"),
    requestsPerMonth: z
      .number({ error: "Enter how many requests you make per month" })
      .int("Use a whole number")
      .min(1, "Must be at least 1")
      .max(10_000_000_000, "That is more than we can model; enter a smaller number"),
    inputTokens: z
      .number({ error: "Enter the average input tokens per request" })
      .int("Use a whole number")
      .min(1, "Must be at least 1")
      .max(2_000_000, "Enter 2,000,000 or fewer tokens"),
    outputTokens: z
      .number({ error: "Enter the average output tokens per request" })
      .int("Use a whole number")
      .min(0, "Must be 0 or more")
      .max(500_000, "Enter 500,000 or fewer tokens"),
    taskType: z.enum(TASK_TYPES, { error: "Choose a task type" }),
    quality: z.enum(QUALITY_LEVELS, { error: "Choose a quality requirement" }),
    prefixPct: pct("the repeated-prefix share"),
    waitPct: pct("the share that can wait"),
    alreadyCaching: z.boolean(),
    alreadyBatching: z.boolean(),
    overrides: lineOverridesSchema.optional(),
  })
  .refine((w) => getModel(w.modelId)?.provider === w.provider, {
    path: ["modelId"],
    message: "That model does not belong to the selected provider",
  });

export const assumptionsSchema = z.object({
  meterlineDiscountPct: pct("the discount").max(50, "Use a value from 0 to 50"),
  deepseekPeakSharePct: pct("the peak share"),
});

export const INTENTS = ["save", "call", "price_alerts"] as const;
export type Intent = (typeof INTENTS)[number];

export const contactSchema = z.object({
  email: z
    .string({ error: "Enter your email address" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address" }))
    .refine((v) => v.length <= 254, "That email address is too long"),
  company: z.string().trim().max(100, "Keep this under 100 characters").optional(),
  role: z.string().trim().max(100, "Keep this under 100 characters").optional(),
  spendBand: z.enum(SPEND_BANDS).optional(),
  intent: z.enum(INTENTS),
});

export const reportRequestSchema = z.object({
  workloads: z.array(workloadSchema).min(1, "Add at least one workload").max(10, "Up to 10 workloads per report"),
  assumptions: assumptionsSchema,
  /** The price date (YYYY-MM-DD) the visitor's estimate used. */
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  contact: contactSchema,
  /** Honeypot: real people never see or fill this field. Bots often do. */
  website: z.string().max(0).optional(),
});

export type ReportRequest = z.infer<typeof reportRequestSchema>;

export const intakeRequestSchema = z.object({
  description: z.string({ error: "Describe your workload in a sentence or two" }).trim().min(10, "Add a little more detail").max(2000, "Keep the description under 2,000 characters"),
});
