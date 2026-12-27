/**
 * The optimisation engine. It decides what to recommend for each workload line and how much that saves.
 *
 * ORDER OF OPERATIONS (this order is what prevents double-counting):
 *   C0  today's cost, including any discounts the team already uses
 *   C1  after changing the MODEL: keep it, switch to a cheaper qualifying model, or route easy requests
 *   C2  after adding PROMPT CACHING on whatever model(s) remain
 *   C3  after adding BATCH pricing for the share of requests that can wait
 *   C4  after the assumed Meterline committed-capacity discount (shown separately, never in C3)
 *
 * Why each step uses the previous step's cost, not C0:
 *   Caching savings on a model you replaced are not real, so caching is priced on the NEW model.
 *   Batch savings are priced on what is left after caching.
 *
 * Why savings can never exceed the original bill:
 *   - Every step is "the lower of (previous cost, cost with this lever)", so C0 >= C1 >= C2 >= C3.
 *   - Costs are never negative, so C3 >= 0.
 *   - Each lever's saving is the drop between two steps, so the savings add up to C0 - C3 <= C0.
 *   - A model change is only allowed if its like-for-like cost (same discounts as today) is no higher
 *     than C0, which keeps every step non-increasing.
 *   - Each cost is rounded to whole cents, so the displayed lever amounts add up exactly.
 */
import { getModel, MODELS, modelsForProvider, type ModelEntry } from "@/lib/data/models";
import { placementFor, QUALITY_MIN_TIER, tierFor, TIER_NAMES, type EvidenceKind, type Tier } from "@/lib/data/tiers";
import { TASK_LABELS } from "@/lib/labels";
import type { Assumptions, ProviderId, TaskType, Workload } from "@/lib/types";
import { modelCost, roundCents, type CostResult, type Usage } from "./cost";

/** Share of requests assumed "easy" enough for a small model, by task. A product ASSUMPTION, editable per line. */
export const DEFAULT_ROUTING_SHARE_PCT: Record<TaskType, number> = {
  classification: 60,
  chat: 50,
  summarization: 50,
  rag: 40,
  code: 25,
  agentic: 20,
};

/** A model change must save at least this share of C0 to be recommended (avoids noise recommendations). */
export const MIN_MATERIAL_SAVING_PCT = 5;
/** Assignment rule: above this many dollars a month, promote Meterline. */
export const HIGH_SAVINGS_MONTHLY = 1000;
/** Assignment rule: below this many dollars a month, say honestly that there is little to save. */
export const LOW_SAVINGS_MONTHLY = 50;

export type PlanKind = "keep" | "switch" | "route";

export interface Alternative {
  modelId: string;
  name: string;
  provider: ProviderId;
  tier: Tier;
  tierName: string;
  evidence: EvidenceKind;
  /** Estimated monthly cost on this model with caching and batch where they apply. */
  monthlyCost: number;
  /** Estimated saving versus today's cost. */
  savings: number;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeOff: string;
}

export interface LineResult {
  workloadId: string;
  taskType: TaskType;
  currentModelId: string;
  currentModelName: string;
  steps: { c0: number; c1: number; c2: number; c3: number; c4: number };
  levers: { downgrade: number; routing: number; caching: number; batch: number };
  savings: number;
  plan: {
    kind: PlanKind;
    modelId: string;
    modelName: string;
    routeToModelId?: string;
    routeToModelName?: string;
    routeSharePct?: number;
    cachingOn: boolean;
    batchSharePct: number;
  };
  reason: string;
  alternatives: Alternative[];
  /** Line-by-line arithmetic: today vs recommended. */
  math: { current: CostResult[]; recommended: CostResult[] };
  assumptions: string[];
  notes: string[];
}

export interface Totals {
  currentMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  levers: { downgrade: number; routing: number; caching: number; batch: number };
  /** Extra saving if Meterline's assumed committed-capacity discount applied on top. */
  meterlineExtraMonthly: number;
  optimizedWithMeterlineMonthly: number;
  meterlineDiscountPct: number;
}

export type SavingsBand = "high" | "medium" | "low";

export interface EngineResult {
  asOf: string;
  lines: LineResult[];
  totals: Totals;
  band: SavingsBand;
}

interface Plan {
  kind: PlanKind;
  model: ModelEntry;
  target?: ModelEntry;
  routePct?: number;
}

interface PlanEval {
  plan: Plan;
  c1: number;
  c2: number;
  c3: number;
  cachingOn: boolean;
  batchPct: number;
  finalResults: CostResult[];
  /** Explanations from lever attempts that did not apply (e.g. prefix too short to cache). */
  attemptNotes: string[];
}

const KIND_RANK: Record<PlanKind, number> = { keep: 0, route: 1, switch: 2 };

