# Architecture

CostPilot is one Next.js App Router application written in TypeScript. Pages, API routes, and the cost engine are in the same repository and are intended to deploy together on Vercel, with Neon PostgreSQL for reports and server-side counters. The repository contains a Vercel target and CI workflow, but no live deployment URL. There are no queues, microservices, or background workers in this version.

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    A[Landing page] --> B[Form: step 1 describe, step 2 workloads]
    B <--> LS[(localStorage: form state)]
    B --> C[Cost engine in the browser]
    C --> D[Results page]
    D --> E[Save panel]
  end

  subgraph Vercel["Next.js on Vercel (server)"]
    I["POST /api/intake"]
    R["POST /api/reports"]
    P["GET /report/[id] + social image"]
    ENG[Cost engine: pure functions]
  end

  B -- "plain-English text, max 2,000 chars" --> I
  I -- "rate limit, then budget reservation" --> DB[(Neon Postgres)]
  I -- "prompt, 15 s timeout" --> G[Google Gemini API]
  G -- "JSON, validated by Zod" --> I
  I -- "suggested fields, marked stated / inferred / missing" --> B

  E -- "workloads, assumptions, contact" --> R
  R --> ENG
  R -- "report (public) and lead (private), separate tables" --> DB
  R -- "report link" --> M[Resend email API]
  P -- "reads the reports table only" --> DB
