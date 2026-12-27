# Audit fixes: change record

This file records what changed after the pre-submission audit, and why. Nothing here describes work done on any other day; no commits were created. Dates are the real dates of the work (23 December 2026).

## Batch 1: C1, C2, C3, C4

| ID | Problem found | Files changed | Fix | Regression tests |
|---|---|---|---|---|
| C1 | Typing "0.5" in the token-ratio box failed validation on the first keystroke, replaced the whole results page with an error screen, hid the editor and left no way to recover except wiping the form | `src/components/results/line-assumption-editor.tsx`, `src/lib/validation.ts` (`OVERRIDE_LIMITS`), `src/lib/draft.ts` (`cleanOverrides`) | A value is saved only when it is a number inside its range; otherwise an inline message explains and the last valid value stays in use. Invalid overrides already stored are dropped instead of blocking validation | `tests/draft.test.ts` (C1 group), `tests/ui.test.tsx` (half-typed ratio, stale invalid override) |
| C2 | "We already use prompt caching" started unticked for everyone, so OpenAI, Google and DeepSeek users were promised caching savings they already receive automatically (for example $278.88 of $600 on a default support bot) | `src/lib/data/models.ts` (`automaticCaching`, `cachingDefaultFor`), `src/lib/draft.ts`, `src/components/check/check-client.tsx`, `src/components/check/workload-card.tsx`, `src/lib/intake/normalize.ts`, `src/lib/intake/prompt.ts`, `PROMPTS.md`, `PRICING_SOURCES.md` | The box starts ticked where the provider's own docs say caching is on by default (OpenAI, Google Gemini, DeepSeek), unticked for Anthropic (opt-in), and ticked-by-assumption where unverified (Mistral, Together) so no saving is invented. It follows the model unless the user has set it. A help line explains which case applies | `tests/draft.test.ts` (C2 group), `tests/intake.test.ts`, `tests/ui.test.tsx` |
| C3 | Three documentation tests failed on Windows (CRLF) line endings, and a normal multi-line `BUILD_LOG.md` failed the format test, which would have turned CI red | `tests/docs.test.ts`, new `.gitattributes` | Docs are read with CRLF normalised; the BUILD_LOG checker accepts multi-line values; the checker is tested directly with CRLF, bullet and malformed inputs; the test no longer hard-codes the author's North Star wording; `.gitattributes` forces LF | `tests/docs.test.ts` ("BUILD_LOG.md uses the assignment's exact format") |
| C4 | README said Node 20.9+, but Vitest 5, jsdom and ESLint 10 need newer Node, so `npm test` fails on Node 20 | `package.json` (`engines`), new `.nvmrc`, `README.md` | `engines.node` is `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`; `.nvmrc` says 22; README states the real requirement | `tests/docs.test.ts` ("Node version requirement") |

## Batch 2: I1, I2, I3, I11

| ID | Problem found | Files changed | Fix | Regression tests |
|---|---|---|---|---|
| I1 | If Gemini's reply had no `usageMetadata`, the code settled the day's spend to $0, refunding the whole reservation and defeating the "hard" cap | `src/lib/intake/gemini.ts` (`usageKnown`), `src/lib/intake/service.ts` | The reservation is replaced by the real cost only when Gemini reported token counts; otherwise the worst-case reservation stays counted | `tests/intake.test.ts` (two I1 tests) |
| I2 | Opening `/results` directly with nothing saved showed an estimate and a Save panel built from the placeholder starter values | `src/lib/draft.ts` (`calculated`), `src/lib/store.ts`, `src/components/check/check-client.tsx`, `src/components/check/intake-panel.tsx`, `src/components/results/results-client.tsx` | `/results` shows an estimate only after the visitor pressed Calculate (`calculated` flag); AI intake resets the flag | `tests/ui.test.tsx` (three I2 tests) |
| I3 | The model you use today was missing from the "top three options" for two of three presets | `src/lib/engine/optimize.ts` | The option list always includes the current model (top two others plus the current one when it is not in the top three), cheapest first | `tests/engine.test.ts` (I3 group, including a 300-case randomised check) |
| I11 | A price typo in `models.ts` passed every test (mutation test); no tests for the intake panel, save panel or public report page | new `tests/catalogue.test.ts`, `tests/ui-panels.test.tsx`, `tests/report-page.test.tsx`; `PRICING_SOURCES.md` (one cache line per model so it can be parsed) | A pinned price snapshot plus a model-by-model cross-check against `PRICING_SOURCES.md`; component tests for both server-facing panels; rendered-HTML privacy tests for the public report | The tests themselves. Re-introducing the earlier typos, a document typo, or a label leak now fails them (verified by mutation) |