function sumCents(results: CostResult[]): number {
  return roundCents(results.reduce((sum, r) => sum + r.total, 0));
}

export function savingsBand(monthlySavings: number): SavingsBand {
  if (monthlySavings > HIGH_SAVINGS_MONTHLY) return "high";
  if (monthlySavings < LOW_SAVINGS_MONTHLY) return "low";
  return "medium";
}

export function optimizeWorkload(w: Workload, assumptions: Assumptions, asOf: string): LineResult {
  const current = getModel(w.modelId);
  if (!current) throw new Error(`Unknown model: ${w.modelId}`);

  const usage: Usage = {
    requests: w.requestsPerMonth,
    inputTokens: w.inputTokens,
    outputTokens: w.outputTokens,
    prefixPct: w.prefixPct,
  };
  const tokenRatio = w.overrides?.tokenRatio ?? 1;
  const hitOverride = w.overrides?.cacheHitRatePct;
  const alreadyBatchPct = w.alreadyBatching ? w.waitPct : 0;

  /** Cost of a plan with a given set of levers switched on. */
  const costOf = (plan: Plan, caching: boolean, batchPct: number): CostResult[] => {
    const base = { useCaching: caching, batchSharePct: batchPct, asOf, peakSharePct: assumptions.deepseekPeakSharePct, hitRatePct: hitOverride };
    if (plan.kind === "keep") return [modelCost(plan.model, usage, base)];
    if (plan.kind === "switch") return [modelCost(plan.model, usage, { ...base, tokenRatio })];
    const share = (plan.routePct ?? 0) / 100;
    const stay = modelCost(plan.model, { ...usage, requests: usage.requests * (1 - share) }, base);
    const moved = modelCost(plan.target as ModelEntry, { ...usage, requests: usage.requests * share }, { ...base, tokenRatio });
    return [stay, moved];
  };

  const keepPlan: Plan = { kind: "keep", model: current };
  const currentResults = costOf(keepPlan, w.alreadyCaching, alreadyBatchPct);
  const c0 = sumCents(currentResults);

  /** Run a plan through the pipeline C1 -> C2 -> C3. Returns null if the model change is not allowed. */
  const evaluate = (plan: Plan): PlanEval | null => {
    const stage1 = plan.kind === "keep" ? currentResults : costOf(plan, w.alreadyCaching, alreadyBatchPct);
    const c1 = plan.kind === "keep" ? c0 : sumCents(stage1);
    if (c1 > c0) return null; // a "downgrade" must not cost more like-for-like

    let c2 = c1;
    let cachingOn = w.alreadyCaching;
    let results = stage1;
    const attemptNotes: string[] = [];
    const collect = (rs: CostResult[]) => {
      for (const r of rs) for (const n of [r.cachingNote, r.batchNote]) if (n) attemptNotes.push(n);
    };
    if (!w.alreadyCaching) {
      const withCaching = costOf(plan, true, alreadyBatchPct);
      collect(withCaching);
      const cost = sumCents(withCaching);
      if (cost < c2) {
        c2 = cost;
        cachingOn = true;
        results = withCaching;
      }
    }

    let c3 = c2;
    let batchPct = alreadyBatchPct;
    if (w.waitPct > alreadyBatchPct) {
      const withBatch = costOf(plan, cachingOn, w.waitPct);
      collect(withBatch);
      const cost = sumCents(withBatch);
      if (cost < c3) {
        c3 = cost;
        batchPct = w.waitPct;
        results = withBatch;
      }
    }
    return { plan, c1, c2, c3, cachingOn, batchPct, finalResults: results, attemptNotes };
  };

  const keepEval = evaluate(keepPlan) as PlanEval;
  const requiredTier = QUALITY_MIN_TIER[w.quality];

  // Candidate 1: switch every request to a cheaper model that meets the quality requirement.
  const switchEvals: PlanEval[] = [];
  for (const model of MODELS) {
    if (model.id === current.id || model.legacy) continue; // legacy models are never recommended
    const tier = tierFor(model.id, w.taskType);
    if (tier === null || tier < requiredTier) continue;
    const evaluated = evaluate({ kind: "switch", model });
    if (evaluated) switchEvals.push(evaluated);
  }

  // Candidate 2: route an assumed share of easy requests to the cheapest same-provider model.
  let routeEval: PlanEval | null = null;
  const routePct = w.overrides?.routingSharePct ?? DEFAULT_ROUTING_SHARE_PCT[w.taskType];
  if (w.quality !== "frontier" && routePct > 0) {
    let target: ModelEntry | null = null;
    let targetCost = Infinity;
    for (const model of modelsForProvider(current.provider)) {
      if (model.id === current.id || model.legacy || tierFor(model.id, w.taskType) === null) continue;
      const cost = sumCents(costOf({ kind: "switch", model }, w.alreadyCaching, alreadyBatchPct));
      if (cost < c0 && cost < targetCost) {
        target = model;
        targetCost = cost;
      }
    }
    if (target) routeEval = evaluate({ kind: "route", model: current, target, routePct });
  }

  // Choose the cheapest final cost; ties go to the least disruptive plan.
  const all: PlanEval[] = [keepEval, ...(routeEval ? [routeEval] : []), ...switchEvals];
  all.sort(
    (a, b) =>
      a.c3 - b.c3 ||
      KIND_RANK[a.plan.kind] - KIND_RANK[b.plan.kind] ||
      Number(a.plan.model.provider !== current.provider) - Number(b.plan.model.provider !== current.provider) ||
      a.plan.model.id.localeCompare(b.plan.model.id),
  );
  let best = all[0];
  const minGain = (MIN_MATERIAL_SAVING_PCT / 100) * c0;
  if (best.plan.kind !== "keep" && keepEval.c3 - best.c3 < Math.max(minGain, 0.01)) best = keepEval;

  // Savings by lever are the drops between consecutive steps.
  const drop = roundCents(c0 - best.c1);
  const levers = {
    downgrade: best.plan.kind === "switch" ? drop : 0,
    routing: best.plan.kind === "route" ? drop : 0,
    caching: roundCents(best.c1 - best.c2),
    batch: roundCents(best.c2 - best.c3),
  };
  const c4 = roundCents(best.c3 * (1 - assumptions.meterlineDiscountPct / 100));

  // Top three model options (single-model plans), cheapest first.
  // Always include the model they use today, so they can compare against it: top two others + the current one.
  const modelOptions = all.filter((e) => e.plan.kind !== "route");
  let optionEvals = modelOptions.slice(0, 3);
  if (!optionEvals.includes(keepEval)) {
    const topTwo = modelOptions.slice(0, 2);
    optionEvals = modelOptions.filter((e) => e === keepEval || topTwo.includes(e)); // keeps the cheapest-first order
  }
  const alternatives: Alternative[] = optionEvals.map((e) => {
    const placement = placementFor(e.plan.model.id);
    const tier = (tierFor(e.plan.model.id, w.taskType) ?? 1) as Tier;
    const isRecommended = best.plan.kind !== "route" && e.plan.model.id === best.plan.model.id;
    return {
      modelId: e.plan.model.id,
      name: e.plan.model.name,
      provider: e.plan.model.provider,
      tier,
      tierName: TIER_NAMES[tier],
      evidence: placement?.evidence ?? "judgment",
      monthlyCost: e.c3,
      savings: roundCents(c0 - e.c3),
      isCurrent: e.plan.model.id === current.id,
      isRecommended,
      tradeOff: tradeOff(w, current, e),
    };
  });

  const savings = roundCents(c0 - best.c3);
  const notes: string[] = [];
  const seen = new Set<string>();
  for (const note of [...currentResults.flatMap((r) => [r.cachingNote, r.batchNote]), ...best.finalResults.flatMap((r) => [r.cachingNote, r.batchNote]), ...best.attemptNotes]) {
    if (note && !seen.has(note)) {
      seen.add(note);
      notes.push(note);
    }
  }
  for (const model of [current, best.plan.model, best.plan.target]) {
    if (!model) continue;
    for (const note of model.notes) {
      if (!seen.has(note)) {
        seen.add(note);
        notes.push(note);
      }
    }
  }
  const assumptionsUsed = [...new Set(best.finalResults.flatMap((r) => r.assumptions))];
  if (best.plan.kind === "route") {
    assumptionsUsed.push(
      `${best.plan.routePct}% of requests are assumed easy enough to send to ${best.plan.target?.name}: our judgment for ${TASK_LABELS[w.taskType].toLowerCase()}, not measured data, so edit it if you know your traffic. The rest stay on ${current.name}.`,
    );
    const note = routeTierWarning(w, best.plan.target as ModelEntry);
    if (note) assumptionsUsed.push(note);
  }

  return {
    workloadId: w.id,
    taskType: w.taskType,
    currentModelId: current.id,
    currentModelName: current.name,
    steps: { c0, c1: best.c1, c2: best.c2, c3: best.c3, c4 },
    levers,
    savings,
    plan: {
      kind: best.plan.kind,
      modelId: best.plan.model.id,
      modelName: best.plan.model.name,
      routeToModelId: best.plan.target?.id,
      routeToModelName: best.plan.target?.name,
      routeSharePct: best.plan.routePct,
      cachingOn: best.cachingOn,
      batchSharePct: best.batchPct,
    },
    reason: buildReason(w, current, best, c0, levers),
    alternatives,
    math: { current: currentResults, recommended: best.finalResults },
    assumptions: assumptionsUsed,
    notes,
  };
}

