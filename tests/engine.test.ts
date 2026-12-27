import { describe, expect, it } from "vitest";
import { getModel, MODELS } from "@/lib/data/models";
import { tierFor } from "@/lib/data/tiers";
import { modelCost } from "@/lib/engine/cost";
import { optimizeAll, optimizeWorkload } from "@/lib/engine/optimize";
import { DEFAULT_ASSUMPTIONS, PROVIDERS, QUALITY_LEVELS, TASK_TYPES } from "@/lib/types";
import { validateDrafts } from "@/lib/draft";
import { PRESETS } from "@/lib/presets";
import { makeWorkload } from "./helpers";

const ASOF = "2026-12-23";
const A = DEFAULT_ASSUMPTIONS;

describe("baseline cost (verified prices x your volumes)", () => {
  it("prices the Support Bot example at exactly $320.00 a month on Claude Sonnet 5.5", () => {
    // input: 40,000 x 2,500 x $2 / 1M = $200 ; output: 40,000 x 300 x $10 / 1M = $120
    const line = optimizeWorkload(makeWorkload(), A, ASOF);
    expect(line.steps.c0).toBe(320);
  });

  it("is deterministic: the same input gives the same output", () => {
    const first = optimizeAll([makeWorkload()], A, ASOF);
    const second = optimizeAll([makeWorkload()], A, ASOF);
    expect(second).toEqual(first);
  });
});

describe("prompt caching uses provider-specific read AND write prices", () => {
  it("corrected Support Bot example: caching at a 90% hit rate costs $187.20, saving $132.80", () => {
    // fresh input   20,000,000 tokens x $2.00  = $ 40.00
    // cache writes   8,000,000 tokens x $2.50  = $ 20.00   (4,000 misses x 2,000 prefix tokens)
    // cache reads   72,000,000 tokens x $0.10  = $  7.20   (36,000 hits  x 2,000 prefix tokens)
    // output        12,000,000 tokens x $10.00 = $120.00
    const sonnet = getModel("claude-sonnet-5-5")!;
    const result = modelCost(
      sonnet,
      { requests: 40_000, inputTokens: 2_500, outputTokens: 300, prefixPct: 80 },
      { useCaching: true, hitRatePct: 90, batchSharePct: 0, asOf: ASOF, peakSharePct: 0 },
    );
    const parts = Object.fromEntries(result.segments[0].parts.map((p) => [p.label, p]));
    expect(parts["Fresh input"].tokens).toBe(20_000_000);
    expect(parts["Cache writes (misses)"].tokens).toBe(8_000_000);
    expect(parts["Cache reads (hits)"].tokens).toBe(72_000_000);
    expect(parts["Output"].tokens).toBe(12_000_000);
    expect(parts["Fresh input"].cost).toBeCloseTo(40, 6);
    expect(parts["Cache writes (misses)"].cost).toBeCloseTo(20, 6);
    expect(parts["Cache reads (hits)"].cost).toBeCloseTo(7.2, 6);
    expect(parts["Output"].cost).toBeCloseTo(120, 6);
    expect(result.total).toBeCloseTo(187.2, 6);

    // The same example through the whole engine (frontier requirement => no cheaper model qualifies).
    const line = optimizeWorkload(makeWorkload({ overrides: { cacheHitRatePct: 90 } }), A, ASOF);
    expect(line.plan.kind).toBe("keep");
    expect(line.steps.c2).toBe(187.2);
    expect(line.levers.caching).toBe(132.8);
  });

  it("derives the same 90% hit rate from traffic frequency when you do not override it", () => {
    const line = optimizeWorkload(makeWorkload(), A, ASOF);
    expect(line.steps.c2).toBe(187.2);
  });

  it("claims NO caching saving when a 0% hit rate would make caching dearer than the baseline", () => {
    // All 40,000 requests would be cache writes at $2.50 instead of $2.00: $360 > $320.
    const line = optimizeWorkload(makeWorkload({ overrides: { cacheHitRatePct: 0 } }), A, ASOF);
    expect(line.steps.c2).toBe(320);
    expect(line.levers.caching).toBe(0);
  });

  it("does not cache a prefix that is below the provider's minimum size", () => {
    // 800 input tokens x 50% = 400-token prefix, under Anthropic's 512 minimum.
    const line = optimizeWorkload(makeWorkload({ inputTokens: 800, prefixPct: 50 }), A, ASOF);
    expect(line.levers.caching).toBe(0);
    expect(line.notes.join(" ")).toMatch(/below the 512-token minimum/);
  });

  it("claims no caching saving for a model whose cache price is not verified (GPT-6 Luna)", () => {
    const line = optimizeWorkload(
      makeWorkload({ provider: "openai", modelId: "gpt-6-luna", quality: "cheapest", prefixPct: 90, inputTokens: 4000 }),
      A,
      ASOF,
    );
    const luna = line.alternatives.find((a) => a.modelId === "gpt-6-luna");
    expect(luna?.monthlyCost).toBe(line.steps.c0);
  });
});

