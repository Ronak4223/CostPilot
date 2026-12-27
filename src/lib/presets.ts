import { newDraft, type DraftWorkload } from "@/lib/draft";

/** One-click example workloads. They are STARTING VALUES the user is expected to edit, labelled as such in the UI. */
export interface Preset {
  key: string;
  title: string;
  summary: string;
  build: () => DraftWorkload;
}

export const PRESETS: Preset[] = [
  {
    key: "support",
    title: "Customer support chatbot",
    summary: "40,000 chats a month with a long shared system prompt",
    build: () =>
      newDraft({
        label: "Customer support chatbot",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 40_000,
        inputTokens: 2_500,
        outputTokens: 300,
        taskType: "chat",
        quality: "good_enough",
        prefixPct: 70,
        waitPct: 0,
      }),
  },
  {
    key: "tickets",
    title: "Nightly ticket classification",
    summary: "200,000 tickets a month tagged by a frontier model",
    build: () =>
      newDraft({
        label: "Nightly ticket classification",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 200_000,
        inputTokens: 800,
        outputTokens: 50,
        taskType: "classification",
        quality: "cheapest",
        prefixPct: 50,
        waitPct: 100,
      }),
  },
  {
    key: "coding",
    title: "Internal coding assistant",
    summary: "15,000 requests a month, long prompts, code answers",
    build: () =>
      newDraft({
        label: "Internal coding assistant",
        provider: "anthropic",
        modelId: "claude-sonnet-5-6",
        requestsPerMonth: 15_000,
        inputTokens: 6_000,
        outputTokens: 800,
        taskType: "code",
        quality: "good_enough",
        prefixPct: 60,
        waitPct: 0,
      }),
  },
];
