/**
 * Regression tests for defects found in the pre-submission audit (C1 and C2).
 */
import { describe, expect, it } from "vitest";
import { cachingDefaultFor, MODELS } from "@/lib/data/models";
import { newDraft, validateDrafts } from "@/lib/draft";
import { optimizeWorkload } from "@/lib/engine/optimize";
import { DEFAULT_ASSUMPTIONS } from "@/lib/types";
import { PRESETS } from "@/lib/presets";
import { makeWorkload } from "./helpers";

const ASOF = "2026-12-23";

describe("C2: providers that cache automatically must not be offered 'add caching' savings by default", () => {
  it("starts 'already using caching' ticked for providers whose docs say caching is on by default", () => {
    for (const id of ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gemini-4-carbon", "gemini-3.6-flash", "gemini-3.5-flash-lite", "deepseek-v4-pro", "deepseek-flash"]) {
      expect(cachingDefaultFor(id), id).toBe(true);
    }
  });

  it("starts it unticked for Anthropic (caching needs a per-request opt-in)", () => {
    for (const id of ["claude-fable-5-2", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) {
      expect(cachingDefaultFor(id), id).toBe(false);
    }
  });

  it("does not assume unverified providers are already using caching", () => {
    for (const id of ["mistral-large-4", "moonshotai/Kimi-K3", "zai-org/GLM-5.3"]) expect(cachingDefaultFor(id), id).toBe(false);
  });

  it("is false for models with no verified cache price (no caching saving can be claimed anyway)", () => {
    for (const id of ["gpt-6-luna", "mistral-small-2603", "ministral-3b-2512", "Qwen/Qwen3.5-9B"]) expect(cachingDefaultFor(id), id).toBe(false);
  });

  it("every model with a cache rule declares what its provider does by default", () => {
    for (const model of MODELS) if (model.caching) expect([true, false, null]).toContain(model.caching.automaticCaching);
  });

  it("new form lines follow the model's default, including model chosen by a preset", () => {
    expect(newDraft().alreadyCaching).toBe(true); // default model is OpenAI
    expect(newDraft({ provider: "anthropic", modelId: "claude-sonnet-5-5" }).alreadyCaching).toBe(false);
    expect(PRESETS[2].build().alreadyCaching).toBe(false); // the coding preset runs on Anthropic
    expect(PRESETS[0].build().alreadyCaching).toBe(true); // the support-bot preset runs on OpenAI
  });

  it("an OpenAI team is no longer promised caching savings it already receives; an Anthropic team still is", () => {
    const shared = { requestsPerMonth: 40_000, inputTokens: 6_000, outputTokens: 300, taskType: "chat" as const, quality: "frontier" as const, prefixPct: 70 };
    const openai = validateDrafts([newDraft({ provider: "openai", modelId: "gpt-6.2-sol", ...shared })]);
    const anthropic = validateDrafts([newDraft({ provider: "anthropic", modelId: "claude-sonnet-5-5", ...shared })]);
    expect(openai.ok && anthropic.ok).toBe(true);
    expect(optimizeWorkload(openai.workloads[0], DEFAULT_ASSUMPTIONS, ASOF).levers.caching).toBe(0);
    expect(optimizeWorkload(anthropic.workloads[0], DEFAULT_ASSUMPTIONS, ASOF).levers.caching).toBeGreaterThan(0);
  });

  it("a user who unticks the box on an automatic provider does see the potential saving (their choice, still honest)", () => {
    const w = makeWorkload({ provider: "openai", modelId: "gpt-6.2-sol", quality: "frontier", inputTokens: 6000, prefixPct: 70, alreadyCaching: false });
    expect(optimizeWorkload(w, DEFAULT_ASSUMPTIONS, ASOF).levers.caching).toBeGreaterThan(0);
  });
});

describe("C1: a bad per-workload assumption must never block the results page", () => {
  const base = () => newDraft({ ...PRESETS[1].build() });

  it("drops out-of-range or non-numeric overrides instead of failing validation", () => {
    for (const overrides of [{ tokenRatio: 0 }, { tokenRatio: 10 }, { cacheHitRatePct: 150 }, { routingSharePct: -5 }, { cacheHitRatePct: Number.NaN }]) {
      const draft = base();
      draft.overrides = overrides;
      const outcome = validateDrafts([draft]);
      expect(outcome.ok, JSON.stringify(overrides)).toBe(true);
      expect(outcome.workloads[0].overrides).toBeUndefined();
    }
  });

  it("keeps valid overrides, and drops only the bad one when both are present", () => {
    const draft = base();
    draft.overrides = { tokenRatio: 0.5, cacheHitRatePct: 150, routingSharePct: 30 };
    const outcome = validateDrafts([draft]);
    expect(outcome.workloads[0].overrides).toEqual({ tokenRatio: 0.5, routingSharePct: 30 });
  });

  it("accepts the boundary values", () => {
    const draft = base();
    draft.overrides = { tokenRatio: 0.25, cacheHitRatePct: 0, routingSharePct: 100 };
    expect(validateDrafts([draft]).workloads[0].overrides).toEqual({ tokenRatio: 0.25, cacheHitRatePct: 0, routingSharePct: 100 });
  });
});
