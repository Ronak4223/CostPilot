/**
 * Quality tiers: which models are estimated to be suitable for which kind of task.
 *
 *   3 = Frontier  (top-of-the-leaderboard class)
 *   2 = Strong    (good for most production work)
 *   1 = Basic     (fine for simple, well-defined work)
 *
 * IMPORTANT: a tier is an ESTIMATE built from public evidence plus human judgment. It is NOT a
 * guarantee that two models give equivalent answers on a user's own prompts. The user interface says so.
 * The evidence and the judgment calls for every row are written up in MODEL_TIERS.md.
 *
 * A model with no row here is never recommended.
 */
import type { Quality, TaskType } from "@/lib/types";

export type Tier = 1 | 2 | 3;

/** How well supported a placement is. Shown to the user next to each alternative. */
export type EvidenceKind = "benchmark" | "provider-docs" | "judgment";

type TierRow = [chat: Tier, classification: Tier, summarization: Tier, code: Tier, rag: Tier, agentic: Tier];

const TASK_ORDER: TaskType[] = ["chat", "classification", "summarization", "code", "rag", "agentic"];

interface Placement {
  tiers: TierRow;
  evidence: EvidenceKind;
  /** Short description of what the placement rests on. Details and URLs live in MODEL_TIERS.md. */
  basis: string;
}

const AA = "Artificial Analysis Intelligence Index";

export const TIER_TABLE: Record<string, Placement> = {
  "claude-fable-5-2": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 61.6 (rank 1, 18 Dec 2026)` },
  "claude-opus-5-6": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 65 at max effort (rank 1, 21 Dec 2026)` },
  "claude-sonnet-5-6": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 59 at max effort (21 Dec 2026); band rule gives tier 3` },
  "claude-opus-5-5": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 55 (v5.1; 10 points below Opus 5.6)` },
  "claude-sonnet-5-5": { tiers: [2, 2, 2, 2, 2, 2], evidence: "provider-docs", basis: "Anthropic positions Sonnet as its balanced mid-tier model; no index score captured" },
  "claude-haiku-5-5": { tiers: [2, 2, 2, 1, 2, 1], evidence: "benchmark", basis: `${AA}: 36 at max effort; Anthropic describes Haiku as built for summaries and sorting data` },
  "gpt-6.3-astra": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 61.5 (rank 2, 18 Dec 2026)` },
  "gpt-6.2-sol": { tiers: [2, 2, 2, 2, 2, 2], evidence: "judgment", basis: "OpenAI mid-tier model; no score captured, so this is a judgment call" },
  "gpt-6.1-terra": { tiers: [2, 2, 2, 1, 2, 1], evidence: "judgment", basis: "OpenAI mid-tier model between Sol and Luna; judgment call" },
  "gpt-6-luna": { tiers: [1, 2, 2, 1, 1, 1], evidence: "benchmark", basis: `${AA}: 28 at max effort, borderline, so rated higher only for easy tasks` },
  "gemini-4-carbon": { tiers: [3, 3, 3, 3, 3, 3], evidence: "benchmark", basis: `${AA} v5.1: 55.1; leads several public boards` },
  "gemini-3.6-flash": { tiers: [2, 2, 2, 2, 2, 2], evidence: "provider-docs", basis: "Google's Flash tier is its balanced model; no score captured" },
  "gemini-3.5-flash-lite": { tiers: [1, 2, 2, 1, 1, 1], evidence: "provider-docs", basis: "Google's model guide recommends Flash-Lite for high-volume extraction and summarization" },
  "mistral-large-4": { tiers: [2, 2, 2, 1, 2, 1], evidence: "benchmark", basis: `${AA} v5.0: 26.1 (preview model)` },
  "mistral-small-2603": { tiers: [1, 2, 2, 1, 1, 1], evidence: "judgment", basis: "Mistral's guide places Small 4 below Large 4 for lighter tasks; no score captured, so the easy-task lift is a judgment call" },
  "ministral-3b-2512": { tiers: [1, 1, 1, 1, 1, 1], evidence: "judgment", basis: "Smallest Mistral model; no evidence of higher suitability" },
  "deepseek-v4-pro": { tiers: [1, 1, 1, 1, 1, 1], evidence: "benchmark", basis: `${AA} v5.0: 23.1 for an older snapshot (below the tier-2 band); re-check` },
  "deepseek-flash": { tiers: [2, 2, 2, 1, 2, 1], evidence: "benchmark", basis: `${AA}: 38 at max effort (V4.1 Flash, 14 Dec 2026)` },
  "moonshotai/Kimi-K3": { tiers: [1, 1, 1, 1, 1, 1], evidence: "benchmark", basis: `${AA} v5.0: 17.4 for Kimi K3 (below the tier-2 band)` },
  "zai-org/GLM-5.3": { tiers: [2, 2, 2, 1, 2, 1], evidence: "benchmark", basis: `${AA} v5.0: 31.7` },
  "Qwen/Qwen3.5-9B": { tiers: [1, 1, 1, 1, 1, 1], evidence: "judgment", basis: "Small open-weight model; no evidence of higher suitability" },
};

export const QUALITY_MIN_TIER: Record<Quality, Tier> = {
  frontier: 3,
  good_enough: 2,
  cheapest: 1,
};

export const TIER_NAMES: Record<Tier, string> = { 3: "Frontier", 2: "Strong", 1: "Basic" };

/** Tier of a model for a task, or null when we have no placement (then it is never recommended). */
export function tierFor(modelId: string, task: TaskType): Tier | null {
  const placement = TIER_TABLE[modelId];
  if (!placement) return null;
  return placement.tiers[TASK_ORDER.indexOf(task)];
}

export function placementFor(modelId: string): Placement | undefined {
  return TIER_TABLE[modelId];
}
