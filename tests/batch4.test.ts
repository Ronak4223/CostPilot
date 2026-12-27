import { describe, expect, it } from "vitest";
import { defaultModelFor, getModel, MODELS } from "@/lib/data/models";
import { defaultHitRatePct, modelCost } from "@/lib/engine/cost";
import { optimizeWorkload } from "@/lib/engine/optimize";
import { buildSystemPrompt } from "@/lib/intake/prompt";
import { ensureSchema, type Db } from "@/lib/server/db";
import { readJsonBody } from "@/lib/server/requestGuard";
import { handleCreateReport } from "@/lib/server/reportService";
import { handleIntake } from "@/lib/intake/service";
import { DEFAULT_ASSUMPTIONS, QUALITY_LEVELS, TASK_TYPES } from "@/lib/types";
import { makeWorkload } from "./helpers";
import { makeTestDb } from "./testDb";

const ASOF = "2026-12-23";
const A = DEFAULT_ASSUMPTIONS;

describe("I5: legacy models are selectable as 'today' but never recommended", () => {
  it("never appears as a recommendation, a routing target or an alternative unless it is the current model", () => {
    for (const current of MODELS) for (const task of TASK_TYPES) for (const quality of QUALITY_LEVELS) {
      const line = optimizeWorkload(makeWorkload({ provider: current.provider, modelId: current.id, taskType: task, quality, requestsPerMonth: 30_000, inputTokens: 4000, prefixPct: 60, waitPct: 50 }), A, ASOF);
      const used = [line.plan.modelId, line.plan.routeToModelId, ...line.alternatives.map((a) => a.modelId)].filter(Boolean) as string[];
      for (const id of used) if (getModel(id)!.legacy) expect(id, `${current.id} ${task} ${quality}`).toBe(current.id);
    }
  });

  it("a team on legacy Sonnet 5.5 is offered the identical-price 5.6 as an option, not told to stay on the old one by accident", () => {
    const line = optimizeWorkload(makeWorkload({ provider: "anthropic", modelId: "claude-sonnet-5-5", quality: "frontier", requestsPerMonth: 20_000 }), A, ASOF);
    expect(line.alternatives.some((a) => a.modelId === "claude-sonnet-5-6" || a.isCurrent)).toBe(true);
    expect(line.alternatives.filter((a) => a.modelId === "claude-opus-5-5")).toHaveLength(0);
  });

  it("the default model for Anthropic is the current Sonnet, not the legacy one", () => {
    expect(defaultModelFor("anthropic").id).toBe("claude-sonnet-5-6");
  });

  it("the intake prompt marks legacy models so the AI does not choose them for vague descriptions", () => {
    const prompt = buildSystemPrompt();
    expect(prompt).toMatch(/claude-sonnet-5-5 \| Claude Sonnet 5\.5 \| anthropic \| mid \| legacy/);
    expect(prompt).not.toMatch(/claude-sonnet-5-6 \|[^\n]*legacy/);
    expect(prompt).toContain('Never choose a model marked "legacy"');
  });
});

describe("OpenAI long-prompt bands now cover Sol and Terra (verified on OpenAI's pages)", () => {
  const base = { useCaching: false, batchSharePct: 0, asOf: ASOF, peakSharePct: 0 };
  it("doubles input and multiplies output by 1.5 once a prompt passes 272,000 tokens", () => {
    for (const [id, inRate, outRate] of [["gpt-6.2-sol", 2, 10], ["gpt-6.1-terra", 1, 5]] as const) {
      const model = getModel(id)!;
      const short = modelCost(model, { requests: 1, inputTokens: 272_000, outputTokens: 1000, prefixPct: 0 }, base).total;
      const long = modelCost(model, { requests: 1, inputTokens: 272_001, outputTokens: 1000, prefixPct: 0 }, base).total;
      expect(short, id).toBeCloseTo((272_000 * inRate + 1000 * outRate) / 1e6, 8);
      expect(long, id).toBeCloseTo((272_001 * inRate * 2 + 1000 * outRate * 1.5) / 1e6, 8);
    }
  });
});