```

## Data flow: from plain English to a shared report

1. The visitor types a description (at most 2,000 characters) and presses the button. The browser posts it to `/api/intake`.
2. The server checks the body, then **per-IP rate limits** (5 a minute, 20 a day, counted in Postgres), then **reserves** the worst-case cost of one call in the day's spending row. If the day's total would pass the cap, no call is made.
3. The server calls Gemini with the system prompt in `PROMPTS.md`, a 15-second timeout and a JSON schema. The model sees only the text and the list of model IDs: no prices.
4. The reply is parsed and **validated with Zod**. Anything invalid, or any failure, returns a clear message and the browser shows the manual form. Valid output is normalised: unknown models, impossible numbers and unverifiable "stated" labels are downgraded to `missing` or `inferred`.
5. The browser fills the form, marks each AI value (**AI guess** / **Missing**), and **blocks calculation until the visitor ticks that they reviewed it**. No cost is calculated before then.
6. Pressing calculate validates the form with Zod and runs the **cost engine in the browser**. Results are instant, and nothing is sent to the server.
7. On the results page the visitor can edit every assumption and watch the numbers update. Email is requested only here, after the results are visible.
8. Saving posts the *inputs* (never the totals) to `/api/reports`. The server re-validates with the same Zod schemas, rate-limits (5 saves an hour per IP), **re-runs the engine itself**, stores the public report and the private lead in **separate tables**, and then tries to send the link by email.
9. `/report/[id]` reads only the `reports` table. It renders the same results component, with the visitor's workload names replaced by "Workload 1, 2…". The 1200x630 social image and Twitter card image are generated per report by the same data.

## The cost engine (`src/lib/engine/`)

Pure TypeScript with no React, network, database or AI imports, so it is deterministic and unit-testable (`tests/engine.test.ts`).

- `cost.ts` prices one model on one block of traffic: input, output, caching (fresh tokens, cache writes on misses, cache reads on hits) and batch, using that model's own rules from `src/lib/data/models.ts`.
- `optimize.ts` decides what to recommend per workload, in a fixed order that prevents double counting: **today's cost (C0), then the model change or routing (C1), then prompt caching (C2), then batch (C3)**. The assumed Meterline discount (C4) is applied last and shown separately. Each step is "the lower of the previous cost and the cost with this lever", and a model change is only allowed if it is no dearer like-for-like, so `C0 >= C1 >= C2 >= C3 >= 0` and the lever savings always add up to `C0 - C3`, never more than the bill. A randomised test checks this on 400 workloads.

## Assumptions that shape the numbers (and why)

Everything in this table is a product assumption, shown in the app with an "Estimate" label and editable. None is a provider fact.

| Assumption | Default | Why this default |
|---|---|---|
| Share of requests routed to a small model | Classification 60%, chat 50%, summarization 50%, RAG 40%, code 25%, agentic 20% | **Judgment, not measured data.** The reasoning: classification and extraction have narrow, repetitive inputs, so most requests are easy; open-ended chat is mixed; code and multi-step agent work have the fewest requests a small model can safely handle. Real traffic varies a lot, which is why the value is editable per workload |
| Routing is never used for "must stay frontier" | n/a | The requirement forbids sending any traffic to a weaker model |
| The routed model may be below your quality tier | n/a | By definition routing sends easy requests to a weaker model. The app says when the target's tier is below your requirement and warns that the saving depends on those requests really being easy |
| Cache hit rate | 90% if requests arrive more often than the cache lifetime, else 0% | A cache entry only helps if it is still alive at the next request. Provider lifetimes are documented for Anthropic (5 minutes) and OpenAI (30 minutes) and assumed (5 minutes) elsewhere |
| Meterline committed capacity | 20% | The assignment says to assume a flat 20% off list price. We apply it to the *optimised* spend, assuming it combines with caching and batch, which is an assumption and is labelled as such |
| A model change must beat staying put by 5% | 5% of today's cost | Avoids recommending a migration for pennies |

## Stack and why

| Layer | Choice | Why this, for this project | Alternatives considered | Limits and risks |
|---|---|---|---|---|
| Frontend and backend | **Next.js + React + TypeScript** | One repo and one deploy for pages, API routes and server-rendered share pages with social images (`next/og`). TypeScript catches mistakes early and documents the data shapes. | Vite + React plus a separate API (two things to deploy); SvelteKit (less familiar to the author) | This starter ships a very new Next.js version with an experimental "Cache Components" mode on by default; it was switched off for simplicity |
| Styling | **Tailwind CSS**, hand-written components | A custom light design without a template look; no UI library to learn | shadcn/ui, MUI | More markup per component |
| Validation | **Zod** (shared by form and server) | One definition of "valid" used in the browser and the server | Hand-written checks | None significant |
| Form handling | Controlled React state + Zod, persisted to `localStorage` | Fewer concepts than React Hook Form for a form this size | React Hook Form | `localStorage` is per browser and can be cleared |
| Database | **Neon Postgres** via its serverless driver, plain SQL | Free tier that does not pause for inactivity, standard SQL | Supabase (free projects pause after inactivity), Cloudflare D1, Firebase | Free-tier storage and compute limits |
| Rate limits and spend cap | **Counter tables in Postgres** | One atomic SQL statement each; no extra service | Redis/Upstash | Fine at this scale; see "10,000 a day" |
| AI | **Gemini 3.5 Flash-Lite**, free tier, REST | The author has no paid API credits; Flash-Lite is cheap even when paid | Claude Haiku 5.5 or GPT-6 Luna (need credits) | Free-tier limits are not published; prompts on the free tier may be used by Google (disclosed to users) |
| Email | **Resend** HTTP API | Simple API; honest failures | Postmark, Amazon SES | Delivers only to the account owner until a domain is verified |
| Charts | Plain HTML/CSS bars | Four bars need no library; faster and accessible | Recharts, Chart.js | Less interactive |
| Tests, CI, hosting | **Vitest, ESLint, GitHub Actions, Vercel** | Fast, familiar, free | Jest, Playwright | No browser-level tests |

## How LLM cost and latency stay bounded

| Control | Value |
|---|---|
| Input size | 2,000 characters, enforced on the server before any paid call |
| Output size | `maxOutputTokens` 1,500 |
| Latency | 15-second timeout, then the manual form (typical response times have not been measured) |
| Per-IP limits | 5 a minute and 20 a day |
| Global daily cap | Worst-case cost of each call is **reserved** atomically before the call. Cap default **$4**, hard ceiling **$5**: the setting can be lowered but never raised above $5. |
| Cost per call | Counted at Gemini 3.5 Flash-Lite's paid list price ($0.30 / $2.50 per 1M tokens): at most about $0.0046, so the $4 cap allows roughly 860 calls a day. The free tier costs nothing, but we count it anyway, so the cap would still protect a billed key. |
| When the cap is hit | `429 budget`: the browser shows "daily AI budget used up, resets at midnight UTC" and the manual form |
| No database | AI intake switches off (the cap cannot be proven), and the site says so |
| One retry | A single retry without the schema if Gemini rejects its format; each attempt reserves budget separately, and a rejected request is refunded |

## Security and privacy

- Secrets (`DATABASE_URL`, `GEMINI_API_KEY`, `RESEND_API_KEY`) are read only in server code; a test scans client components for them. `.env.local` is git-ignored and `.env.example` holds placeholders only.
- All input is validated on the server, whatever the browser did. All SQL is parameterised.
- The public page can only call `getPublicReport()`, which selects from `reports` alone. Report IDs are 96 random bits. Public reports are `noindex`. A test saves a lead with a distinctive email, company and workload name and asserts none appears in the public data.
- IPs are stored only as salted hashes. Descriptions typed into AI intake are not stored or logged.
- A hidden honeypot field catches simple bots.

## Failure handling and operational limits

- Manual workload entry remains available when Gemini is unconfigured, rate-limited, over budget, times out, or returns invalid JSON. Intake errors include a reason and point the visitor back to the form.
- The server counts Gemini input tokens before generation and reserves a worst-case amount against the daily cap. If returned usage is known, the reservation is settled to the reported token cost. If usage is missing, the reservation stays counted; this is intentionally conservative.
- Report saving fails closed when PostgreSQL or the production IP salt is missing. The browser's calculated result remains available, but there is no saved link.
- A report row and lead row are separate writes, not a transaction. A database failure between them can leave an orphaned public report or a lead without an email status update. The current interface does not include a repair queue or admin dashboard.
- Resend failures do not delete the saved report. The response tells the visitor whether email was sent and exposes the report URL on screen. A call-request notification to `OWNER_EMAIL` is best effort and does not change the visitor response.
- Report emails use `NEXT_PUBLIC_SITE_URL` rather than an untrusted request Host header. A missing canonical URL prevents an email from being sent with a potentially attacker-controlled link.
- Public report IDs are hard to guess, but reports are not access-controlled: anyone with a link can view the sanitized report. Users are warned not to include confidential workload details.

## What I would change to handle 10,000 reports a day

10,000 saved reports a day averages about 0.12 saves a second, but that average hides bursts. Each save also validates inputs, recalculates the estimate, writes report and lead rows, touches rate-limit counters, and may call Resend. Public report views add database reads. The average alone is not enough to claim the current deployment can handle that volume; it needs a load test against the selected Vercel and Neon plans.

1. **Benchmark the actual deployment first.** Measure burst traffic, public report views, database connection use, and Resend latency before changing the design.
2. **Move hot rate counters to a managed Redis service** if Postgres counter writes become a bottleneck; keep the daily LLM spend reservation atomic.
3. **Use Neon's pooled endpoint and review indexes** as tables grow. Retain or expire old rate-limit windows deliberately.
4. **Cache immutable public reports and social images at the CDN** after checking cache headers and privacy expectations.
5. **Queue email delivery** with retries and delivery webhooks so a slow provider does not delay saving a report.
6. **Add a price refresh process and budget alerts.** Stale catalogue data and silent usage growth are material correctness and cost risks.
7. **Add privacy-conscious analytics and an admin view** with counts and savings bands, not raw intake text.

The Gemini intake cap is separate from saved-report volume: each attempted AI extraction consumes a reservation, with a $4 default daily cap and a $5 hard ceiling. At the code's documented paid-price estimate of up to about $0.0046 per maximum-sized request, the cap allows roughly 860 worst-case calls per day; some requests will be cheaper, while calls without usage metadata retain the full reservation.

## Known limitations

- The AI intake path is documented as tested with the HTTP layer stubbed; it needs a real key to be proven against the live API.
- Quality tiers are estimates (see `MODEL_TIERS.md`). Cache lifetimes and minimum cache sizes for several providers are assumptions, listed in the app as estimates.
- Some prices come from provider pages seen as excerpts and must be re-checked in a browser (see `PRICING_SOURCES.md`).
