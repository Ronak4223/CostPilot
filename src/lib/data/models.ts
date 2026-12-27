/**
 * The model and price catalogue. EVERY number in this file is a "verified provider fact":
 * it comes from the provider's own documentation page (see sourceUrl), checked on checkedOn.
 *
 * Rules for editing this file:
 *  - Never add a price you cannot trace to an official provider page.
 *  - If a cache or batch rule is not confirmed, leave it out (set caching/batch to null).
 *    The engine then simply claims no saving from that lever. Honest beats impressive.
 *  - Prices are USD per 1,000,000 tokens.
 *  - Keep PRICING_SOURCES.md in step with this file (a test checks every model id appears there).
 */
import type { ProviderId } from "@/lib/types";

export interface RateCard {
  /** First day (YYYY-MM-DD) this card applies. null = in effect now, no date published. */
  effectiveFrom: string | null;
  inputPerM: number;
  outputPerM: number;
  /** Price per 1M tokens READ from the cache (cache hit). */
  cacheReadPerM?: number;
  /** Price per 1M tokens WRITTEN to the cache (cache miss). If absent, a write costs the normal input price. */
  cacheWritePerM?: number;
  /** Batch cache-miss rate when it differs from the standard write rate times the batch factor. */
  batchCacheWritePerM?: number;
  /** Different prices once a single prompt is longer than aboveTokens. */
  longPrompt?: {
    aboveTokens: number;
    inputPerM: number;
    outputPerM: number;
    cacheReadPerM?: number;
    cacheWritePerM?: number;
    batchCacheWritePerM?: number;
  };
}

export interface CachingRules {
  /**
   * Does the provider cache repeated prefixes by default, with no request changes?
   *   true  = yes, per the provider's own docs (OpenAI, Google Gemini, DeepSeek)
   *   false = no: the caller must opt in on each request (Anthropic's cache_control)
   *   null  = not verified in official docs. It starts unticked until the user confirms existing cache use.
   * This sets the form's default for "we already use prompt caching" (see cachingDefaultFor below).
   */
  automaticCaching: boolean | null;
  /** Smallest repeated prefix (tokens) the provider caches. null = not confirmed in docs. */
  minPrefixTokens: number | null;
  /** How long a cache entry lives without being re-used. */
  lifetimeMinutes: number;
  /** true when lifetimeMinutes is from the docs, false when it is our assumption. */
  lifetimeDocumented: boolean;
  /** Tokens at the end of the prompt always billed at the normal input price (Gemini 4). */
  uncachedTailTokens?: number;
}

export interface BatchRules {
  /** Multiplier applied to batch prices (0.5 = 50% off). */
  factor: number;
  /** Are batch and cache discounts combined? false = we use whichever is cheaper, never both. */
  stacksWithCaching: boolean;
}

export type ModelRole = "flagship" | "mid" | "small";

export interface ModelEntry {
  /** Exact API model ID. */
  id: string;
  provider: ProviderId;
  name: string;
  role: ModelRole;
  status: "ga" | "preview";
  /** Superseded by a newer model at the same price. Still selectable as "the model you use today", never recommended. */
  legacy?: boolean;
  rates: RateCard[];
  caching: CachingRules | null;
  batch: BatchRules | null;
  /** DeepSeek charges more at peak hours: peak price = multiplier x the listed off-peak price. */
  peakPricing?: { multiplier: number };
  sourceUrl: string;
  checkedOn: string;
  /** "full-page" = the whole provider page was read. "official-excerpt" = provider page text seen via search; re-check in a browser. */
  verification: "full-page" | "official-excerpt";
  /** Plain-language caveats shown next to recommendations. */
  notes: string[];
}

const CHECKED = "2026-12-23";
const ANTHROPIC_PRICING = "https://platform.claude.com/docs/en/about-claude/pricing";

