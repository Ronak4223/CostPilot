/**
 * Price-accuracy tests (audit item I11).
 *
 * The audit showed that a typo in a model price (for example Fable's output price 40 -> 400) passed every
 * other test. These tests close that gap in two independent ways:
 *
 *   1. PINNED SNAPSHOT: the table below is a second, separately typed copy of every price, taken from the
 *      providers' pages on the check date. If models.ts changes, this table must change in the same commit,
 *      which forces a deliberate look at the source.
 *   2. DOCUMENT CROSS-CHECK: every number in a model's rate card must appear on that model's lines in
 *      PRICING_SOURCES.md, so code and documentation cannot silently disagree.
 *
 * To change a price on purpose: re-read the provider page, update models.ts, PRICING_SOURCES.md and the snapshot.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getModel, MODELS, rateAt } from "@/lib/data/models";

interface Expected {
  input: number;
  output: number;
  read?: number;
  write?: number;
  long?: { above: number; input: number; output: number; read?: number; write?: number };
  minPrefix?: number | null;
  batch?: number | null;
}

/** USD per 1M tokens. Source pages are listed in PRICING_SOURCES.md. */
const SNAPSHOT: Record<string, Expected> = {
  "claude-fable-5-2": { input: 8, output: 40, read: 0.2, write: 10, minPrefix: 512, batch: 0.5 },
  "claude-opus-5-6": { input: 4, output: 20, read: 0.2, write: 5, minPrefix: null, batch: 0.5 },
  "claude-sonnet-5-6": { input: 2, output: 10, read: 0.1, write: 2.5, minPrefix: null, batch: 0.5 },
  "claude-opus-5-5": { input: 4, output: 20, read: 0.2, write: 5, minPrefix: 512, batch: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10, read: 0.1, write: 2.5, minPrefix: 512, batch: 0.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, read: 0.01, write: 0.125, long: { above: 100_000, input: 0.5, output: 2.5, read: 0.05, write: 0.625 }, minPrefix: 512, batch: 0.5 },
  "gpt-6.3-astra": { input: 8, output: 40, read: 0.4, write: 10, long: { above: 272_000, input: 16, output: 60, read: 0.8, write: 20 }, minPrefix: 1024, batch: 0.5 },
  "gpt-6.2-sol": { input: 2, output: 10, read: 0.1, write: 2.5, long: { above: 272_000, input: 4, output: 15, read: 0.2, write: 5 }, minPrefix: 1024, batch: 0.5 },
  "gpt-6.1-terra": { input: 1, output: 5, read: 0.05, write: 1.25, long: { above: 272_000, input: 2, output: 7.5, read: 0.1, write: 2.5 }, minPrefix: 1024, batch: 0.5 },
  "gpt-6-luna": { input: 0.1, output: 0.5, batch: 0.5 },
  "gemini-4-carbon": { input: 4, output: 20, read: 0.2, minPrefix: 4096, batch: 0.5 },
  "gemini-3.6-flash": { input: 0.75, output: 3.75, read: 0.075, minPrefix: 4096, batch: 0.5 },
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5, read: 0.03, minPrefix: 4096, batch: 0.5 },
  "mistral-large-4": { input: 0.7, output: 2.1, read: 0.07, minPrefix: null, batch: 0.5 },
  "mistral-small-2603": { input: 0.15, output: 0.6, batch: null },
  "ministral-3b-2512": { input: 0.1, output: 0.1, batch: null },
  "deepseek-v4-pro": { input: 0.66, output: 1.98, read: 0.022, minPrefix: null, batch: null },
  "deepseek-flash": { input: 0.15, output: 0.6, read: 0.003, minPrefix: null, batch: null },
  "moonshotai/Kimi-K3": { input: 3, output: 15, read: 0.3, minPrefix: null, batch: null },
  "zai-org/GLM-5.3": { input: 1.26, output: 3.96, read: 0.234, minPrefix: null, batch: null },
  "Qwen/Qwen3.5-9B": { input: 0.17, output: 0.25, batch: null },
};