/**
 * Routing sends a share of traffic to a small model that is, by design, weaker than the one you use. If that model's
 * tier for this task is below the quality requirement, say so plainly instead of implying the requirement is met.
 */
export function routeTierWarning(w: Workload, target: ModelEntry): string | null {
  const tier = tierFor(target.id, w.taskType);
  const required = QUALITY_MIN_TIER[w.quality];
  if (tier === null || tier >= required) return null;
  return `${target.name} is quality tier ${tier} for ${TASK_LABELS[w.taskType].toLowerCase()}, below your "${w.quality.replace("_", " ")}" requirement (tier ${required}), so routing only suits requests that really are easy. Test it before relying on this saving.`;
}

function pct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function buildReason(
  w: Workload,
  current: ModelEntry,
  best: PlanEval,
  c0: number,
  levers: LineResult["levers"],
): string {
  const total = roundCents(c0 - best.c3);
  const task = TASK_LABELS[w.taskType].toLowerCase();
  const extras: string[] = [];
  if (levers.caching > 0) extras.push("prompt caching");
  if (levers.batch > 0) extras.push("batch pricing");
  const extraText = extras.length ? `, with ${extras.join(" and ")} adding to it` : "";

  if (best.plan.kind === "switch") {
    const tier = tierFor(best.plan.model.id, w.taskType) as Tier;
    return `${best.plan.model.name} is rated tier ${tier} (${TIER_NAMES[tier].toLowerCase()}) for ${task}, which meets your "${w.quality.replace("_", " ")}" requirement, and is estimated to cut this line's cost by ${pct(total, c0)}%${extraText}.`;
  }
  if (best.plan.kind === "route") {
    const caveat = routeTierWarning(w, best.plan.target as ModelEntry);
    return `Sending about ${best.plan.routePct}% of easy requests to ${best.plan.target?.name} and keeping the rest on ${current.name} is estimated to cut this line's cost by ${pct(total, c0)}% (the split is an assumption)${extraText}.${caveat ? ` Note: ${caveat}` : ""}`;
  }
  if (total > 0) {
    return `Staying on ${current.name} is already close to the cheapest option that meets your quality requirement; ${extras.join(" and ")} still saves an estimated ${pct(total, c0)}%.`;
  }
  return `No change recommended: no verified option is meaningfully cheaper for your quality requirement, and no caching or batch saving applies.`;
}

