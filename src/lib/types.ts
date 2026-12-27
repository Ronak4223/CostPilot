/**
 * Core types shared by the cost engine, the form, the API routes and the UI.
 * Keeping them in one small file makes it easy to see what a "workload" is.
 */

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_LEVELS = ["frontier", "good_enough", "cheapest"] as const;
export type Quality = (typeof QUALITY_LEVELS)[number];

/** Where a value on screen came from. See the "four kinds of information" in the README. */
export type Provenance = "stated" | "inferred" | "missing" | "user";

/** One line of LLM usage, fully filled in and validated. */
export interface Workload {
  id: string;
  /** Free-text name the user gave this line. PRIVATE: never shown on public reports. */
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  taskType: TaskType;
  quality: Quality;
  /** Share (0-100) of input tokens that is an identical prefix on every request. */
  prefixPct: number;
  /** Share (0-100) of requests that can wait up to 24 hours. */
  waitPct: number;
  /** Does the team already use prompt caching today? (Avoids inventing savings.) */
  alreadyCaching: boolean;
  /** Does the team already use a batch API today? */
  alreadyBatching: boolean;
  /** Optional per-line overrides of the product's default assumptions. */
  overrides?: LineOverrides;
}

export interface LineOverrides {
  /** Share (0-100) of requests treated as "easy" and routed to a small model. */
  routingSharePct?: number;
  /** Share (0-100) of the repeated prefix that is served from the cache. */
  cacheHitRatePct?: number;
  /** Tokens on the new model per token on the current one (tokenizers differ). */
  tokenRatio?: number;
}

/** Product-wide assumptions the user can edit on the results page. */
export interface Assumptions {
  /** Meterline committed-capacity discount. Assignment assumption: a flat 20% off list price, applied here to the optimised spend. */
  meterlineDiscountPct: number;
  /** Share (0-100) of traffic that falls in DeepSeek's peak-price hours. */
  deepseekPeakSharePct: number;
}

/** 35 peak hours out of 168 hours in a week (weekdays only), ignoring holidays. */
export const DEFAULT_ASSUMPTIONS: Assumptions = {
  meterlineDiscountPct: 20,
  deepseekPeakSharePct: 20.8,
};

export const SPEND_BANDS = [
  "Under $100",
  "$100 - $1,000",
  "$1,000 - $5,000",
  "$5,000 - $20,000",
  "Over $20,000",
] as const;
