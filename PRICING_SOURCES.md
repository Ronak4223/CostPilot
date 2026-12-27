# Pricing sources

Every price used by the cost engine (`src/lib/data/models.ts`), with the official page it came from and the date it was checked. All prices are **USD per 1,000,000 tokens**. Prices change often: re-check before relying on them.

**How to read the status tags**

- **[full page]**: the provider's whole pricing page was opened and read on the check date.
- **[official excerpt]**: the text of the provider's own page/model documentation was read through a search excerpt on the check date. It is the provider's wording, but it may be a cached copy, so it must be **re-opened in a browser** before submission.
- **[not applied]**: a related discount that could not be verified. The engine claims **no saving** from it.

Rules the engine follows: a price that is not listed here is not used; a cache or batch discount that is not verified is not applied; batch and cache discounts are only combined where the provider documents that they stack.

## Anthropic
- Claude Fable 5.2 (`claude-fable-5-2`): input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Claude Opus 5.6 (`claude-opus-5-6`), released 2026-12-21: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [official excerpt]
- Claude Sonnet 5.6 (`claude-sonnet-5-6`), released 2026-12-21: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/models/sonnet-5-6/overview — checked 2026-12-23 [official excerpt]
- Claude Opus 5.5 (`claude-opus-5-5`): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Claude Haiku 5.5 (`claude-haiku-5-5`), prompts up to 100,000 tokens: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Claude Haiku 5.5 (`claude-haiku-5-5`), prompts over 100,000 tokens: input $0.50 / output $2.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Prompt caching, Claude Fable 5.2 (`claude-fable-5-2`), 5-minute cache: write $10 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Prompt caching, Claude Opus 5.6 (`claude-opus-5-6`), 5-minute cache: write $5 / read $0.20 per 1M tokens (read price official; write price is the documented 1.25x of the $4 input price, and a secondary source agrees) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [official excerpt]
- Prompt caching, Claude Sonnet 5.6 (`claude-sonnet-5-6`), 5-minute cache: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/models/sonnet-5-6/overview — checked 2026-12-23 [official excerpt]
- Prompt caching, Claude Opus 5.5 (`claude-opus-5-5`), 5-minute cache: write $5 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Prompt caching, Claude Sonnet 5.5 (`claude-sonnet-5-5`), 5-minute cache: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Prompt caching, Claude Haiku 5.5 (`claude-haiku-5-5`), 5-minute cache: write $0.125 / read $0.01 (prompts over 100,000 tokens: write $0.625 / read $0.05) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- Prompt caching minimum cacheable prefix: 512 tokens on these four models; cache entries last 5 minutes by default — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-23 [full page]
- Batch API: 50% off input and output, and it combines with caching — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23 [full page]
- **Older versions.** Opus 5.5 and Sonnet 5.5 are still available at the same prices but are superseded by the 5.6 models (Anthropic lists Sonnet 5.5 as legacy). The calculator still lets a team select them as "the model you use today" but never recommends them. Minimum cacheable size for the 5.6 models was not confirmed, so 1,024 tokens is assumed.
- Exact API model IDs are Anthropic's published model strings (`claude-opus-5-6` and `claude-sonnet-5-6` are listed on Anthropic's models overview); confirm them against https://platform.claude.com/docs/en/about-claude/models before submission.

