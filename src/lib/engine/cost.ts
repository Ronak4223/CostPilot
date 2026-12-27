/**
 * Cost of running ONE model on ONE block of traffic.
 *
 * This file is pure arithmetic: no React, no network, no database, no AI.
 * Given the same inputs it always returns the same answer, which is what makes it testable.
 *
 * Money formula for one request (prices are per 1,000,000 tokens):
 *   cost = input_tokens * input_price / 1e6  +  output_tokens * output_price / 1e6
 * Prompt caching splits the input into "fresh" tokens and a repeated prefix. The prefix is read from
 * the cache (cheap) on a hit, or written to the cache (sometimes dearer than normal input) on a miss.
 */
import { rateAt, type ModelEntry } from "@/lib/data/models";

/** When a provider's minimum cacheable size is not confirmed we assume this (conservative: high). */
export const ASSUMED_MIN_PREFIX_TOKENS = 1024;
/** 30.4 days x 24 h x 60 min, used to turn "requests per month" into an average gap between requests. */
export const MINUTES_PER_MONTH = 43_800;

export interface Usage {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  /** 0-100 */
  prefixPct: number;
}

export interface CostOptions {
  /** Try to use prompt caching on this block of traffic. */
  useCaching: boolean;
  /** 0-100. Share of cacheable tokens that are cache hits. Default comes from traffic frequency. */
  hitRatePct?: number;
  /** 0-100. Share of requests sent through the batch API (only if the model supports it). */
  batchSharePct: number;
  asOf: string;
  /** 0-100. Share of traffic in DeepSeek peak hours. */
  peakSharePct: number;
  /** Tokens on this model per token entered by the user (tokenizers differ). Default 1. */
  tokenRatio?: number;
}

export interface CostPart {
  label: string;
  tokens: number;
  perM: number;
  cost: number;
}

export interface CostSegment {
  label: string;
  requests: number;
  parts: CostPart[];
  cost: number;
}

export interface CostResult {
  modelId: string;
  total: number;
  segments: CostSegment[];
  cachingUsed: boolean;
  hitRatePct: number;
  /** Why caching was not applied, if it was requested but could not be. */
  cachingNote?: string;
  batchUsed: boolean;
  batchNote?: string;
  /** Assumptions that were used to produce this number (shown to the user as estimates). */
  assumptions: string[];
}

/**
 * Estimated cache hit rate. If requests arrive at random, the chance that the next one comes before the cache entry
 * expires is 1 - exp(-lifetime / averageGap). We cap it at 90% because real traffic is bursty. This is a smooth
 * curve (no cliff at one particular volume) and is an ESTIMATE the user can override.
 */
export function defaultHitRatePct(requests: number, lifetimeMinutes: number): number {
  const averageGapMinutes = MINUTES_PER_MONTH / Math.max(requests, 1);
  return Math.min(90, Math.round(100 * (1 - Math.exp(-lifetimeMinutes / averageGapMinutes))));
}

export function dollars(tokens: number, perMillion: number): number {
  return (tokens * perMillion) / 1_000_000;
}

export function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

interface Prices {
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite: number;
  batchCacheWrite?: number;
}

