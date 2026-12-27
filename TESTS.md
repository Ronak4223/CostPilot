# Tests

CostPilot has **216 automated tests** in 11 files, using [Vitest](https://vitest.dev). The assignment's minimum is 8 tests: at least 5 on the cost engine (including one that proves levers are not double-counted) and at least 2 on validating LLM output. The mapping is below.

## How to run them

```powershell
npm install
npm test
```

Needs Node 22.22.2+ (see README). To run one file: `npx vitest run tests/engine.test.ts`. To watch while editing: `npm run test:watch`. Lint and type-checking are separate: `npm run lint` and `npm run typecheck`. The GitHub Actions workflow (`.github/workflows/ci.yml`) runs lint, type-check, tests and a build on every push to `main`.

The server tests use an in-memory Postgres (`@electric-sql/pglite`), so they need no database account or internet connection. Tests that involve Gemini or Resend replace only the HTTP layer with a stand-in; the production code never does.

**About the count:** 14 of the documentation tests only check that a required file exists, and a few others are structural. The behavioural tests (engine, intake, server, components, catalogue prices, regressions) are the substance. Several regression tests were verified by re-introducing the original defect in a scratch copy and confirming the suite fails.

## Assignment minimums

| Requirement | Where it is met |
|---|---|
| At least 5 cost-engine tests | `tests/engine.test.ts` (34 tests) and `tests/catalogue.test.ts` (47 price tests) |
| One test proving levers are not double-counted | `engine.test.ts`: "shows that stacking every lever on the ORIGINAL bill would claim more than the bill", "does not price caching on a model that has been replaced", and the 400-workload property check "savings can never exceed the original bill" |
| At least 2 tests validating LLM output | `tests/intake.test.ts`: the "LLM output validation (schema)" and "LLM output validation (normalisation: what we do NOT believe)" groups, plus the invalid-output service tests |

## `tests/engine.test.ts`: 34 tests

**What it covers:** Cost engine: baseline cost, provider-specific caching (reads, writes, minimum sizes), price bands and dated price changes, batch rules (including never combining discounts that are not documented to combine), quality-tier filtering, routing transparency, option lists, the order of levers, and proof that savings are never double-counted or above the bill.

| Group | Test |
|---|---|
| baseline cost (verified prices x your volumes) | prices the Support Bot example at exactly $320.00 a month on Claude Sonnet 5.5 |
| baseline cost (verified prices x your volumes) | is deterministic: the same input gives the same output |
| prompt caching uses provider-specific read AND write prices | corrected Support Bot example: caching at a 90% hit rate costs $187.20, saving $132.80 |
| prompt caching uses provider-specific read AND write prices | derives the same 90% hit rate from traffic frequency when you do not override it |
| prompt caching uses provider-specific read AND write prices | claims NO caching saving when a 0% hit rate would make caching dearer than the baseline |
| prompt caching uses provider-specific read AND write prices | does not cache a prefix that is below the provider's minimum size |
| prompt caching uses provider-specific read AND write prices | claims no caching saving for a model whose cache price is not verified (GPT-6 Luna) |
| price bands and dates | charges Claude Haiku 5.5 five times more per token once the prompt passes 100,000 tokens |
| price bands and dates | applies Gemini 3.6 Flash's published price change on 1 January 2027 |
| price bands and dates | blends DeepSeek peak and off-peak prices using the peak-share assumption |
| batch pricing is provider-specific and only for traffic that can wait | halves the cost of waitable traffic on a model with verified batch pricing |
| batch pricing is provider-specific and only for traffic that can wait | applies no batch discount to a model without verified batch pricing |
| batch pricing is provider-specific and only for traffic that can wait | applies no batch discount when nothing can wait |
| model downgrade respects quality tiers | never recommends a model whose tier is below the 'frontier' requirement |
| model downgrade respects quality tiers | never sends frontier workloads to a small model through routing |
| model downgrade respects quality tiers | recommends a cheaper qualifying model for a classification job on a frontier model |
| model downgrade respects quality tiers | returns up to three alternatives, each meeting the quality requirement |
| I6: routing is honest about sending traffic to a weaker model | when the routed-to model is below the quality requirement, the reason and assumptions say so |
| I6: routing is honest about sending traffic to a weaker model | never describes the routing split as 'typical' (it is our judgment, and the text says so) |
| I6: routing is honest about sending traffic to a weaker model | never routes 'must stay frontier' workloads |
| I4: batch and caching are combined only where the provider documents it | Mistral Large 4 (stacking unconfirmed): batch traffic gets the CHEAPER of batch or cache, never both |
| I4: batch and caching are combined only where the provider documents it | Anthropic (stacking documented): batch halves the cached price too |
| I4: batch and caching are combined only where the provider documents it | OpenAI: the 50% batch rate also applies to cache reads and writes (per the Standard rate table) |
| I4: batch and caching are combined only where the provider documents it | models without verified batch pricing never get a batch discount, with or without caching |
| I3: the model you use today is always one of the options shown | is included for every example preset (it was missing for two of them) |
| I3: the model you use today is always one of the options shown | holds across 300 random workloads, keeps cheapest-first order, and never shows duplicates |
| I3: the model you use today is always one of the options shown | marks the current model as the recommendation when staying put is the advice |
| levers are applied in order and never double-counted | shows that stacking every lever on the ORIGINAL bill would claim more than the bill |
| levers are applied in order and never double-counted | does not price caching on a model that has been replaced |
| levers are applied in order and never double-counted | keeps the committed-capacity discount separate and never above the bill |
| levers are applied in order and never double-counted | makes lever amounts add up exactly to the total saving |
| levers are applied in order and never double-counted | reports honestly when an efficient setup has nothing to save |
| property check: savings can never exceed the original bill | holds for 400 random workloads across every model, task and quality level |
| property check: savings can never exceed the original bill | covers every provider group required by the assignment |

## `tests/intake.test.ts`: 23 tests

**What it covers:** Plain-English intake: validating the LLM output against the schema, normalising and distrusting it, provider caching defaults, prompt safety, and the `/api/intake` service (success, invalid output, timeout, format retry, not configured, missing IP salt, length limit, rate limit, spending cap and its behaviour when usage is not reported). The HTTP layer to Gemini is stubbed in these tests only.

| Group | Test |
|---|---|
| LLM output validation (schema) | accepts a well-formed extraction |
| LLM output validation (schema) | rejects malformed or incomplete output instead of trusting it |
| LLM output validation (schema) | keeps the Zod schema and the JSON Schema sent to Gemini in step |
| LLM output validation (normalisation: what we do NOT believe) | turns the model's answer into drafts and marks missing values |
| LLM output validation (normalisation: what we do NOT believe) | downgrades a number labelled 'stated' to 'inferred' when it never appears in the user's text |
| LLM output validation (normalisation: what we do NOT believe) | never accepts a model ID that is not in our catalogue, or one from a different provider |
| LLM output validation (normalisation: what we do NOT believe) | drops out-of-range numbers and unknown enum values instead of passing them on |
| LLM output validation (normalisation: what we do NOT believe) | uses the provider's caching default unless the visitor STATED otherwise (C2) |
| LLM output validation (normalisation: what we do NOT believe) | reads numbers like 40k, 1.5m and 40,000 from the user's text |
| prompt safety | lists every catalogue model and contains no prices |
| prompt safety | wraps user text as data and strips attempts to close the wrapper |
| POST /api/intake service | returns validated suggestions on success |
| POST /api/intake service | falls back cleanly when the AI returns invalid JSON |
| POST /api/intake service | falls back cleanly when the AI returns valid JSON of the wrong shape |
| POST /api/intake service | times out after the configured limit and tells the user to continue manually |
| POST /api/intake service | retries once without the response schema if Gemini rejects the request format |
| POST /api/intake service | I1: keeps counting the worst-case cost when Gemini does not report token usage, so the cap cannot be defeated |
| POST /api/intake service | I1: replaces the reservation with the real cost when Gemini DOES report usage |
| POST /api/intake service | I9: AI intake is switched off in production when IP_HASH_SALT is missing, and calls nothing |
| POST /api/intake service | is switched off, with a clear message, when there is no API key or no database |
| POST /api/intake service | rejects over-long descriptions before spending anything |
| POST /api/intake service | rate-limits one IP to 5 calls a minute but not other IPs |
| POST /api/intake service | stops making paid calls once the daily cap would be exceeded |

## `tests/server.test.ts`: 20 tests

**What it covers:** Server pieces against a real in-memory Postgres (PGlite): per-IP rate limiting, the atomic daily spending cap and its $5 ceiling, saving reports, server-side recalculation and validation, honest email status, one email per address per day, trusted site address in emails, owner call notifications, the IP-salt requirement, and public-report privacy.

| Group | Test |
|---|---|
| rate limiting | allows the first N requests in a window and blocks the next |
| rate limiting | cleans up old windows without ever deleting the current one |
| daily LLM spending cap | lets exactly as many reservations through as fit under the cap, even when they arrive together |
| daily LLM spending cap | refunds the difference when a call turns out cheaper than the reservation |
| daily LLM spending cap | can never be configured above the assignment's $5 ceiling |
| saving reports and the public report privacy rules | stores the report, recalculates on the server, and never exposes private data publicly |
| saving reports and the public report privacy rules | says plainly that no email was sent when email is not configured |
| saving reports and the public report privacy rules | reports 'sent' only when the provider accepts the message, and honestly reports test-mode refusals |
| saving reports and the public report privacy rules > I8: the app cannot be used to spam other people's inboxes | only ever puts the owner-configured address in an email, even if the request claims a different host |
| saving reports and the public report privacy rules > I8: the app cannot be used to spam other people's inboxes | sends no email, and says why, when the site address is not configured |
| saving reports and the public report privacy rules > I8: the app cannot be used to spam other people's inboxes | emails a given address at most once every 24 hours, whatever its capitalisation |
| saving reports and the public report privacy rules > I10: call requests reach a human | emails the owner the lead's details when someone asks for a call |
| saving reports and the public report privacy rules > I10: call requests reach a human | does not notify the owner for a plain save, or when no owner address is configured |
| saving reports and the public report privacy rules > I10: call requests reach a human | a failed owner notification never breaks the visitor's save |
| saving reports and the public report privacy rules > I9: IP hashing needs a secret salt in production | switches report saving off, with a clear reason, when production has no IP_HASH_SALT |
| saving reports and the public report privacy rules > I9: IP hashing needs a secret salt in production | works in production once a salt is set |
| saving reports and the public report privacy rules | rejects invalid input on the server even though the browser also checks it |
| saving reports and the public report privacy rules | limits each IP to 5 saves an hour |
| saving reports and the public report privacy rules | explains honestly when the database is not configured |
| saving reports and the public report privacy rules | returns nothing for unknown or malformed report IDs |

## `tests/ui.test.tsx`: 17 tests

**What it covers:** The real form and results React components in a simulated browser (jsdom): editing and validation, persistence across a reload, presets, the "review AI suggestions first" gate, the "calculate first" gate, caching defaults, half-typed assumption values, headline numbers, lever chart, savings messaging, and live assumption editing.

| Group | Test |
|---|---|
| workload form | shows labelled fields and saves edits to localStorage, which survive a reload |
| workload form | blocks calculation and shows a plain-English error when a required number is missing |
| workload form | moves to the results page when everything is valid |
| workload form | adds a workload from an example preset and lets you remove it |
| workload form | makes you confirm AI-suggested values before calculating, and marks them |
| prompt-caching default follows the provider (C2) | starts ticked for OpenAI, unticked after switching to Anthropic, and explains why |
| prompt-caching default follows the provider (C2) | does not override a choice the visitor made themselves when they change model |
| results page | shows the four headline numbers, the lever chart and the Meterline message for a big saver |
| results page | C1: a half-typed token ratio ('0' on the way to '0.5') does not break the page and is applied once valid |
| results page | C1: an invalid override already saved in the browser is ignored instead of locking the user out |
| results page | updates the numbers when an assumption is edited |
| results page | I2: shows no estimate and no save panel when nothing has been calculated (empty storage) |
| results page | I2: starter values that were never calculated are not turned into a shareable estimate |
| results page | I2: pressing Calculate on the form is what unlocks the results page |
| results page | refuses to calculate while AI suggestions are unreviewed |
| results page | asks for the form to be fixed when a workload is invalid |
| results page | says honestly that a small, efficient setup has little to save and offers the price-change list |

## `tests/ui-panels.test.tsx`: 10 tests

**What it covers:** The two panels that talk to the server, with the browser fetch replaced by a stand-in: plain-English intake (success, unavailable, network failure, malformed reply, confirm-before-replace) and save-report (validation, request contents, honest email outcomes, failures).

| Group | Test |
|---|---|
| IntakePanel | on success: fills the form with the AI's suggestions, keeps their provenance, and demands a review |
| IntakePanel | asks before replacing workloads the visitor already typed, and keeps them if told to |
| IntakePanel | when the server says AI is unavailable: shows its message and leaves the form untouched |
| IntakePanel | when the network fails: tells the user to continue manually |
| IntakePanel | never trusts a malformed 'ok' response from the server |
| IntakePanel | disables the button until there is enough text, and blocks over-long text |
| SavePanel | rejects an invalid email in the browser without calling the server |
| SavePanel | sends the workloads, assumptions, normalised contact, intent and an empty honeypot |
| SavePanel | is honest when the email could not be sent: it says so and tells the user to keep the link |
| SavePanel | shows the server's explanation and stays on the form when saving fails |

## `tests/report-page.test.tsx`: 4 tests

**What it covers:** The public report page and its share metadata against a real in-memory Postgres: rendered content, absence of private details, 404 handling, "not configured" state.

| Group | Test |
|---|---|
| public report page | renders the savings, volumes and breakdown, and none of the private details |
| public report page | sets share-friendly metadata: a savings title, Twitter large-image card, and noindex |
| public report page | answers 404 for an unknown report and for a malformed id |
| public report page | says plainly that reports are unavailable when no database is configured |

## `tests/catalogue.test.ts`: 47 tests

**What it covers:** Price accuracy: a pinned snapshot of every model price, cache rate, long-prompt band, cache minimum and batch rule, plus a model-by-model cross-check against PRICING_SOURCES.md, the dated Gemini price change, DeepSeek peak pricing, stacking flags and legacy models.

| Group | Test |
|---|---|
| catalogue prices match the pinned snapshot | the snapshot and the catalogue list exactly the same models |
| catalogue prices match the pinned snapshot | claude-fable-5-2: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | claude-opus-5-6: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | claude-sonnet-5-6: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | claude-opus-5-5: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | claude-sonnet-5-5: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | claude-haiku-5-5: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gpt-6.3-astra: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gpt-6.2-sol: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gpt-6.1-terra: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gpt-6-luna: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gemini-4-carbon: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gemini-3.6-flash: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | gemini-3.5-flash-lite: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | mistral-large-4: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | mistral-small-2603: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | ministral-3b-2512: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | deepseek-v4-pro: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | deepseek-flash: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | moonshotai/Kimi-K3: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | zai-org/GLM-5.3: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | Qwen/Qwen3.5-9B: base rates, cache rates, long-prompt band, cache minimum and batch factor |
| catalogue prices match the pinned snapshot | batch-plus-caching stacking flags match what each provider documents (I4) |
| catalogue prices match the pinned snapshot | Gemini 3.6 Flash follows Google's published price change on 2027-01-01 |
| catalogue prices match the pinned snapshot | Opus 5.5 and Sonnet 5.5 are marked legacy (superseded by the 5.6 models at the same price); nothing else is |
| catalogue prices match the pinned snapshot | DeepSeek peak pricing is exactly 2x the listed off-peak rates |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-fable-5-2: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-opus-5-6: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-sonnet-5-6: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-opus-5-5: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-sonnet-5-5: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | claude-haiku-5-5: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gpt-6.3-astra: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gpt-6.2-sol: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gpt-6.1-terra: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gpt-6-luna: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gemini-4-carbon: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gemini-3.6-flash: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | gemini-3.5-flash-lite: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | mistral-large-4: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | mistral-small-2603: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | ministral-3b-2512: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | deepseek-v4-pro: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | deepseek-flash: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | moonshotai/Kimi-K3: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | zai-org/GLM-5.3: every rate in its rate cards appears on its documentation lines |
| PRICING_SOURCES.md agrees with the catalogue, model by model | Qwen/Qwen3.5-9B: every rate in its rate cards appears on its documentation lines |

## `tests/draft.test.ts`: 11 tests

**What it covers:** Regression tests for the audit: provider caching defaults and their effect on savings (C2), and invalid per-workload assumptions never blocking validation (C1).

| Group | Test |
|---|---|
| C2: providers that cache automatically must not be offered 'add caching' savings by default | starts 'already using caching' ticked for providers whose docs say caching is on by default |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | starts it unticked for Anthropic (caching needs a per-request opt-in) |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | does not assume unverified providers are already using caching |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | is false for models with no verified cache price (no caching saving can be claimed anyway) |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | every model with a cache rule declares what its provider does by default |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | new form lines follow the model's default, including model chosen by a preset |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | an OpenAI team is no longer promised caching savings it already receives; an Anthropic team still is |
| C2: providers that cache automatically must not be offered 'add caching' savings by default | a user who unticks the box on an automatic provider does see the potential saving (their choice, still honest) |
| C1: a bad per-workload assumption must never block the results page | drops out-of-range or non-numeric overrides instead of failing validation |
| C1: a bad per-workload assumption must never block the results page | keeps valid overrides, and drops only the bad one when both are present |
| C1: a bad per-workload assumption must never block the results page | accepts the boundary values |

## `tests/ip.test.ts`: 5 tests

**What it covers:** Client-IP detection order (Vercel header first, spoofed headers ignored) and salted IP hashing, including the production requirement for a secret salt.

| Group | Test |
|---|---|
| I9: client IP detection | prefers Vercel's own header, so a forged x-forwarded-for or x-real-ip is ignored |
| I9: client IP detection | falls back to x-real-ip, then the first x-forwarded-for entry, then 'unknown' |
| I9: IP hashing | is salted: the same IP hashes differently under different secrets, and is never the raw address |
| I9: IP hashing | is deterministic for a given salt (so rate limiting works) |
| I9: IP hashing | is only 'ready' in production when a secret salt is configured |

## `tests/batch4.test.ts`: 13 tests

**What it covers:** Legacy models never recommended, OpenAI long-prompt bands, smooth cache hit rate, request guards (JSON only, same-site, size-limited), schema-creation race handling, and saved reports using the visitor's price date.

| Group | Test |
|---|---|
| I5: legacy models are selectable as 'today' but never recommended | never appears as a recommendation, a routing target or an alternative unless it is the current model |
| I5: legacy models are selectable as 'today' but never recommended | a team on legacy Sonnet 5.5 is offered the identical-price 5.6 as an option, not told to stay on the old one by accident |
| I5: legacy models are selectable as 'today' but never recommended | the default model for Anthropic is the current Sonnet, not the legacy one |
| I5: legacy models are selectable as 'today' but never recommended | the intake prompt marks legacy models so the AI does not choose them for vague descriptions |
| OpenAI long-prompt bands now cover Sol and Terra (verified on OpenAI's pages) | doubles input and multiplies output by 1.5 once a prompt passes 272,000 tokens |
| minor: cache hit rate is a smooth estimate with no cliff | never decreases as volume grows, and adjacent volumes differ by at most a few points |
| minor: cache hit rate is a smooth estimate with no cliff | the Sonnet saving no longer jumps from $0 to a large number across one request (8,759 vs 8,761) |
| minor: cache hit rate is a smooth estimate with no cliff | is capped at 90% and is near zero for very rare requests |
| minor: public POST routes reject foreign, oversized and non-JSON requests | accepts a same-site JSON request |
| minor: public POST routes reject foreign, oversized and non-JSON requests | rejects another website's Origin (403), non-JSON content (415), oversize bodies (413) and malformed JSON (400) |
| minor: public POST routes reject foreign, oversized and non-JSON requests | both API services apply the guard before doing any work |
| minor: schema creation survives two cold starts racing | retries once on a duplicate-object error and rethrows anything else |
| minor: a saved report uses the price date the visitor's estimate used | accepts a date within one day of the server's, and ignores a stale or invalid one |

## `tests/docs.test.ts`: 32 tests

**What it covers:** Documentation and repository hygiene: required files exist, documentation matches the code, word limits, BUILD_LOG format (multi-line and Windows line endings accepted), Node requirement declared consistently, and no secrets in the repository or client code.

| Group | Test |
|---|---|
| required deliverable files exist with the exact names | has README.md |
| required deliverable files exist with the exact names | has ARCHITECTURE.md |
| required deliverable files exist with the exact names | has BUILD_LOG.md |
| required deliverable files exist with the exact names | has RETRO.md |
| required deliverable files exist with the exact names | has TESTS.md |
| required deliverable files exist with the exact names | has .github/workflows/ci.yml |
| required deliverable files exist with the exact names | has PRICING_SOURCES.md |
| required deliverable files exist with the exact names | has MODEL_TIERS.md |
| required deliverable files exist with the exact names | has PROMPTS.md |
| required deliverable files exist with the exact names | has GTM.md |
| required deliverable files exist with the exact names | has UNIT_ECONOMICS.md |
| required deliverable files exist with the exact names | has CUSTOMER_CONVERSATIONS.md |
| required deliverable files exist with the exact names | has LANDING_COPY.md |
| required deliverable files exist with the exact names | has METRICS.md |
| pricing and tier documents match the catalogue | lists every model with its ID, official source URL and check date |
| pricing and tier documents match the catalogue | uses the assignment's line format: '— <URL> — checked YYYY-MM-DD' |
| pricing and tier documents match the catalogue | places every catalogue model in a tier with a stated basis, and documents it |
| pricing and tier documents match the catalogue | labels the Meterline 20% discount as an assumption, not a provider price |
| PROMPTS.md contains the real prompt | includes the exact system prompt template used by the code |
| entrepreneurial documents obey the assignment's limits | GTM.md is 300-700 words |
| entrepreneurial documents obey the assignment's limits | UNIT_ECONOMICS.md is 300-700 words |
| entrepreneurial documents obey the assignment's limits | METRICS.md is 200-500 words and does not use daily active users as the North Star |
| entrepreneurial documents obey the assignment's limits | LANDING_COPY.md: headline <= 10 words, subheadline <= 25 words, five FAQs incl. the two required |
| BUILD_LOG.md uses the assignment's exact format | the real file has valid entries |
| BUILD_LOG.md uses the assignment's exact format | accepts multi-line values and Windows (CRLF) line endings |
| BUILD_LOG.md uses the assignment's exact format | rejects entries that break the format |
| Node version requirement is declared and documented consistently | package.json declares engines.node, and .nvmrc and the README agree |
| Node version requirement is declared and documented consistently | is at least as strict as the test tools' own requirements |
| secrets and the browser bundle | .env.example contains placeholder names only, and real env files are git-ignored |
| secrets and the browser bundle | no API key or database URL patterns appear in tracked source or docs |
| secrets and the browser bundle | client components never reference server secrets |
| secrets and the browser bundle | db/schema.sql defines every table the code uses |

## What is not tested automatically

- The live Gemini, Neon and Resend integrations (they need real credentials).
- A real browser: the component tests use a simulated browser (jsdom), and there are no end-to-end tests in Chrome or on a phone. Check the form, results page and shared report by hand, on desktop and on a phone.
- Lighthouse scores, which must be measured on the deployed site.
- Behaviour on Windows beyond line endings (simulated), and the GitHub Actions run.