describe("price bands and dates", () => {
  it("charges Claude Haiku 5.5 five times more per token once the prompt passes 100,000 tokens", () => {
    const haiku = getModel("claude-haiku-5-5")!;
    const base = { useCaching: false, batchSharePct: 0, asOf: ASOF, peakSharePct: 0 };
    const short = modelCost(haiku, { requests: 1, inputTokens: 100_000, outputTokens: 1_000, prefixPct: 0 }, base);
    const long = modelCost(haiku, { requests: 1, inputTokens: 101_000, outputTokens: 1_000, prefixPct: 0 }, base);
    expect(short.total).toBeCloseTo(0.0105, 6);
    expect(long.total).toBeCloseTo(0.053, 6);
  });

  it("applies Gemini 3.6 Flash's published price change on 1 January 2027", () => {
    const flash = getModel("gemini-3.6-flash")!;
    const usage = { requests: 1_000_000, inputTokens: 1_000, outputTokens: 0, prefixPct: 0 };
    const opts = { useCaching: false, batchSharePct: 0, peakSharePct: 0 };
    const before = modelCost(flash, usage, { ...opts, asOf: "2026-12-31" });
    const after = modelCost(flash, usage, { ...opts, asOf: "2027-01-01" });
    expect(before.total).toBeCloseTo(750, 4); // 1,000M tokens x $0.75
    expect(after.total).toBeCloseTo(1500, 4); // 1,000M tokens x $1.50
  });

  it("blends DeepSeek peak and off-peak prices using the peak-share assumption", () => {
    const flash = getModel("deepseek-flash")!;
    const usage = { requests: 1_000_000, inputTokens: 1_000, outputTokens: 0, prefixPct: 0 };
    const opts = { useCaching: false, batchSharePct: 0, asOf: ASOF };
    expect(modelCost(flash, usage, { ...opts, peakSharePct: 0 }).total).toBeCloseTo(150, 4);
    expect(modelCost(flash, usage, { ...opts, peakSharePct: 100 }).total).toBeCloseTo(300, 4);
  });
});

describe("batch pricing is provider-specific and only for traffic that can wait", () => {
  it("halves the cost of waitable traffic on a model with verified batch pricing", () => {
    const line = optimizeWorkload(
      makeWorkload({ inputTokens: 400, prefixPct: 0, waitPct: 100, requestsPerMonth: 100_000 }),
      A,
      ASOF,
    );
    expect(line.steps.c3).toBe(roundHalf(line.steps.c2));
    expect(line.levers.batch).toBeGreaterThan(0);
  });

  it("applies no batch discount to a model without verified batch pricing", () => {
    const line = optimizeWorkload(
      makeWorkload({ provider: "mistral", modelId: "mistral-small-2603", waitPct: 100, quality: "frontier" }),
      A,
      ASOF,
    );
    expect(line.levers.batch).toBe(0);
  });

  it("applies no batch discount when nothing can wait", () => {
    const line = optimizeWorkload(makeWorkload({ waitPct: 0 }), A, ASOF);
    expect(line.levers.batch).toBe(0);
  });
});