Test count after Batch 2: 174 passing in 9 files.

## Batch 3: I4, I6, I7, I8, I9, I10

| ID | Finding and what was verified | Files changed | Fix | Regression tests |
|---|---|---|---|---|
| I4 | The audit said OpenAI batch+cache stacking was unverified. **Re-checked against OpenAI's own GPT-6.2 Sol page: "Batch costs 50% of Standard rates"**, and the Standard rate table includes the cached-input and cache-write columns. So the existing behaviour is supported; no price logic changed. It is our reading of the table rather than a sentence saying "stacks", so it is now documented as such. Mistral stays "cheaper of the two, never both" | `PRICING_SOURCES.md` | Documentation corrected and made precise | `tests/catalogue.test.ts` (stacking flags pinned), `tests/engine.test.ts` (I4 group: Mistral never combines; Anthropic and OpenAI halve the cached price; no batch without verified pricing) |
| I6 | Routing sent traffic to models below the stated quality tier without saying so, and justified the split as "typical" with no evidence | `src/lib/engine/optimize.ts` (`routeTierWarning`), `ARCHITECTURE.md` (new assumptions table), `src/components/results/line-assumption-editor.tsx` | Reason and assumptions now state when the routed-to model's tier is below the requirement and that the saving depends on those requests being easy. "Typical" replaced by "our judgment, not measured data". Rationale for each default share written down | `tests/engine.test.ts` (I6 group, swept over every model, task and quality) |
| I7 | The screen said "20% off list price" but the math applies it to the optimised spend and assumes it combines with caching and batch | `src/components/results/results-view.tsx`, `results-client.tsx`, `PRICING_SOURCES.md`, `src/lib/types.ts` | Wording now says exactly what is calculated | `tests/ui.test.tsx`, `tests/docs.test.ts` |
| I8 | The app could be used to email a link to any address with no limit besides per-IP; the email link base fell back to the request's own (forgeable) host | `src/lib/server/site.ts` (`configuredSiteUrl`), `reportService.ts`, `email.ts`, `src/components/results/save-panel.tsx` | Emails use only the owner-configured site address (no address, no email); at most one report email per address per 24 hours (new status `skipped`) | `tests/server.test.ts` (I8 group) |
| I9 | IP hashes used a public default salt; the first `X-Forwarded-For` entry was trusted. **Verified in Vercel's docs:** Vercel overwrites `X-Forwarded-For` and provides `x-vercel-forwarded-for` | `src/lib/server/ip.ts`, `src/lib/intake/service.ts`, `reportService.ts`, `.env.example`, `README.md` | In production the features that store IP hashes switch off until `IP_HASH_SALT` is set; Vercel's own header is read first; the limitation off Vercel is documented | `tests/ip.test.ts`, `tests/server.test.ts`, `tests/intake.test.ts` |
| I10 | Call requests and signups were rows nobody was told about, and the README never said how to read them | `src/lib/server/email.ts` (`sendOwnerNotification`), `reportService.ts`, `src/app/api/reports/route.ts`, `README.md`, `.env.example`, `src/app/privacy/page.tsx` | Optional `OWNER_EMAIL`: call requests are emailed to the owner (best effort); README has the SQL to read leads; privacy page discloses it | `tests/server.test.ts` (I10 group) |

Test count after Batch 3: 196 passing in 10 files.

## Batch 4: I5 and the minor issues

