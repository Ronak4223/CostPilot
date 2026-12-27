# Build log

## Evidence note

This repository has one visible Git commit, `Initial CostPilot submission`, dated 27 December 2026. A dated audit note in `docs/AUDIT_FIXES.md` records a set of fixes on 23 December 2026, but it does not show a seven-day commit history. The day numbers below organize the work by the seven stages requested in the assignment. They are not a verified calendar sequence. The date in each heading is the date of the surviving repository snapshot, not a claim that each stage happened on that date. Hours are not recorded. The shipped items below are visible in the repository; personal memories, meetings, exact order, and daily blockers cannot be recovered from these files.

## Day 1 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The project describes a cost-estimation problem for teams already using LLM APIs, with an assignment scenario centered on Meterline. The README and landing page define the audience as engineering teams and founders who want to understand their spend and possible savings. The repository does not include a separate dated planning document, so I cannot verify when the problem statement or MVP scope was written.
**Learned:** The product needs to show the assumptions behind its savings estimate. A headline number without a way to inspect token volumes, prices, or savings levers would be difficult to trust.
**Stuck on:** No day-specific blocker is recorded. The original planning notes and exact assignment brief used during this stage are not in Git.
**Tomorrow:** No next-day plan is recorded. A sensible follow-up is to add the original planning notes if they exist, so the scope can be compared with the finished application.

## Day 2 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The snapshot includes the landing page, navigation, workload form, results views, shared-report page, and shared UI components. The supplied screenshots show the plain-English intake panel, editable workload fields, savings summary, and model recommendation cards. The form keeps a browser-local draft, and the screenshots document a desktop workflow. They do not establish when the interface was built or how it behaves on every phone size.
**Learned:** Keeping the manual form available is important because intake is optional and depends on an external AI service. The user should be able to calculate an estimate without an account or API key.
**Stuck on:** No dated UI feedback or accessibility review record is available. The app has no verified Lighthouse result in the repository.
**Tomorrow:** No next-day plan is recorded. If the original responsive-design review exists, attach its findings before making claims about device testing.

## Day 3 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** `src/lib/engine/cost.ts` prices one workload, and `src/lib/engine/optimize.ts` compares model changes, routing, caching, and batch processing. The catalogue contains 21 model entries across six providers. The engine applies savings in sequence, labels assumptions, and keeps the Meterline discount separate. Model prices and sources are documented in `PRICING_SOURCES.md`; quality placements are in `MODEL_TIERS.md`.
**Learned:** Cache writes can cost more than the baseline when the hit rate is low, so caching is only selected when it reduces the prior step's cost. Batch and cache savings can be combined only where the catalogue marks the provider rule as supported.
**Stuck on:** Some catalogue entries are marked as based on official excerpts, and several quality placements are judgment calls. Those entries need a fresh provider-page review before submission.
**Tomorrow:** No next-day plan is recorded. A practical next step is to re-check the excerpt-only pricing rows and record any corrections with their source dates.

## Day 4 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The intake code uses Gemini to turn a bounded text description into draft fields. A prompt, JSON schema, Zod validation, normalization, timeout, retry without response-schema mode, per-IP limits, and a daily spending reservation are present. The model does not receive prices and does not calculate savings. The browser requires the visitor to review AI suggestions before calculation.
**Learned:** AI output needs a strict validation boundary, and an unavailable usage count must not refund a worst-case budget reservation. The recorded audit fix keeps that reservation when Gemini does not return usage metadata.
**Stuck on:** The automated tests stub the Gemini HTTP boundary. The repo does not record a successful live API call or real account credentials.
**Tomorrow:** No next-day plan is recorded. Before launch, test the current prompt against a real key using non-sensitive sample workloads and record the observed result.

## Day 5 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The server creates PostgreSQL tables for reports, leads, rate limits, email throttling, and LLM spend. `/api/reports` validates inputs, recalculates the estimate, saves sanitized report data separately from contact data, and tries to send the link through Resend. A call request can trigger an owner email when `OWNER_EMAIL` is configured. The public report page reads report data without querying the leads table.
**Learned:** A public report link can avoid exposing email and company fields while still allowing anyone with the link to see the estimate. Email delivery and database availability need to be described separately from a successful on-screen calculation.
**Stuck on:** The repository does not prove that Neon or Resend was configured or tested with production credentials. Report and lead inserts are separate writes, so partial failure can leave inconsistent records.
**Tomorrow:** No next-day plan is recorded. If the services are available, verify a save, email, and shared-link open in a non-production account before submission.

## Day 6 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The repository contains engine, catalogue, intake, server, IP, report-page, and component tests. `docs/AUDIT_FIXES.md` records regression fixes for budget reservations, provider caching defaults, result state, recommendation lists, cache/batch stacking assumptions, email handling, and other edge cases. `TESTS.md` records 216 passing tests as the last reported result; that result is historical project documentation and was not rerun while preparing these assignment documents.
**Learned:** Regression tests are more useful when they pin the source catalogue and important user-facing behavior, not only the arithmetic in one happy-path example. External-provider calls still need separate real-service checks.
**Stuck on:** No dated notes show the exact order of the audit batches or who ran each check. This task was explicitly documentation-only and did not run another lint, type-check, test, or build cycle.
**Tomorrow:** No next-day plan is recorded. Run the CI workflow before final submission and keep its actual result with the assignment evidence.

## Day 7 — 2026-12-27
**Hours worked:** Not recorded. The heading date is the snapshot date; the date of this stage is unknown.
**Shipped today:** The repository has a GitHub Actions workflow for pushes to `main` and pull requests. The supplied four screenshots have been copied under `public/screenshots/`. The documentation set covers architecture, tests, prices, tiers, prompts, GTM, unit economics, metrics, landing copy, and customer conversations. The only visible commit is the initial submission snapshot; the repository does not include a deployment URL.
**Learned:** A polished assignment pack still needs honest evidence. A local video file is not a shareable demo link, and a planned launch, interview, test, or deployment should not be described as completed without a record.
**Stuck on:** The video has no shareable URL in the supplied materials, the production URL is absent, three customer interviews are not recorded, and personal retrospective details and real hours cannot be inferred from code.
**Tomorrow:** No next-day plan is recorded. Add the real deployment URL and hosted video link, complete the three interviews, write personal reflection answers and hours, and re-check any pricing sources flagged as excerpt-based.