function roundHalf(value: number): number {
  return Math.round(value * 50) / 100;
}

describe("model downgrade respects quality tiers", () => {
  it("never recommends a model whose tier is below the 'frontier' requirement", () => {
    for (const task of TASK_TYPES) {
      const line = optimizeWorkload(
        makeWorkload({ provider: "openai", modelId: "gpt-6.3-astra", taskType: task, quality: "frontier" }),
        A,
        ASOF,
      );
      for (const alt of line.alternatives) {
        if (alt.isCurrent) continue;
        expect(tierFor(alt.modelId, task)).toBe(3);
      }
    }
  });

  it("never sends frontier workloads to a small model through routing", () => {
    const line = optimizeWorkload(
      makeWorkload({ provider: "openai", modelId: "gpt-6.3-astra", quality: "frontier", overrides: { routingSharePct: 90 } }),
      A,
      ASOF,
    );
    expect(line.plan.kind).not.toBe("route");
    expect(line.levers.routing).toBe(0);
  });

  it("recommends a cheaper qualifying model for a classification job on a frontier model", () => {
    const line = optimizeWorkload(classificationJob(), A, ASOF);
    expect(line.plan.kind).toBe("switch");
    expect(tierFor(line.plan.modelId, "classification")).toBeGreaterThanOrEqual(1);
    expect(line.steps.c3).toBeLessThan(line.steps.c0);
  });

  it("returns up to three alternatives, each meeting the quality requirement", () => {
    const line = optimizeWorkload(classificationJob({ quality: "good_enough" }), A, ASOF);
    expect(line.alternatives.length).toBeLessThanOrEqual(3);
    expect(line.alternatives.length).toBeGreaterThan(0);
    for (const alt of line.alternatives) expect(alt.tier).toBeGreaterThanOrEqual(2);
  });
});

function classificationJob(overrides = {}) {
  // The "nightly ticket tagging" example: 200,000 requests, 800 input and 50 output tokens, all can wait.
  return makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    inputTokens: 800,
    outputTokens: 50,
    taskType: "classification",
    quality: "cheapest",
    prefixPct: 50,
    waitPct: 100,
    ...overrides,
  });
}

describe("I6: routing is honest about sending traffic to a weaker model", () => {
  function routeLines() {
    const found = [];
    for (const m of MODELS) for (const t of TASK_TYPES) for (const q of QUALITY_LEVELS) for (const requests of [2000, 50_000, 2_000_000]) {
      const line = optimizeWorkload(makeWorkload({ provider: m.provider, modelId: m.id, taskType: t, quality: q, requestsPerMonth: requests, inputTokens: 1500, outputTokens: 300, prefixPct: 30 }), A, ASOF);
      if (line.plan.kind === "route") found.push({ line, quality: q, task: t });
    }
    return found;
  }

  it("when the routed-to model is below the quality requirement, the reason and assumptions say so", () => {
    const routes = routeLines();
    expect(routes.length).toBeGreaterThan(0);
    let warned = 0;
    for (const { line, quality, task } of routes) {
      const tier = tierFor(line.plan.routeToModelId!, task)!;
      const required = { frontier: 3, good_enough: 2, cheapest: 1 }[quality];
      const hasWarning = /below your "[a-z ]+" requirement/.test(line.reason);
      expect(hasWarning, `${line.plan.routeToModelName} ${task} ${quality}`).toBe(tier < required);
      if (tier < required) {
        warned++;
        expect(line.assumptions.join(" ")).toMatch(/below your/);
      }
    }
    expect(warned).toBeGreaterThan(0);
  });

  it("never describes the routing split as 'typical' (it is our judgment, and the text says so)", () => {
    for (const { line } of routeLines()) {
      const text = line.assumptions.join(" ");
      expect(text).not.toMatch(/typical/i);
      expect(text).toMatch(/our judgment/);
      expect(text).toMatch(/not measured data/);
    }
  });

  it("never routes 'must stay frontier' workloads", () => {
    for (const { quality } of routeLines()) expect(quality).not.toBe("frontier");
  });
});

