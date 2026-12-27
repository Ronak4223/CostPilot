# Go-to-market plan

This is a launch plan for an early-stage assignment project, not a report of marketing activity already completed. CostPilot has no analytics instrumentation or verified customer interviews in the repository, so the numbers below are targets and assumptions.

## Target market and ideal customer

The first audience is a founding engineer, backend lead, or first AI hire at a seed to Series A software company with an LLM feature already in production. A useful starting profile is a team of roughly 5–40 engineers spending a few thousand dollars a month on APIs, with more than one workload and no regular review of model choice. A second audience is an engineering manager at a larger SaaS company who needs a simple way to compare a chatbot, retrieval workflow, and offline classification job.

The trigger is usually an invoice that rose after a launch, traffic growth, or provider pricing change. The person wants to know whether the increase comes from request volume, tokens, or model choice, and whether a lower-cost setup is plausible without sending production prompts to a sales team. CostPilot's form is designed for manual volume estimates; its optional natural-language intake can help users who do not know token counts, but it is not an integration with provider billing data.

## Positioning

CostPilot is a free first-pass LLM spend estimator that shows its arithmetic. It compares six providers and 21 catalogue entries, then applies model changes, caching, batch, and routing in a fixed order. Prices come from provider pages; cache, routing, and quality assumptions are labelled. The product does not promise equivalent output quality, and it does not claim to replace a provider invoice or a production benchmark. This makes it more useful for a technical conversation than a generic “save up to X%” calculator.

For Meterline, the assignment partner, the report can create a reason to discuss committed capacity or routing when a team estimates substantial monthly savings. The 20% committed-capacity discount in the app is explicitly an assignment assumption, not a real Meterline quote.

## Initial acquisition plan

Start with three customer conversations with engineers or founders who pay for LLM APIs. The interviews are still pending; the existing interview guide provides consent wording and questions. After the conversations are completed, invite participants to enter their own estimates and forward the tool to one peer if it is useful.

For a small, no-paid-budget launch, use one clear worked example in a Show HN post, answer relevant questions in developer communities, and publish a short comparison of workloads across providers using the catalogue. Candidate communities include Hacker News, r/LLMDevs, Indie Hackers, the LangChain community, and provider developer forums. Follow each community's current posting rules and answer the question before sharing a link. Do not present an illustrative engine example as customer evidence.

The initial 30-day target can be 100 completed calculations, with a weekly review of starts, completions, saved reports, and reports above the $1,000-per-month savings threshold. These are targets, not existing metrics: the current application does not track visits or form events. Before treating the funnel as measured, add privacy-conscious analytics that stores event counts and savings bands rather than raw workload descriptions.

## Distribution and opportunities

The strongest potential channel is Meterline's own gateway or usage dashboard. If customers consent and Meterline can supply verified traffic summaries, it could pre-fill a CostPilot report from request counts and token sizes. That would reduce user effort and make the estimate better grounded than manually entered numbers. This integration is a product opportunity, not something implemented in the current repository.

The main challenges are trust and qualification. Public prices change, quality tiers are estimates, and a cheap model may fail on a team's prompts. Many small workloads will have little to save, so broad traffic may create few sales conversations. The best launch should explain those limits up front, test whether engineers understand the estimates, and focus outreach on teams with recurring, high-volume usage rather than optimizing for raw page views.