| ID | Finding and what was verified | Files changed | Fix | Regression tests |
|---|---|---|---|---|
| I5 | Anthropic's own pages list **Claude Opus 5.6** (`claude-opus-5-6`) and **Sonnet 5.6** (`claude-sonnet-5-6`, released 21 Dec 2026) as the latest, at the same prices; Opus 5.5 and Sonnet 5.5 are superseded. Artificial Analysis (index v5.1): Opus 5.6 = 65, Sonnet 5.6 = 59 | `src/lib/data/models.ts` (new models, `legacy` flag), `src/lib/data/tiers.ts`, `src/lib/engine/optimize.ts`, `src/lib/intake/prompt.ts`, `src/lib/presets.ts`, `workload-card.tsx`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md` | The 5.6 models are added and rated by the documented band rule (Sonnet 5.6 is therefore tier 3, flagged as provisional). The 5.5 models stay selectable as "today's model" but are never recommended; the AI prompt avoids legacy models. Cache minimum for 5.6 is unconfirmed, so 1,024 tokens is assumed | `tests/batch4.test.ts` (legacy group), `tests/catalogue.test.ts` |
| minor | OpenAI long-prompt surcharge was modelled only for Astra. **OpenAI's Sol page (read in full) and Terra page state it for them too** | `models.ts`, `PRICING_SOURCES.md` | Bands added for Sol and Terra. Luna's rule is unverified, so not modelled | `tests/batch4.test.ts`, `tests/catalogue.test.ts` |
| minor | Cache hit rate jumped from 0% to 90% at one volume | `src/lib/engine/cost.ts` | Smooth estimate `1 - exp(-lifetime/gap)` capped at 90% | `tests/batch4.test.ts` |
| minor | Anthropic documents that cache hits inside batch jobs are best-effort | `models.ts` (notes) | Caveat shown with Anthropic recommendations | covered by catalogue/notes display |
| minor | Intake silently overwrote typed workloads | `src/components/check/intake-panel.tsx` | Asks "Replace" or "Keep" when the form has the visitor's own data | `tests/ui-panels.test.tsx` |
| minor | Clearing the Meterline/peak boxes snapped them to 0 | `src/components/results/results-client.tsx` | Valid numbers only are saved; the text is never rewritten | `tests/ui.test.tsx` (existing assumption test) |
| minor | Accessibility polish | `workload-card.tsx`, `src/components/ui.tsx`, `site-chrome.tsx` and other components | `role="group"` on labelled cards; 13px help text raised to 14px; footer links underlined | axe scan re-run (below) |
| minor | Cross-site, non-JSON and oversized POSTs were accepted | new `src/lib/server/requestGuard.ts`, both services | JSON-only, same-site Origin, size caps (20k / 100k characters) | `tests/batch4.test.ts` |
| minor | Two cold starts could collide creating tables | `src/lib/server/db.ts` | One retry on duplicate-object errors; other errors rethrown | `tests/batch4.test.ts` |
| minor | Browser and server price dates could differ at midnight UTC | `reportService.ts`, `validation.ts`, `save-panel.tsx`, `results-client.tsx` | The saved report uses the visitor's price date if within one day of the server's | `tests/batch4.test.ts` |
| minor | Layout duplicated the site-URL logic; "typically a few seconds" was unmeasured | `src/app/layout.tsx`, `ARCHITECTURE.md` | Shared helper; claim removed | n/a |

## Not fixed, and why

- **Gemini 429/5xx responses keep their budget reservation (audit m8).** This is deliberately conservative: the cap errs towards stopping early rather than overspending. Left as is.
- **A global-cap denial of service** (about 43 IPs could use the day's AI budget) remains possible by design; the manual form still works. Documented in `ARCHITECTURE.md`.
- **Per-IP limits off Vercel can be spoofed.** Documented in the README; the global cap still holds.
- **Live Gemini, Neon, Resend, Lighthouse, a real phone/desktop browser and GitHub Actions** cannot be verified from here.
- **Excerpt-only prices** (Google, Mistral, OpenAI Astra/Terra/Luna, Anthropic 5.6, Haiku/Opus cache minimums) still need a browser re-check by you.
- **Customer conversations, RETRO, screenshots, video, deploy, Google Form, real hours in BUILD_LOG** are yours to do.