describe("I4: batch and caching are combined only where the provider documents it", () => {
  const usage = { requests: 100_000, inputTokens: 5000, outputTokens: 200, prefixPct: 80 };
  const base = { asOf: ASOF, peakSharePct: 0, hitRatePct: 90 };

  it("Mistral Large 4 (stacking unconfirmed): batch traffic gets the CHEAPER of batch or cache, never both", () => {
    const model = getModel("mistral-large-4")!;
    const batchOnly = modelCost(model, usage, { ...base, useCaching: false, batchSharePct: 100 }).total;
    const cacheOnly = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 0 }).total;
    const both = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 100 }).total;
    expect(both).toBeCloseTo(Math.min(batchOnly, cacheOnly), 6);
    // The impossible "both" discount would be strictly cheaper, so the guard is actually doing something here:
    const naive = (cacheOnly * 0.5);
    expect(both).toBeGreaterThan(naive);
  });

  it("Anthropic (stacking documented): batch halves the cached price too", () => {
    const model = getModel("claude-sonnet-5-5")!;
    const cached = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 0 }).total;
    const cachedBatch = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 100 }).total;
    expect(cachedBatch).toBeCloseTo(cached * 0.5, 6);
  });

  it("OpenAI: the 50% batch rate also applies to cache reads and writes (per the Standard rate table)", () => {
    const model = getModel("gpt-6.2-sol")!;
    const cached = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 0 }).total;
    const cachedBatch = modelCost(model, usage, { ...base, useCaching: true, batchSharePct: 100 }).total;
    expect(cachedBatch).toBeCloseTo(cached * 0.5, 6);
  });

  it("models without verified batch pricing never get a batch discount, with or without caching", () => {
    for (const id of ["mistral-small-2603", "deepseek-flash", "moonshotai/Kimi-K3"]) {
      const model = getModel(id)!;
      const noBatch = modelCost(model, usage, { ...base, useCaching: false, batchSharePct: 0 }).total;
      const asked = modelCost(model, usage, { ...base, useCaching: false, batchSharePct: 100 }).total;
      expect(asked, id).toBe(noBatch);
    }
  });

  it("Gemini implicit cache reads combine with published batch prices", () => {
    const cacheableUsage = { ...usage, inputTokens: 6000, prefixPct: 100 };
    for (const id of ["gemini-3.6-flash", "gemini-3.5-flash-lite"]) {
      const model = getModel(id)!;
      const standard = modelCost(model, cacheableUsage, { ...base, useCaching: true, batchSharePct: 0 }).total;
      const batch = modelCost(model, cacheableUsage, { ...base, useCaching: true, batchSharePct: 100 }).total;
      expect(batch, id).toBeCloseTo(standard * 0.5, 6);
    }
    const carbonBatch = modelCost(getModel("gemini-4-carbon")!, cacheableUsage, { ...base, useCaching: true, batchSharePct: 100 });
    expect(carbonBatch.segments[0].parts.find((part) => part.label === "Cache reads (hits)")?.perM).toBe(0.1);
    expect(carbonBatch.segments[0].parts.find((part) => part.label === "Cache writes (misses)")?.perM).toBe(2);
  });

  it("Gemini 4 bills standard cache writes at 1.25x from 2027-01-12 but keeps batch cache writes free", () => {
    const model = getModel("gemini-4-carbon")!;
    const cacheableUsage = { ...usage, inputTokens: 6000, prefixPct: 100 };
    const standard = modelCost(model, cacheableUsage, { asOf: "2027-01-12", peakSharePct: 0, hitRatePct: 0, useCaching: true, batchSharePct: 0 });
    const batch = modelCost(model, cacheableUsage, { asOf: "2027-01-12", peakSharePct: 0, hitRatePct: 0, useCaching: true, batchSharePct: 100 });
    expect(standard.segments[0].parts.find((part) => part.label === "Cache writes (misses)")?.perM).toBe(5);
    expect(batch.segments[0].parts.find((part) => part.label === "Cache writes (misses)")?.perM).toBe(2);
  });
});