export const MODELS: ModelEntry[] = [
  // ---------------- Anthropic ----------------
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    role: "flagship",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 8, outputPerM: 40, cacheReadPerM: 0.2, cacheWritePerM: 10 }],
    caching: { automaticCaching: false, minPrefixTokens: 512, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: ANTHROPIC_PRICING,
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },
  {
    id: "claude-opus-5-6",
    provider: "anthropic",
    name: "Claude Opus 5.6",
    role: "flagship",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2, cacheWritePerM: 5 }],
    caching: { automaticCaching: false, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: ANTHROPIC_PRICING,
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Released 21 December 2026. " + "Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },
  {
    id: "claude-sonnet-5-6",
    provider: "anthropic",
    name: "Claude Sonnet 5.6",
    role: "mid",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 2, outputPerM: 10, cacheReadPerM: 0.1, cacheWritePerM: 2.5 }],
    caching: { automaticCaching: false, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://platform.claude.com/docs/en/models/sonnet-5-6/overview",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Released 21 December 2026. " + "Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    role: "flagship",
    status: "ga",
    legacy: true,
    rates: [{ effectiveFrom: null, inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2, cacheWritePerM: 5 }],
    caching: { automaticCaching: false, minPrefixTokens: 512, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: ANTHROPIC_PRICING,
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    role: "mid",
    status: "ga",
    legacy: true,
    rates: [{ effectiveFrom: null, inputPerM: 2, outputPerM: 10, cacheReadPerM: 0.1, cacheWritePerM: 2.5 }],
    caching: { automaticCaching: false, minPrefixTokens: 512, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: ANTHROPIC_PRICING,
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    role: "small",
    status: "ga",
    rates: [
      {
        effectiveFrom: null,
        inputPerM: 0.1,
        outputPerM: 0.5,
        cacheReadPerM: 0.01,
        cacheWritePerM: 0.125,
        longPrompt: { aboveTokens: 100_000, inputPerM: 0.5, outputPerM: 2.5, cacheReadPerM: 0.05, cacheWritePerM: 0.625 },
      },
    ],
    caching: { automaticCaching: false, minPrefixTokens: 512, lifetimeMinutes: 5, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: ANTHROPIC_PRICING,
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Prompts over 100,000 tokens cost 5x as much per token.", "Cache hits inside batch jobs are best-effort (Anthropic docs), so a batch-plus-caching saving may be lower than estimated."],
  },

  // ---------------- OpenAI ----------------
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    role: "flagship",
    status: "ga",
    rates: [
      {
        effectiveFrom: null,
        inputPerM: 8,
        outputPerM: 40,
        cacheReadPerM: 0.4,
        cacheWritePerM: 10,
        longPrompt: { aboveTokens: 272_000, inputPerM: 16, outputPerM: 60, cacheReadPerM: 0.8, cacheWritePerM: 20 },
      },
    ],
    caching: { automaticCaching: true, minPrefixTokens: 1024, lifetimeMinutes: 30, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.3-astra",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Prompts over 272,000 tokens cost more (2x input, 1.5x output)."],
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    role: "mid",
    status: "ga",
    rates: [
      {
        effectiveFrom: null,
        inputPerM: 2,
        outputPerM: 10,
        cacheReadPerM: 0.1,
        cacheWritePerM: 2.5,
        longPrompt: { aboveTokens: 272_000, inputPerM: 4, outputPerM: 15, cacheReadPerM: 0.2, cacheWritePerM: 5 },
      },
    ],
    caching: { automaticCaching: true, minPrefixTokens: 1024, lifetimeMinutes: 30, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.2-sol",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Prompts over 272,000 tokens cost more (2x input and cache, 1.5x output)."],
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    role: "mid",
    status: "ga",
    rates: [
      {
        effectiveFrom: null,
        inputPerM: 1,
        outputPerM: 5,
        cacheReadPerM: 0.05,
        cacheWritePerM: 1.25,
        longPrompt: { aboveTokens: 272_000, inputPerM: 2, outputPerM: 7.5, cacheReadPerM: 0.1, cacheWritePerM: 2.5 },
      },
    ],
    caching: { automaticCaching: true, minPrefixTokens: 1024, lifetimeMinutes: 30, lifetimeDocumented: true },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://developers.openai.com/api/docs/models/gpt-6.1-terra",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Prompts over 272,000 tokens cost more (2x input and cache, 1.5x output)."],
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    role: "small",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.1, outputPerM: 0.5 }],
    caching: null,
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://developers.openai.com/ja-JP/api/docs/models/gpt-6-luna",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Cache prices for this model are not verified, so no caching saving is counted."],
  },

  // ---------------- Google Gemini ----------------
  {
    id: "gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    role: "flagship",
    status: "ga",
    rates: [
      { effectiveFrom: null, inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2, batchCacheWritePerM: 2 },
      { effectiveFrom: "2027-01-12", inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2, cacheWritePerM: 5, batchCacheWritePerM: 2 },
    ],
    caching: { automaticCaching: true, minPrefixTokens: 4096, lifetimeMinutes: 5, lifetimeDocumented: false, uncachedTailTokens: 2050 },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://aistudio.google.com/docs/models/gemini-4-carbon",
    checkedOn: "2026-12-27",
    verification: "official-excerpt",
    notes: [
      "Google bills the last ~2,050 tokens of every prompt at the normal price even when caching.",
      "From 12 January 2027, standard-tier cache writes cost 1.25x input; batch writes stay at the normal batch input price without this surcharge.",
    ],
  },
  {
    id: "gemini-3.6-flash",
    provider: "google",
    name: "Gemini 3.6 Flash",
    role: "mid",
    status: "ga",
    rates: [
      { effectiveFrom: null, inputPerM: 0.75, outputPerM: 3.75, cacheReadPerM: 0.075 },
      { effectiveFrom: "2027-01-01", inputPerM: 1.5, outputPerM: 7.5, cacheReadPerM: 0.15 },
    ],
    caching: { automaticCaching: true, minPrefixTokens: 4096, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://aistudio.google.com/docs/models/gemini-3.6-flash",
    checkedOn: "2026-12-27",
    verification: "official-excerpt",
    notes: [
      "Google's page says the price doubles on 1 January 2027.",
      "Google's Batch API halves input and output prices; implicit cached reads keep the model's published discount.",
    ],
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    role: "small",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.3, outputPerM: 2.5, cacheReadPerM: 0.03 }],
    caching: { automaticCaching: true, minPrefixTokens: 4096, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: { factor: 0.5, stacksWithCaching: true },
    sourceUrl: "https://aistudio.google.com/docs/models/gemini-3.5-flash-lite",
    checkedOn: "2026-12-27",
    verification: "official-excerpt",
    notes: ["Cache estimates use free implicit caching; explicit context caches have separate storage fees not included here."],
  },

  // ---------------- Mistral ----------------
  {
    id: "mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    role: "flagship",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.7, outputPerM: 2.1, cacheReadPerM: 0.07 }],
    caching: { automaticCaching: null, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: { factor: 0.5, stacksWithCaching: false },
    sourceUrl: "https://docs.mistral.ai/models/mistral-large-4-0",
    checkedOn: "2026-12-27",
    verification: "official-excerpt",
    notes: ["Mistral lists this model as GA; cached-input discount is provider-managed and may not be combined with batch pricing."],
  },
  {
    id: "mistral-small-2603",
    provider: "mistral",
    name: "Mistral Small 4",
    role: "mid",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.15, outputPerM: 0.6 }],
    caching: null,
    batch: null,
    sourceUrl: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: ["Cache and batch prices are not verified, so those savings are not counted."],
  },
  {
    id: "ministral-3b-2512",
    provider: "mistral",
    name: "Ministral 3 3B",
    role: "small",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.1, outputPerM: 0.1 }],
    caching: null,
    batch: null,
    sourceUrl: "https://docs.mistral.ai/inference/model-selection-guide.md",
    checkedOn: CHECKED,
    verification: "official-excerpt",
    notes: [],
  },

  // ---------------- DeepSeek ----------------
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    role: "flagship",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.66, outputPerM: 1.98, cacheReadPerM: 0.022 }],
    caching: { automaticCaching: true, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: null,
    peakPricing: { multiplier: 2 },
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Peak-hour prices are 2x the off-peak prices listed (weekdays 01:00-04:00 and 06:00-10:00 UTC)."],
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash",
    role: "small",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.15, outputPerM: 0.6, cacheReadPerM: 0.003 }],
    caching: { automaticCaching: true, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: null,
    peakPricing: { multiplier: 2 },
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Peak-hour prices are 2x the off-peak prices listed (weekdays 01:00-04:00 and 06:00-10:00 UTC)."],
  },

  // ---------------- Together AI (hosted open-weight models) ----------------
  {
    id: "moonshotai/Kimi-K3",
    provider: "together",
    name: "Kimi K3 (Together AI)",
    role: "flagship",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 3, outputPerM: 15, cacheReadPerM: 0.3 }],
    caching: { automaticCaching: null, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: null,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Open-weight model hosted by Together AI. Batch prices are not verified."],
  },
  {
    id: "zai-org/GLM-5.3",
    provider: "together",
    name: "GLM-5.3 (Together AI)",
    role: "mid",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 1.26, outputPerM: 3.96, cacheReadPerM: 0.234 }],
    caching: { automaticCaching: null, minPrefixTokens: null, lifetimeMinutes: 5, lifetimeDocumented: false },
    batch: null,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Open-weight model hosted by Together AI. Batch prices are not verified."],
  },
  {
    id: "Qwen/Qwen3.5-9B",
    provider: "together",
    name: "Qwen3.5 9B (Together AI)",
    role: "small",
    status: "ga",
    rates: [{ effectiveFrom: null, inputPerM: 0.17, outputPerM: 0.25 }],
    caching: null,
    batch: null,
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedOn: CHECKED,
    verification: "full-page",
    notes: ["Open-weight model hosted by Together AI. No cached-input price is listed."],
  },
];