function tradeOff(w: Workload, current: ModelEntry, e: PlanEval): string {
  const model = e.plan.model;
  const parts: string[] = [];
  if (model.id === current.id) parts.push("No migration needed.");
  else if (model.provider === current.provider) parts.push("Same provider, mostly a model-name change.");
  else parts.push("Different provider: API client and prompts need changes.");

  const tier = tierFor(model.id, w.taskType);
  if (tier !== null) parts.push(`Estimated tier ${tier} of 3 for ${TASK_LABELS[w.taskType].toLowerCase()}; test on your own prompts.`);
  if (e.batchPct > 0 && model.batch) parts.push("Batch jobs can take up to 24 hours.");
  if (model.status === "preview") parts.push("Listed as a public preview model.");
  else if (model.notes[0]) parts.push(model.notes[0]);
  return parts.join(" ");
}

export function optimizeAll(workloads: Workload[], assumptions: Assumptions, asOf: string): EngineResult {
  const lines = workloads.map((w) => optimizeWorkload(w, assumptions, asOf));
  const sum = (pick: (l: LineResult) => number) => roundCents(lines.reduce((s, l) => s + pick(l), 0));
  const currentMonthly = sum((l) => l.steps.c0);
  const optimizedMonthly = sum((l) => l.steps.c3);
  const monthlySavings = roundCents(currentMonthly - optimizedMonthly);
  const optimizedWithMeterlineMonthly = sum((l) => l.steps.c4);
  return {
    asOf,
    lines,
    band: savingsBand(monthlySavings),
    totals: {
      currentMonthly,
      optimizedMonthly,
      monthlySavings,
      annualSavings: roundCents(monthlySavings * 12),
      levers: {
        downgrade: sum((l) => l.levers.downgrade),
        routing: sum((l) => l.levers.routing),
        caching: sum((l) => l.levers.caching),
        batch: sum((l) => l.levers.batch),
      },
      meterlineExtraMonthly: roundCents(optimizedMonthly - optimizedWithMeterlineMonthly),
      optimizedWithMeterlineMonthly,
      meterlineDiscountPct: assumptions.meterlineDiscountPct,
    },
  };
}