describe("minor: cache hit rate is a smooth estimate with no cliff", () => {
  it("never decreases as volume grows, and adjacent volumes differ by at most a few points", () => {
    let previous = -1;
    for (let requests = 100; requests <= 200_000; requests = Math.round(requests * 1.05)) {
      const rate = defaultHitRatePct(requests, 5);
      expect(rate).toBeGreaterThanOrEqual(previous);
      if (previous >= 0) expect(rate - previous).toBeLessThanOrEqual(6);
      previous = rate;
    }
  });
  it("the Sonnet saving no longer jumps from $0 to a large number across one request (8,759 vs 8,761)", () => {
    const at = (r: number) => optimizeWorkload(makeWorkload({ provider: "anthropic", modelId: "claude-sonnet-5-5", quality: "frontier", requestsPerMonth: r }), A, ASOF).levers.caching;
    expect(Math.abs(at(8761) - at(8759))).toBeLessThan(2);
  });
  it("is capped at 90% and is near zero for very rare requests", () => {
    expect(defaultHitRatePct(10_000_000, 5)).toBe(90);
    expect(defaultHitRatePct(50, 5)).toBeLessThanOrEqual(1);
  });
});

describe("minor: public POST routes reject foreign, oversized and non-JSON requests", () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request("https://costpilot.test/api/x", { method: "POST", headers: { "content-type": "application/json", host: "costpilot.test", ...headers }, body });

  it("accepts a same-site JSON request", async () => {
    expect(await readJsonBody(post('{"a":1}', { origin: "https://costpilot.test" }), 100)).toEqual({ ok: true, body: { a: 1 } });
    expect((await readJsonBody(post('{"a":1}'), 100)).ok).toBe(true); // no Origin header (curl, same-origin fetch)
  });
  it("rejects another website's Origin (403), non-JSON content (415), oversize bodies (413) and malformed JSON (400)", async () => {
    expect(await readJsonBody(post("{}", { origin: "https://evil.example" }), 100)).toMatchObject({ ok: false, status: 403 });
    expect(await readJsonBody(post("{}", { origin: "not a url" }), 100)).toMatchObject({ ok: false, status: 403 });
    expect(await readJsonBody(post("{}", { "content-type": "text/plain" }), 100)).toMatchObject({ ok: false, status: 415 });
    expect(await readJsonBody(post(JSON.stringify({ pad: "x".repeat(500) })), 100)).toMatchObject({ ok: false, status: 413 });
    expect(await readJsonBody(post("{nope"), 100)).toMatchObject({ ok: false, status: 400 });
  });
  it("both API services apply the guard before doing any work", async () => {
    const { db } = await makeTestDb();
    const foreign = () => new Request("https://costpilot.test/api/x", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example", host: "costpilot.test" }, body: "{}" });
    expect((await handleIntake(foreign(), { db, apiKey: "k" })).status).toBe(403);
    expect((await handleCreateReport(foreign(), { db, email: {} })).status).toBe(403);
    const plain = new Request("https://costpilot.test/api/x", { method: "POST", body: "{}" });
    expect((await handleIntake(plain, { db, apiKey: "k" })).status).toBe(415);
    expect((await handleCreateReport(plain, { db, email: {} })).status).toBe(415);
  });
});

describe("minor: schema creation survives two cold starts racing", () => {
  it("retries once on a duplicate-object error and rethrows anything else", async () => {
    let calls = 0;
    const racing: Db = { query: async () => { calls++; if (calls === 1) throw Object.assign(new Error("duplicate key"), { code: "23505" }); return []; } };
    await expect(ensureSchema(racing)).resolves.toBeUndefined();
    expect(calls).toBeGreaterThan(4); // the failed statement was repeated
    const broken: Db = { query: async () => { throw Object.assign(new Error("permission denied"), { code: "42501" }); } };
    await expect(ensureSchema(broken)).rejects.toThrow("permission denied");
  });
});

describe("minor: a saved report uses the price date the visitor's estimate used", () => {
  const payload = (asOf?: string) => ({ workloads: [makeWorkload()], assumptions: A, ...(asOf ? { asOf } : {}), contact: { email: "a@b.co", intent: "save" } });
  const req = (body: unknown, ip: string) => new Request("http://localhost/api/reports", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });
  it("accepts a date within one day of the server's, and ignores a stale or invalid one", async () => {
    const { db } = await makeTestDb();
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const stored = async (asOf: string | undefined, ip: string) => {
      const res = await (await handleCreateReport(req(payload(asOf), ip), { db, email: {} })).json();
      const [row] = await db.query<{ d: string }>("select to_char(price_as_of,'YYYY-MM-DD') as d from reports where id = $1", [res.reportId]);
      return row.d;
    };
    expect(await stored(day(-1), "1.1.1.1")).toBe(day(-1));
    expect(await stored(day(-30), "2.2.2.2")).toBe(day(0));
    expect(await stored(undefined, "3.3.3.3")).toBe(day(0));
    expect((await handleCreateReport(req(payload("tomorrow"), "4.4.4.4"), { db, email: {} })).status).toBe(400);
  });
});
