/**
 * The shape the AI must return, as a Zod schema (checked in our code) and as a JSON Schema
 * (sent to Gemini to steer it). The LLM's output is NEVER trusted until it passes this schema.
 */
import { z } from "zod";

export const SOURCES = ["stated", "inferred", "missing"] as const;
const sourceSchema = z.enum(SOURCES);

function field<T extends z.ZodType>(value: T) {
  return z.object({ value: value.nullable(), source: sourceSchema });
}

export const extractedWorkloadSchema = z.object({
  label: z.string().max(80),
  provider: field(z.string()),
  modelId: field(z.string()),
  requestsPerMonth: field(z.number()),
  inputTokens: field(z.number()),
  outputTokens: field(z.number()),
  taskType: field(z.string()),
  quality: field(z.string()),
  prefixPct: field(z.number()),
  waitPct: field(z.number()),
  alreadyCaching: field(z.boolean()),
  alreadyBatching: field(z.boolean()),
});

export const extractionSchema = z.object({
  workloads: z.array(extractedWorkloadSchema).min(1).max(6),
  clarifications: z.array(z.string().max(300)).max(6),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedWorkload = z.infer<typeof extractedWorkloadSchema>;

/** The JSON type of each field's `value`. Used to build the JSON Schema below. */
export const FIELD_TYPES = {
  provider: "string",
  modelId: "string",
  requestsPerMonth: "number",
  inputTokens: "number",
  outputTokens: "number",
  taskType: "string",
  quality: "string",
  prefixPct: "number",
  waitPct: "number",
  alreadyCaching: "boolean",
  alreadyBatching: "boolean",
} as const;

function fieldJsonSchema(type: string) {
  return {
    type: "object",
    properties: {
      value: { type: [type, "null"] },
      source: { type: "string", enum: [...SOURCES] },
    },
    required: ["value", "source"],
  };
}

export const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    workloads: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          ...Object.fromEntries(Object.entries(FIELD_TYPES).map(([key, type]) => [key, fieldJsonSchema(type)])),
        },
        required: ["label", ...Object.keys(FIELD_TYPES)],
      },
    },
    clarifications: { type: "array", items: { type: "string" } },
  },
  required: ["workloads", "clarifications"],
};
