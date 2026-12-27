import type { Workload } from "@/lib/types";

/** Build a complete workload with sensible defaults; each test overrides what it cares about. */
export function makeWorkload(overrides: Partial<Workload> = {}): Workload {
  return {
    id: "w1",
    label: "Test workload",
    provider: "anthropic",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 40_000,
    inputTokens: 2_500,
    outputTokens: 300,
    taskType: "chat",
    quality: "frontier",
    prefixPct: 80,
    waitPct: 0,
    alreadyCaching: false,
    alreadyBatching: false,
    ...overrides,
  };
}