describe("catalogue prices match the pinned snapshot", () => {
  it("the snapshot and the catalogue list exactly the same models", () => {
    expect(Object.keys(SNAPSHOT).sort()).toEqual(MODELS.map((m) => m.id).sort());
  });

  for (const [id, want] of Object.entries(SNAPSHOT)) {
    it(`${id}: base rates, cache rates, long-prompt band, cache minimum and batch factor`, () => {
      const model = getModel(id)!;
      const card = model.rates[0];
      expect(card.inputPerM, "input").toBe(want.input);
      expect(card.outputPerM, "output").toBe(want.output);
      expect(card.cacheReadPerM, "cache read").toBe(want.read);
      expect(card.cacheWritePerM, "cache write").toBe(want.write);
      if (want.long) {
        expect(card.longPrompt, "long-prompt band").toEqual({ aboveTokens: want.long.above, inputPerM: want.long.input, outputPerM: want.long.output, cacheReadPerM: want.long.read, cacheWritePerM: want.long.write });
      } else {
        expect(card.longPrompt, "no long-prompt band").toBeUndefined();
      }
      if (want.minPrefix !== undefined) expect(model.caching?.minPrefixTokens, "cache minimum").toBe(want.minPrefix);
      else expect(model.caching, "no verified caching").toBeNull();
      expect(model.batch?.factor ?? null, "batch factor").toBe(want.batch ?? null);
    });
  }

  it("batch-plus-caching stacking flags match what each provider documents (I4)", () => {
    // Anthropic: documented explicitly. OpenAI: the 50% applies to every column of the Standard rate table
    // (our reading, recorded in PRICING_SOURCES.md). Mistral: unconfirmed, so never combined.
    for (const id of ["claude-fable-5-2", "claude-opus-5-6", "claude-sonnet-5-6", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) expect(getModel(id)!.batch?.stacksWithCaching, id).toBe(true);
    for (const id of ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"]) expect(getModel(id)!.batch?.stacksWithCaching, id).toBe(true);
    for (const id of ["gemini-4-carbon", "gemini-3.6-flash", "gemini-3.5-flash-lite"]) expect(getModel(id)!.batch?.stacksWithCaching, id).toBe(true);
    expect(getModel("mistral-large-4")!.batch?.stacksWithCaching).toBe(false);
  });

  it("Gemini 3.6 Flash follows Google's published price change on 2027-01-01", () => {
    const model = getModel("gemini-3.6-flash")!;
    expect(rateAt(model, "2026-12-31")).toMatchObject({ inputPerM: 0.75, outputPerM: 3.75, cacheReadPerM: 0.075 });
    expect(rateAt(model, "2027-01-01")).toMatchObject({ inputPerM: 1.5, outputPerM: 7.5, cacheReadPerM: 0.15 });
  });

  it("Gemini 4 Carbon applies the published cache-write surcharge from 2027-01-12", () => {
    const model = getModel("gemini-4-carbon")!;
    expect(rateAt(model, "2027-01-11").cacheWritePerM).toBeUndefined();
    expect(rateAt(model, "2027-01-12")).toMatchObject({ inputPerM: 4, cacheReadPerM: 0.2, cacheWritePerM: 5 });
    expect(rateAt(model, "2027-01-12").batchCacheWritePerM).toBe(2);
    expect(model.batch).toMatchObject({ factor: 0.5, stacksWithCaching: true });
  });

  it("Mistral Large 4 is marked GA, matching Mistral's model page", () => {
    expect(getModel("mistral-large-4")?.status).toBe("ga");
  });

  it("Opus 5.5 and Sonnet 5.5 are marked legacy (superseded by the 5.6 models at the same price); nothing else is", () => {
    expect(MODELS.filter((m) => m.legacy).map((m) => m.id).sort()).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
    expect(getModel("claude-opus-5-6")!.rates[0].inputPerM).toBe(getModel("claude-opus-5-5")!.rates[0].inputPerM);
    expect(getModel("claude-sonnet-5-6")!.rates[0].outputPerM).toBe(getModel("claude-sonnet-5-5")!.rates[0].outputPerM);
  });

  it("DeepSeek peak pricing is exactly 2x the listed off-peak rates", () => {
    for (const id of ["deepseek-v4-pro", "deepseek-flash"]) expect(getModel(id)!.peakPricing).toEqual({ multiplier: 2 });
  });
});

describe("PRICING_SOURCES.md agrees with the catalogue, model by model", () => {
  const doc = fs.readFileSync(path.join(process.cwd(), "PRICING_SOURCES.md"), "utf8").replace(/\r\n/g, "\n");

  function numbersOnLinesFor(id: string): number[] {
    return doc
      .split("\n")
      .filter((line) => line.includes(`\`${id}\``))
      .flatMap((line) => [...line.matchAll(/\$([0-9]+(?:\.[0-9]+)?)/g)].map((m) => Number(m[1])));
  }

  for (const model of MODELS) {
    it(`${model.id}: every rate in its rate cards appears on its documentation lines`, () => {
      const documented = new Set(numbersOnLinesFor(model.id));
      expect(documented.size, `no priced lines found for ${model.id}`).toBeGreaterThan(0);
      for (const card of model.rates) {
        const values = [card.inputPerM, card.outputPerM, card.cacheReadPerM, card.cacheWritePerM];
        if (card.longPrompt) values.push(card.longPrompt.inputPerM, card.longPrompt.outputPerM, card.longPrompt.cacheReadPerM, card.longPrompt.cacheWritePerM);
        for (const value of values) {
          if (value === undefined) continue;
          expect(documented.has(value), `${model.id}: $${value} is in models.ts but not in PRICING_SOURCES.md`).toBe(true);
        }
      }
    });
  }
});
