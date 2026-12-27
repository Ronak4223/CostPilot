# Model quality tiers

CostPilot only recommends a cheaper model when its **estimated quality tier** for the workload's task meets the user's requirement. This file explains how tiers are assigned, what each placement rests on, and where human judgment was needed.

> **A tier is an estimate, not a guarantee.** Public benchmarks measure general ability on fixed tests. They cannot prove that two models give equivalent answers on a particular company's prompts. The app says this next to every recommendation, and the only safe way to confirm a switch is to test on your own data.

## What the tiers mean

| Tier | Name | Meaning | Required by |
|---|---|---|---|
| 3 | Frontier | Top-of-the-leaderboard class of model | "Must stay frontier" |
| 2 | Strong | Good for most production work; may trail the frontier on the hardest reasoning, long code or agentic tasks | "Good enough is fine" |
| 1 | Basic | Fine for simple, well-defined work | "Cheapest that works" |

A model with **no placement here is never recommended**. If a placement has no benchmark behind it, it is labelled `judgment` and the app says so.

## The placements (generated from `src/lib/data/tiers.ts`)

Columns are the six task types, in the same order as the form. Each cell is the tier (1-3) for that model on that task.

| Model (API ID) | Chat | Classif. | Summar. | Code | RAG | Agentic | Evidence type | Basis |
|---|---|---|---|---|---|---|---|---|
| Claude Fable 5.2 (`claude-fable-5-2`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 61.6 (rank 1, 18 Dec 2026) |
| Claude Opus 5.6 (`claude-opus-5-6`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 65 at max effort (rank 1, 21 Dec 2026) |
| Claude Sonnet 5.6 (`claude-sonnet-5-6`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 59 at max effort (21 Dec 2026); band rule gives tier 3 |
| Claude Opus 5.5 (legacy) (`claude-opus-5-5`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 55 (v5.1; 10 points below Opus 5.6) |
| Claude Sonnet 5.5 (legacy) (`claude-sonnet-5-5`) | 2 | 2 | 2 | 2 | 2 | 2 | provider-docs | Anthropic positions Sonnet as its balanced mid-tier model; no index score captured |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | 2 | 2 | 2 | 1 | 2 | 1 | benchmark | Artificial Analysis Intelligence Index: 36 at max effort; Anthropic describes Haiku as built for summaries and sorting data |
| GPT-6.3 Astra (`gpt-6.3-astra`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 61.5 (rank 2, 18 Dec 2026) |
| GPT-6.2 Sol (`gpt-6.2-sol`) | 2 | 2 | 2 | 2 | 2 | 2 | judgment | OpenAI mid-tier model; no score captured, so this is a judgment call |
| GPT-6.1 Terra (`gpt-6.1-terra`) | 2 | 2 | 2 | 1 | 2 | 1 | judgment | OpenAI mid-tier model between Sol and Luna; judgment call |
| GPT-6 Luna (`gpt-6-luna`) | 1 | 2 | 2 | 1 | 1 | 1 | benchmark | Artificial Analysis Intelligence Index: 28 at max effort, borderline, so rated higher only for easy tasks |
| Gemini 4 Carbon (`gemini-4-carbon`) | 3 | 3 | 3 | 3 | 3 | 3 | benchmark | Artificial Analysis Intelligence Index v5.1: 55.1; leads several public boards |
| Gemini 3.6 Flash (`gemini-3.6-flash`) | 2 | 2 | 2 | 2 | 2 | 2 | provider-docs | Google's Flash tier is its balanced model; no score captured |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | 1 | 2 | 2 | 1 | 1 | 1 | provider-docs | Google's model guide recommends Flash-Lite for high-volume extraction and summarization |
| Mistral Large 4 (`mistral-large-4`) | 2 | 2 | 2 | 1 | 2 | 1 | benchmark | Artificial Analysis Intelligence Index v5.0: 26.1 (preview model) |
| Mistral Small 4 (`mistral-small-2603`) | 1 | 2 | 2 | 1 | 1 | 1 | judgment | Mistral's guide places Small 4 below Large 4 for lighter tasks; no score captured, so the easy-task lift is a judgment call |
| Ministral 3 3B (`ministral-3b-2512`) | 1 | 1 | 1 | 1 | 1 | 1 | judgment | Smallest Mistral model; no evidence of higher suitability |
| DeepSeek V4 Pro (`deepseek-v4-pro`) | 1 | 1 | 1 | 1 | 1 | 1 | benchmark | Artificial Analysis Intelligence Index v5.0: 23.1 for an older snapshot (below the tier-2 band); re-check |
| DeepSeek Flash (`deepseek-flash`) | 2 | 2 | 2 | 1 | 2 | 1 | benchmark | Artificial Analysis Intelligence Index: 38 at max effort (V4.1 Flash, 14 Dec 2026) |
| Kimi K3 (Together AI) (`moonshotai/Kimi-K3`) | 1 | 1 | 1 | 1 | 1 | 1 | benchmark | Artificial Analysis Intelligence Index v5.0: 17.4 for Kimi K3 (below the tier-2 band) |
| GLM-5.3 (Together AI) (`zai-org/GLM-5.3`) | 2 | 2 | 2 | 1 | 2 | 1 | benchmark | Artificial Analysis Intelligence Index v5.0: 31.7 |
| Qwen3.5 9B (Together AI) (`Qwen/Qwen3.5-9B`) | 1 | 1 | 1 | 1 | 1 | 1 | judgment | Small open-weight model; no evidence of higher suitability |

## How a cell is decided

1. **General level from public evidence.** Where we captured an Artificial Analysis Intelligence Index score (a public leaderboard that averages many benchmarks) we use bands: **50 or more = tier 3**, **25 to 49.9 = tier 2**, **below 25 = tier 1**. Where we captured no score, the model is placed by its provider's own positioning (flagship, mid-tier, smallest) and labelled `provider-docs` or `judgment`.
2. **Easy tasks get a one-step lift in three flagged cases.** For *classification/extraction* and *summarization*, a tier-1 model is raised to tier 2 only where (a) the provider documents it for high-volume extraction or summarization (Gemini 3.5 Flash-Lite), (b) its score is borderline (GPT-6 Luna, 28), or (c) it is a pure judgment call (Mistral Small 4). The lift never creates a tier 3, so "must stay frontier" is never satisfied by a small model. Models scoring below the tier-2 band with no such basis (Kimi K3, DeepSeek V4 Pro) get no lift.
3. **Hard tasks are held back.** For *code* and *agentic* work only frontier models and the US providers' mid-tier models are above tier 1, because we captured no coding or agentic benchmark for the others. This is conservative: it means fewer recommendations, never inflated ones.

## Sources

| Source | What it supports |
|---|---|
| Artificial Analysis leaderboard, https://artificialanalysis.ai/leaderboards/models (index v5.1 snapshot of 18 Dec 2026) | Fable 5.2 (61.6) and GPT-6.3 Astra (61.5) near the top; Gemini 4 Carbon 55.1; Opus 5.5 55 |
| Artificial Analysis, https://artificialanalysis.ai/articles/claude-opus-5-6-and-sonnet-5-6 and the model pages https://artificialanalysis.ai/models/releases/claude-opus-5-6 and https://artificialanalysis.ai/models/releases/claude-sonnet-5-6 (21 Dec 2026) | Opus 5.6 at 65 (rank 1) and Sonnet 5.6 at 59, both at maximum effort |
| Artificial Analysis head-to-head, https://artificialanalysis.ai/models/releases/comparisons/claude-haiku-5-5-vs-gpt-6-luna | Haiku 5.5 (36) and GPT-6 Luna (28), both at maximum reasoning effort |
| Artificial Analysis index v5.0 figures (older snapshot) | Mistral Large 4 (26.1), GLM-5.3 (31.7), Kimi K3 (17.4), DeepSeek V4 Pro (23.1, an older snapshot) |
| Artificial Analysis, DeepSeek V4.1 Flash entry (14 Dec 2026) | `deepseek-flash` (38 at max effort) |
| Google, https://aistudio.google.com/docs/choosing-a-model | Flash-Lite is positioned for high-volume extraction, translation and summarization |
| Mistral, https://docs.mistral.ai/inference/model-selection-guide.md | Positioning of Small 4, Large 4 and Ministral models |
| Anthropic, https://platform.claude.com/docs/models-overview and Anthropic's published guidance on Haiku | Mid-tier (Sonnet) and fast/high-volume (Haiku) positioning |

## Where human judgment was required (and its limits)

- **Index scores were read through secondary summaries**, not copied from the leaderboard page itself, and they come from two index versions (v5.0 and v5.1, which differ by about 3 points). **Before submission, open the leaderboard and confirm the numbers.**
- **Scores are measured at maximum reasoning effort**, which is not how most teams call cheap models in production, so they probably flatter small models.
- **No score captured:** Sonnet 5.5, GPT-6.2 Sol, GPT-6.1 Terra, Gemini 3.6 Flash, Gemini 3.5 Flash-Lite, Mistral Small 4, Ministral 3B and Qwen3.5 9B were placed by provider positioning or judgment. These are the weakest placements.
- **GPT-6 Luna (28)** sits near the tier boundary; it is treated as tier 1 for open-ended tasks and tier 2 only for the easy tasks.
- **Kimi K3 and DeepSeek V4 Pro** are rated using older snapshots. Newer related models exist (for example Kimi K3.1 and a newer DeepSeek build) that may deserve higher tiers; they are not in the catalogue because their API prices were not verified.
- **The catalogue is not exhaustive.** Newer models seen on leaderboards (for example Gemini 4 Neon, Mistral 5 Flash, GLM-5.4) are excluded until an official price and API ID are verified.
- **Sonnet 5.6 is rated tier 3 because its index score (59) clears the band rule (50 or more).** That makes a $2/$10 model a "frontier" option, which is what the public score says, but it is measured at maximum reasoning effort and was published two days before this check, so treat it as provisional and test on your own prompts.
- **Legacy models** (Opus 5.5, Sonnet 5.5) keep their placements so a team can select them as the model it uses today, but they are never recommended.
- **The 5% rule:** a model change is only recommended if it improves on staying put by at least 5% of today's cost, to avoid recommending churn for pennies.
- **Quality is task-average, not prompt-specific.** A tier-2 model can be better than a tier-3 model on a narrow task. The tiers are a defensible starting filter, not a verdict.