describe("I3: the model you use today is always one of the options shown", () => {
  it("is included for every example preset (it was missing for two of them)", () => {
    for (const preset of PRESETS) {
      const outcome = validateDrafts([preset.build()]);
      const line = optimizeWorkload(outcome.workloads[0], A, ASOF);
      expect(line.alternatives.filter((a) => a.isCurrent), preset.title).toHaveLength(1);
      expect(line.alternatives.length, preset.title).toBeLessThanOrEqual(3);
    }
  });

  it("holds across 300 random workloads, keeps cheapest-first order, and never shows duplicates", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
    for (let i = 0; i < 300; i++) {
      const model = pick(MODELS);
      const line = optimizeWorkload(
        makeWorkload({ provider: model.provider, modelId: model.id, taskType: pick(TASK_TYPES), quality: pick(QUALITY_LEVELS), requestsPerMonth: Math.floor(10 ** (2 + rand() * 6)), inputTokens: Math.floor(10 ** (2 + rand() * 4)), prefixPct: Math.floor(rand() * 101), waitPct: Math.floor(rand() * 101) }),
        A,
        ASOF,
      );
      const ids = line.alternatives.map((a) => a.modelId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(line.alternatives.filter((a) => a.isCurrent)).toHaveLength(1);
      expect(line.alternatives.length).toBeLessThanOrEqual(3);
      for (let k = 1; k < line.alternatives.length; k++) expect(line.alternatives[k].monthlyCost).toBeGreaterThanOrEqual(line.alternatives[k - 1].monthlyCost);
    }
  });

  it("marks the current model as the recommendation when staying put is the advice", () => {
    const line = optimizeWorkload(makeWorkload({ provider: "mistral", modelId: "ministral-3b-2512", taskType: "classification", quality: "cheapest", requestsPerMonth: 1000, inputTokens: 200, outputTokens: 10, prefixPct: 0 }), A, ASOF);
    expect(line.plan.kind).toBe("keep");
    expect(line.alternatives.find((a) => a.isCurrent)?.isRecommended).toBe(true);
  });
});