const BY_ID = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id: string): ModelEntry | undefined {
  return BY_ID.get(id);
}

export function modelsForProvider(provider: ProviderId): ModelEntry[] {
  return MODELS.filter((m) => m.provider === provider);
}

/** The rate card in force on a given date (YYYY-MM-DD). Later effectiveFrom dates win. */
export function rateAt(model: ModelEntry, asOf: string): RateCard {
  let current = model.rates[0];
  for (const card of model.rates) {
    if (card.effectiveFrom === null || card.effectiveFrom <= asOf) current = card;
  }
  return current;
}

/**
 * Should "we already use prompt caching" start ticked for this model?
 * Yes when the provider caches by default (or we could not verify that it doesn't), because then a
 * "you could add caching" saving would probably be one the team already gets. No for opt-in providers
 * (Anthropic) and for models with no verified cache price (no saving can be claimed either way).
 */
export function cachingDefaultFor(modelId: string): boolean {
  const caching = getModel(modelId)?.caching;
  return !!caching && caching.automaticCaching === true;
}

/** The model a user gets by default when they pick a provider: its mid-tier model, else flagship. */
export function defaultModelFor(provider: ProviderId): ModelEntry {
  const list = modelsForProvider(provider).filter((m) => !m.legacy);
  return list.find((m) => m.role === "mid") ?? list.find((m) => m.role === "flagship") ?? list[0];
}
