# CostPilot

CostPilot is a browser-based estimator for teams that use large language model APIs. It uses a team's workload volumes and published token prices to estimate current spend, then shows which savings might come from changing models, prompt caching, batch processing, or routing some requests to a smaller model. It was built for a web development internship assignment using Meterline as the fictional partner.

The intended users are startup founders, engineering leads, and developers who want a first-pass view of LLM spend without connecting provider accounts. The estimate is only as good as the inputs and assumptions: it is not a bill audit or a promise that another model will work equally well.

**Repository:** [github.com/Ronak4223/CostPilot](https://github.com/Ronak4223/CostPilot)  
**Live app:** No deployed URL is recorded in this repository. Add the real URL before submission if the deployment is available.  
**Demo video:** A local recording was supplied, but no shareable URL was supplied. Upload it to Google Drive or YouTube and replace this line with its real link.

## Screenshots

These supplied screenshots show the workload intake and results flow.

![Plain-English workload intake](public/screenshots/workload-intake.png)

![Editable workload fields](public/screenshots/workload-fields.png)

![Savings summary](public/screenshots/results-summary.png)

![Model recommendations](public/screenshots/model-recommendations.png)

## What the application does

1. A visitor adds one or more workloads by hand, or describes them in plain English. Gemini can suggest editable fields; the visitor reviews those suggestions before calculating.
2. CostPilot prices the current setup from its local model catalogue. Users can enter request volume, average input and output tokens, task type, quality needs, repeated-prefix share, and requests that can wait for batch processing.
3. The deterministic engine evaluates model changes or routing, prompt caching, and batch pricing in order. Each step is priced against the previous step so savings are not added twice. The assumed 20% Meterline committed-capacity discount is displayed separately.
4. Results include monthly and annual estimates, a per-lever breakdown, workload-level recommendations, alternative models, assumptions, and the arithmetic behind each line.
5. A visitor can save a report with an email address. The public report link uses a random ID. The report table contains inputs with workload names replaced by generic labels; contact details are kept in a separate leads table.

AI is only used to extract workload details. It does not calculate costs or select savings recommendations. Calculation runs in the browser, and the server recalculates from validated inputs when a report is saved.

## Technology and architecture

| Area | Implementation |
|---|---|
| Web application | Next.js 16 App Router, React 19, and TypeScript |
| Styling | Tailwind CSS 4 and small project-owned components |
| Validation | Zod schemas shared by client and server |
| Database | Neon PostgreSQL through `@neondatabase/serverless` and parameterized SQL; this repository does not use Drizzle ORM |
| Natural-language intake | Gemini Developer API called with server-side `fetch` |
| Email | Resend HTTP API called with server-side `fetch` |
| Tests and CI | Vitest, ESLint, TypeScript, and GitHub Actions |
| Deployment target | Vercel; a live deployment URL is not present in the repository |

The main paths are `src/app/` for pages and route handlers, `src/components/` for the interface, `src/lib/engine/` for cost calculations, `src/lib/data/` for model prices and tiers, and `src/lib/server/` for database, limits, reports, and email. See [ARCHITECTURE.md](ARCHITECTURE.md) for the flow and trade-offs.

### Main user journey

The landing page links to `/check`. The form stores drafts in that browser's `localStorage`. Its optional plain-English panel posts to `/api/intake`; the server validates the request, applies per-IP limits, reserves budget in PostgreSQL, and then calls Gemini. The returned JSON is checked with Zod and normalized before the browser can use it.

After review and calculation, `/results` displays the estimate. Saving sends the validated workload inputs and contact fields to `/api/reports`. The server recalculates the estimate, stores the report and lead separately, then attempts to email a link. `/report/[id]` reads the public report data only; it does not read lead details.

## Run locally

Use Node.js **22.22.2 or later on the 22 line, 24.15 or later on the 24 line, or 26 or later**. Node 25 is outside the `package.json` engine range. `.nvmrc` selects Node 22. Git and npm are also needed.

```powershell
git clone https://github.com/Ronak4223/CostPilot.git costpilot
cd costpilot
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. With no environment values, manual calculations still work. AI intake and saving reports are disabled when their required services are not configured.

### Environment variables and external accounts

| Variable | Needed for | Setup |
|---|---|---|
| `DATABASE_URL` | Saving reports, leads, rate limits, and the Gemini spend cap | Neon PostgreSQL connection string |
| `GEMINI_API_KEY` | Plain-English workload intake | Google AI Studio API key |
| `RESEND_API_KEY` | Emailing report links and optional owner alerts | Resend API key |
| `EMAIL_FROM` | Sender address for Resend | A sender address allowed by the Resend account; a verified domain is needed for normal delivery |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL and trusted email links | The deployed HTTPS origin |
| `IP_HASH_SALT` | Production IP hashing for intake and report limits | A long, unique random value; without it these production actions turn off |
| `OWNER_EMAIL` | Email notification when a visitor requests a call | Optional recipient address |
| `LLM_DAILY_CAP_USD` | Lowering the Gemini daily spend limit | Optional; defaults to $4 and cannot exceed $5 |
| `GEMINI_MODEL` | Choosing the intake model | Optional; defaults to `gemini-3.5-flash-lite` |

All values in `.env.example` are blank placeholders. Put real values in `.env.local`, which must stay uncommitted. Database tables are created on first use; `db/schema.sql` documents them if you want to inspect the schema. The main tables are `reports`, `leads`, `rate_limits`, `email_send_limits`, and `llm_spend`.

### Available project commands

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

The repository includes a GitHub Actions workflow that runs these commands after `npm ci` on pushes to `main` and on pull requests. The documentation-only task that prepared this assignment pack did not rerun these checks.

## Deployment

Vercel is the configured target described by the project. A deployment needs a Vercel project plus the production environment variables above. The repository snapshot and supplied screenshots do not establish that a production deployment is live, so its URL and real-service behavior still need to be confirmed before submission. The live Gemini, Neon, and Resend paths are not demonstrated by the automated tests; their HTTP/database boundaries are exercised with local test doubles.

## Key decisions and trade-offs

- The engine uses verified provider prices and omits unverified cache or batch discounts instead of guessing.
- Savings are evaluated in sequence and rounded at each step so the displayed lever values reconcile with the total.
- Model quality tiers are estimates from public evidence and product judgment, not guarantees about a team's prompts.
- Caching, batch, routing shares, and the 20% Meterline discount are assumptions. Users can edit the supported workload assumptions and see their effect.
- Rate limits and the Gemini budget ledger use PostgreSQL tables to avoid another service at this assignment's scale. A higher-traffic version would need load testing and likely a dedicated counter store or cache.
- The public report and private lead use separate tables. The shared report can still be read by anyone who has its link, so users should not put confidential workload details into it.

## Current limitations and submission status

- The repo has one visible commit, `Initial CostPilot submission` (27 December 2026). It does not contain a verifiable seven-day work timeline or a deployment URL.
- Provider pricing entries marked `official-excerpt` and several model-tier placements need a fresh browser check before relying on them. The catalogue's check dates are recorded in [PRICING_SOURCES.md](PRICING_SOURCES.md).
- The real Gemini, Neon, and Resend accounts have not been verified by the repository's automated tests. Email delivery to arbitrary recipients also depends on sender-domain verification.
- Lighthouse scores, production analytics, and real customer conversations are not recorded. `CUSTOMER_CONVERSATIONS.md` is a pending template, not interview evidence.
- The form is saved only in the current browser. Price-change interest is stored, but automatic price alerts are not implemented.
- Per-IP limits rely on trusted deployment headers; the project expects Vercel's client-IP header. Other hosts need an explicit trust review.

## Documentation guide

- [ARCHITECTURE.md](ARCHITECTURE.md) — system flow, responsibilities, privacy, failure handling, and scaling considerations.
- [BUILD_LOG.md](BUILD_LOG.md) — evidence-limited reconstruction of the requested seven development days.
- [RETRO.md](RETRO.md) — project-level reflection draft with personal details left for the developer to confirm.
- [TESTS.md](TESTS.md) — test structure and the last result recorded in project notes.
- [PRICING_SOURCES.md](PRICING_SOURCES.md) and [MODEL_TIERS.md](MODEL_TIERS.md) — catalogue sources and quality-tier assumptions.
- [PROMPTS.md](PROMPTS.md) — the actual Gemini prompt and validation flow.
- [GTM.md](GTM.md), [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md), [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md), [LANDING_COPY.md](LANDING_COPY.md), and [METRICS.md](METRICS.md) — assignment planning and reflection documents.