describe("levers are applied in order and never double-counted", () => {
  it("shows that stacking every lever on the ORIGINAL bill would claim more than the bill", () => {
    const w = classificationJob();
    const line = optimizeWorkload(w, A, ASOF);

    // The engine's path: $1,680.00 -> $21.00 (cheaper model) -> $21.00 (prefix too short to cache) -> $10.50 (batch).
    expect(line.steps.c0).toBe(1680);
    expect(line.steps.c1).toBe(21);
    expect(line.steps.c2).toBe(21);
    expect(line.steps.c3).toBe(10.5);
    expect(line.levers.downgrade).toBe(1659);
    expect(line.levers.batch).toBe(10.5);
    expect(line.savings).toBe(1669.5);

    // The naive path prices batch on the ORIGINAL model as well: $1,659 + $840 = $2,499 > the $1,680 bill.
    const astra = getModel("gpt-6.3-astra")!;
    const naiveBatchSaving =
      modelCost(astra, { requests: 200_000, inputTokens: 800, outputTokens: 50, prefixPct: 50 }, { useCaching: false, batchSharePct: 0, asOf: ASOF, peakSharePct: 0 }).total -
      modelCost(astra, { requests: 200_000, inputTokens: 800, outputTokens: 50, prefixPct: 50 }, { useCaching: false, batchSharePct: 100, asOf: ASOF, peakSharePct: 0 }).total;
    expect(1659 + naiveBatchSaving).toBeGreaterThan(line.steps.c0);
    expect(line.savings).toBeLessThanOrEqual(line.steps.c0);
  });

  it("does not price caching on a model that has been replaced", () => {
    // Fable (caching-capable) -> a cheaper model: caching must be priced on the NEW model, not Fable.
    const line = optimizeWorkload(
      makeWorkload({ provider: "anthropic", modelId: "claude-fable-5-2", taskType: "classification", quality: "cheapest" }),
      A,
      ASOF,
    );
    expect(line.plan.kind).toBe("switch");
    const optimizedModels = line.math.recommended.map((r) => r.modelId);
    expect(optimizedModels).not.toContain("claude-fable-5-2");
  });

  it("keeps the committed-capacity discount separate and never above the bill", () => {
    const result = optimizeAll([classificationJob()], A, ASOF);
    const t = result.totals;
    expect(t.optimizedWithMeterlineMonthly).toBeCloseTo(t.optimizedMonthly * 0.8, 2);
    expect(t.monthlySavings + t.meterlineExtraMonthly).toBeLessThanOrEqual(t.currentMonthly);
  });

  it("makes lever amounts add up exactly to the total saving", () => {
    const result = optimizeAll([classificationJob(), makeWorkload({ waitPct: 40 })], A, ASOF);
    const l = result.totals.levers;
    expect(l.downgrade + l.routing + l.caching + l.batch).toBeCloseTo(result.totals.monthlySavings, 2);
    expect(result.totals.currentMonthly - result.totals.optimizedMonthly).toBeCloseTo(result.totals.monthlySavings, 2);
  });

  it("reports honestly when an efficient setup has nothing to save", () => {
    const line = optimizeWorkload(
      makeWorkload({
        provider: "mistral",
        modelId: "ministral-3b-2512",
        taskType: "classification",
        quality: "cheapest",
        requestsPerMonth: 1000,
        inputTokens: 200,
        outputTokens: 10,
        prefixPct: 0,
      }),
      A,
      ASOF,
    );
    expect(line.savings).toBe(0);
    expect(optimizeAll([makeWorkload({ provider: "mistral", modelId: "ministral-3b-2512", taskType: "classification", quality: "cheapest", requestsPerMonth: 1000, inputTokens: 200, outputTokens: 10, prefixPct: 0 })], A, ASOF).band).toBe("low");
  });
});

describe("property check: savings can never exceed the original bill", () => {
  /** A tiny seeded random number generator so the test is repeatable. */
  function rng(seed: number) {
    let state = seed;
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
  }

  it("holds for 400 random workloads across every model, task and quality level", () => {
    const random = rng(42);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
    for (let i = 0; i < 400; i++) {
      const model = pick(MODELS);
      const w = makeWorkload({
        provider: model.provider,
        modelId: model.id,
        requestsPerMonth: Math.floor(10 ** (1 + random() * 8)),
        inputTokens: Math.floor(10 ** (1 + random() * 5)),
        outputTokens: Math.floor(10 ** (random() * 4)),
        taskType: pick(TASK_TYPES),
        quality: pick(QUALITY_LEVELS),
        prefixPct: Math.floor(random() * 101),
        waitPct: Math.floor(random() * 101),
        alreadyCaching: random() < 0.3,
        alreadyBatching: random() < 0.3,
      });
      const line = optimizeWorkload(w, { ...A, meterlineDiscountPct: Math.floor(random() * 40) }, ASOF);
      const s = line.steps;
      expect(s.c0).toBeGreaterThanOrEqual(s.c1);
      expect(s.c1).toBeGreaterThanOrEqual(s.c2);
      expect(s.c2).toBeGreaterThanOrEqual(s.c3);
      expect(s.c3).toBeGreaterThanOrEqual(s.c4);
      expect(s.c4).toBeGreaterThanOrEqual(0);
      const leverTotal = line.levers.downgrade + line.levers.routing + line.levers.caching + line.levers.batch;
      expect(leverTotal).toBeCloseTo(s.c0 - s.c3, 2);
      expect(line.savings).toBeLessThanOrEqual(s.c0);
    }
  });

  it("covers every provider group required by the assignment", () => {
    for (const provider of PROVIDERS) expect(MODELS.some((m) => m.provider === provider)).toBe(true);
  });
});