## OpenAI
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8 / output $40 per 1M tokens (prompts over 272K tokens: input $16 / output $60) — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-23 [official excerpt]
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2 / output $10 per 1M tokens (prompts over 272K tokens: input $4 / output $15) — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-23 [full page]
- GPT-6.1 Terra (`gpt-6.1-terra`): input $1 / output $5 per 1M tokens (prompts over 272K tokens: input $2 / output $7.50) — https://developers.openai.com/api/docs/models/gpt-6.1-terra — checked 2026-12-23 [official excerpt]
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/ja-JP/api/docs/models/gpt-6-luna — checked 2026-12-23 [official excerpt]
- Prompt caching, GPT-6.3 Astra (`gpt-6.3-astra`), 30-minute retention, minimum prefix 1,024 tokens: write $10 / read $0.40 (prompts over 272,000 tokens: write $20 / read $0.80) per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-23 [official excerpt]
- Prompt caching, GPT-6.2 Sol (`gpt-6.2-sol`), 30-minute retention, minimum prefix 1,024 tokens: write $2.50 / read $0.10 (over 272K: write $5 / read $0.20) per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-23 [full page]
- Prompt caching, GPT-6.1 Terra (`gpt-6.1-terra`), 30-minute retention, minimum prefix 1,024 tokens: write $1.25 / read $0.05 (over 272K: write $2.50 / read $0.10) per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6.1-terra — checked 2026-12-23 [official excerpt]
- GPT-6 Luna prompt caching: [not applied]. Cache prices for Luna were not verified on an official page, so no caching saving is claimed.
- Long prompts: "For requests with more than 272K input tokens, input and cache rates double and output costs 1.5 times the short-context rate for the full request" (GPT-6.2 Sol page, read in full; Terra's and Astra's pages state the same rule). GPT-6 Luna's long-prompt rule was not verified, so none is modelled for it — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-23 [full page]
- Batch API: "Batch costs 50% of Standard rates" (GPT-6.2 Sol page; Terra's page says Batch and Flex prices are 50% lower than Standard). The Standard rates on those pages include the cached-input and cache-write columns, so the engine applies the 50% to those as well, i.e. batch and caching combine. This is our reading of the rate table, not a sentence that says "stacks"; a secondary source agrees. Applied to Astra, Sol, Terra and Luna — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-23 [official excerpt] (Luna's page, https://developers.openai.com/ja-JP/api/docs/models/gpt-6-luna, also states 50%)

## Google Gemini
- Gemini 4 Carbon (`gemini-4-carbon`): standard input $4 / output $20 and batch input $2 / output $10 per 1M tokens — https://aistudio.google.com/docs/models/gemini-4-carbon — checked 2026-12-27 [official excerpt]
- Gemini 3.6 Flash (`gemini-3.6-flash`): standard input $0.75 / output $3.75, cached read $0.075, and batch input $0.375 / output $1.875 through 2026-12-31; standard input $1.50 / output $7.50, cached read $0.15, and batch input $0.75 / output $3.75 from 2027-01-01 — https://aistudio.google.com/docs/models/gemini-3.6-flash — checked 2026-12-27 [official excerpt]
- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): standard input $0.30 / output $2.50 and batch input $0.15 / output $1.25 per 1M tokens — https://aistudio.google.com/docs/models/gemini-3.5-flash-lite — checked 2026-12-27 [official excerpt]
- Implicit context caching, Gemini 4 Carbon (`gemini-4-carbon`): cached reads $0.20 per 1M tokens; standard writes cost $4 through 2027-01-11, then $5 from 2027-01-12. Batch cache writes remain at the $2 batch input rate without the new surcharge — https://aistudio.google.com/docs/models/gemini-4-carbon — checked 2026-12-27 [official excerpt]
- Implicit context caching, Gemini 3.6 Flash (`gemini-3.6-flash`): cached reads $0.075 per 1M tokens through 2026-12-31, then $0.15 from 2027-01-01. Implicit caching has no storage fee — https://aistudio.google.com/docs/models/gemini-3.6-flash — checked 2026-12-27 [official excerpt]
- Implicit context caching, Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): cached reads $0.03 per 1M tokens; implicit caching has no storage fee. Explicit caches have a $1 per 1M token-hours storage fee, which the estimate does not include — https://aistudio.google.com/docs/models/gemini-3.5-flash-lite — checked 2026-12-27 [official excerpt]
- Context caching minimum: 4,096 tokens for Gemini 4, 3.6 Flash and 3.5 Flash-Lite. Gemini caching is opportunistic and has no guaranteed retention window; on Gemini 4, the trailing ~2,050 tokens are billed at normal input price — https://aistudio.google.com/docs/caching — checked 2026-12-27 [official excerpt]
- Gemini 3.8 Flash is **not** in the calculator: its price was only seen on third-party pages.

