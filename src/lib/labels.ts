import type { ProviderId, Quality, TaskType } from "@/lib/types";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  together: "Together AI (open-weight models)",
};

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification / extraction",
  summarization: "Summarization",
  code: "Code generation",
  rag: "RAG / Q&A over documents",
  agentic: "Agentic / multi-step",
};

export const TASK_HELP: Record<TaskType, string> = {
  chat: "Back-and-forth conversation, such as a support bot or assistant.",
  classification: "Tagging, routing or pulling fields out of text.",
  summarization: "Shortening long text into key points.",
  code: "Writing, reviewing or fixing code.",
  rag: "Answering questions using documents you supply in the prompt.",
  agentic: "The model plans and calls tools over several steps.",
};

export const QUALITY_LABELS: Record<Quality, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const QUALITY_HELP: Record<Quality, string> = {
  frontier: "Only top-tier models are considered. No routing to small models.",
  good_enough: "Strong mid-tier models are acceptable.",
  cheapest: "Any model with evidence it can handle this task is acceptable.",
};