export function modelCost(model: ModelEntry, usage: Usage, opts: CostOptions): CostResult {
  const ratio = opts.tokenRatio ?? 1;
  const inputTokens = usage.inputTokens * ratio;
  const outputTokens = usage.outputTokens * ratio;
  const assumptions: string[] = [];
  if (ratio !== 1) assumptions.push(`Token counts on ${model.name} are ${ratio}x the counts you entered (tokenizers differ).`);

  // 1. Pick the rate card for the date, and the long-prompt band if the prompt is long.
  const card = rateAt(model, opts.asOf);
  const band = card.longPrompt && inputTokens > card.longPrompt.aboveTokens ? card.longPrompt : card;

  // 2. DeepSeek peak pricing: blend off-peak and peak by the share of traffic at peak hours.
  let peak = 1;
  if (model.peakPricing) {
    peak = 1 + (opts.peakSharePct / 100) * (model.peakPricing.multiplier - 1);
    assumptions.push(`${opts.peakSharePct}% of traffic is assumed to fall in peak-price hours.`);
  }
  const prices: Prices = {
    input: band.inputPerM * peak,
    output: band.outputPerM * peak,
    cacheRead: band.cacheReadPerM === undefined ? undefined : band.cacheReadPerM * peak,
    cacheWrite: (band.cacheWritePerM ?? band.inputPerM) * peak,
    batchCacheWrite: band.batchCacheWritePerM === undefined ? undefined : band.batchCacheWritePerM * peak,
  };

  // 3. Is prompt caching possible for this model and this prefix?
  const prefixTokens = Math.floor((inputTokens * usage.prefixPct) / 100);
  let cachingEligible = false;
  let cachingNote: string | undefined;
  let hitRatePct = 0;
  if (opts.useCaching) {
    if (!model.caching || prices.cacheRead === undefined) {
      cachingNote = `No verified prompt-caching price for ${model.name}, so no caching saving is counted.`;
    } else {
      const minimum = model.caching.minPrefixTokens ?? ASSUMED_MIN_PREFIX_TOKENS;
      if (prefixTokens < minimum) {
        cachingNote = `The repeated prefix (${prefixTokens.toLocaleString("en-US")} tokens) is below the ${minimum.toLocaleString("en-US")}-token minimum for caching on ${model.name}.`;
      } else {
        cachingEligible = true;
        hitRatePct = opts.hitRatePct ?? defaultHitRatePct(usage.requests, model.caching.lifetimeMinutes);
        assumptions.push(
          `Cache hit rate ${hitRatePct}% (estimate${opts.hitRatePct === undefined ? `: estimated from how often requests arrive versus the ${model.caching.lifetimeMinutes}-minute cache lifetime${model.caching.lifetimeDocumented ? "" : ", which is itself assumed"}` : ", set by you"}).`,
        );
        if (model.caching.minPrefixTokens === null) {
          assumptions.push(`Minimum cacheable size is not confirmed in ${model.name}'s docs; ${ASSUMED_MIN_PREFIX_TOKENS.toLocaleString("en-US")} tokens assumed.`);
        }
      }
    }
  }

  const tail = model.caching?.uncachedTailTokens ?? 0;

  /** Build the cost of `requests` requests at a price multiplier (1 = standard, 0.5 = batch), cached or not. */
  const segment = (label: string, requests: number, factor: number, cached: boolean, cacheWritePerM = prices.cacheWrite * factor): CostSegment => {
    const parts: CostPart[] = [];
    if (cached && prices.cacheRead !== undefined) {
      const cacheable = Math.max(0, prefixTokens - tail);
      const fresh = inputTokens - cacheable;
      const cacheableTokens = cacheable * requests;
      const readTokens = (cacheableTokens * hitRatePct) / 100;
      parts.push({ label: "Fresh input", tokens: fresh * requests, perM: prices.input * factor, cost: 0 });
      parts.push({ label: "Cache writes (misses)", tokens: cacheableTokens - readTokens, perM: cacheWritePerM, cost: 0 });
      parts.push({ label: "Cache reads (hits)", tokens: readTokens, perM: prices.cacheRead * factor, cost: 0 });
    } else {
      parts.push({ label: "Input", tokens: inputTokens * requests, perM: prices.input * factor, cost: 0 });
    }
    parts.push({ label: "Output", tokens: outputTokens * requests, perM: prices.output * factor, cost: 0 });
    for (const part of parts) part.cost = dollars(part.tokens, part.perM);
    return { label, requests, parts, cost: parts.reduce((sum, p) => sum + p.cost, 0) };
  };

  // 4. Split the traffic into standard and batch requests.
  const batchAllowed = model.batch !== null;
  const batchShare = batchAllowed ? Math.min(Math.max(opts.batchSharePct, 0), 100) / 100 : 0;
  const batchRequests = usage.requests * batchShare;
  const standardRequests = usage.requests - batchRequests;
  const segments: CostSegment[] = [];
  if (standardRequests > 0) segments.push(segment("Standard requests", standardRequests, 1, cachingEligible));

  let batchUsed = false;
  let batchNote: string | undefined;
  if (batchRequests > 0 && model.batch) {
    batchUsed = true;
    if (cachingEligible && !model.batch.stacksWithCaching) {
      // Batch and cache discounts are not confirmed to combine: take the cheaper one, never both.
      const batchOnly = segment("Batch requests (no caching)", batchRequests, model.batch.factor, false);
      const cacheOnly = segment("Standard-rate requests with caching (batch not combined)", batchRequests, 1, true);
      segments.push(batchOnly.cost <= cacheOnly.cost ? batchOnly : cacheOnly);
      batchNote = `${model.name}: batch and caching discounts are not confirmed to combine, so the cheaper one is used for batch traffic.`;
    } else {
      segments.push(segment("Batch requests (24h)", batchRequests, model.batch.factor, cachingEligible, prices.batchCacheWrite ?? prices.cacheWrite * model.batch.factor));
    }
  } else if (opts.batchSharePct > 0 && !batchAllowed) {
    batchNote = `No verified batch price for ${model.name}, so no batch saving is counted.`;
  }

  return {
    modelId: model.id,
    total: segments.reduce((sum, s) => sum + s.cost, 0),
    segments,
    cachingUsed: cachingEligible,
    hitRatePct,
    cachingNote,
    batchUsed,
    batchNote,
    assumptions,
  };
}