## Mistral
- Mistral Large 4 (`mistral-large-4`): input $0.70 / output $2.10 per 1M tokens; cached input $0.07 — https://docs.mistral.ai/models/mistral-large-4-0 — checked 2026-12-27 [official excerpt]. Mistral lists it as GA.
- Batch API 50% off for Large 4 — https://mistral.ai/cloud/inference/ — checked 2026-12-23 [official excerpt]. Whether it combines with caching is unconfirmed, so the engine uses the cheaper of the two, never both.
- Mistral Small 4 (`mistral-small-2603`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/models/mistral-small-4-0-26-03 — checked 2026-12-23 [official excerpt]. Cache and batch prices [not applied].
- Ministral 3 3B (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/model-selection-guide.md — checked 2026-12-23 [official excerpt]
- Mistral Medium 3.5 and Mistral Large 3 are **not** in the calculator (reported as deprecated/superseded; not verified on an official page).

## DeepSeek
- DeepSeek V4 Pro (`deepseek-v4-pro`): input (cache miss) $0.66 / output $1.98 per 1M tokens off-peak; cache hit $0.022 — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23 [full page]
- DeepSeek Flash (`deepseek-flash`): input (cache miss) $0.15 / output $0.60 per 1M tokens off-peak; cache hit $0.003 — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23 [full page]
- Peak hours (weekdays 01:00–04:00 and 06:00–10:00 UTC) cost 2x the off-peak prices above. The engine blends the two using an editable "share of traffic at peak" assumption (default 20.8%, i.e. 35 of 168 weekly hours) — same page — checked 2026-12-23 [full page]
- DeepSeek lists only two models, so there is no separate mid-tier model. No batch API price is published, so no batch saving is claimed.

## Together AI (hosted open-weight models)
- Kimi K3 (`moonshotai/Kimi-K3`): input $3.00 / output $15.00 per 1M tokens; cached input $0.30 — https://docs.together.ai/docs/serverless/models — checked 2026-12-23 [full page]
- GLM-5.3 (`zai-org/GLM-5.3`): input $1.26 / output $3.96 per 1M tokens; cached input $0.234 — https://docs.together.ai/docs/serverless/models — checked 2026-12-23 [full page]
- Qwen3.5 9B (`Qwen/Qwen3.5-9B`): input $0.17 / output $0.25 per 1M tokens; no cached-input price listed — https://docs.together.ai/docs/serverless/models — checked 2026-12-23 [full page]
- Batch prices were not verified: [not applied]. gpt-oss and Llama models were not on Together's serverless list on the check date, so they are not included.

## Caching defaults (does the provider cache without being asked?)

This sets the form's "we already use prompt caching" starting value, so the tool does not promise a saving the team probably already gets. Checked 2026-12-23.

- **OpenAI: automatic.** "Prompt caching is enabled by default for supported OpenAI models" (minimum 1,024 tokens) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-23 [official excerpt]. Starts ticked.
- **Google Gemini: automatic.** "Implicit caching is enabled by default for all Gemini 2.5 and newer models" — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-23 [official excerpt]. Starts ticked.
- **DeepSeek: automatic.** Context caching on disk "is enabled by default for all users" — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-23 [official excerpt]. Starts ticked.
- **Anthropic: opt-in.** Caching is switched on per request (a `cache_control` setting, or the request-level automatic-caching flag), not by default — https://platform.claude.com/docs/en/docs/build-with-claude/prompt-caching — checked 2026-12-23 [official excerpt]. Starts unticked.
- **Mistral and Together AI: not verified.** No official statement was found, so the tool starts the box unticked and does not assume the team already uses caching. The user can confirm their own setup.

## Assumptions that are NOT provider prices
- **Meterline committed capacity: 20% discount.** The assignment says to assume a flat 20% off list price. This is an assignment assumption, not a verified public Meterline price. The app applies it to your *optimised* spend (after the model change, caching and batch) and assumes it can be combined with those levers. It is editable and always shown separately from the verified-price savings.
- Cache hit rates, routing shares, token-count ratios and quality tiers are product assumptions or judgments; see `MODEL_TIERS.md` and the in-app "Estimate" labels.
