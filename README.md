# CostPilot

CostPilot is a free web app that shows a team what it spends on LLM APIs and where it could realistically spend less. It is built for engineers and founders who picked one model at launch and never revisited it, and it doubles as a lead-generation tool for Meterline (a fictional company created for an internship assignment) by offering a call to teams with large potential savings.

**Live app:** TODO: add your deployed URL here once deployed (for example `https://costpilot-yourname.vercel.app`).
**Demo video:** TODO: add your video link here.

## Screenshots

TODO: add at least three real screenshots of the deployed app before submitting. Suggested: (1) the landing page, (2) the results page, (3) a shared public report. Save them in `docs/screenshots/` and link them here, for example `![Results page](docs/screenshots/results.png)`. Do not use mock-ups.

## What it does

1. Describe your LLM workloads in plain English (an AI turns it into editable fields) or fill in a form: provider, model, requests per month, tokens, task type, quality requirement, repeated-prefix share and share that can wait 24 hours.
2. A deterministic calculator prices your bill from verified provider prices and tests four savings levers in a fixed order: cheaper model, prompt caching, batch pricing and routing. Meterline's assumed 20% committed-capacity discount is shown separately.
3. See your result: current and optimised spend, monthly and annual savings, a per-lever chart, per-workload advice with the top three model options, and a "show the math" panel. Every assumption is labelled as an estimate and can be edited.
4. Save the report with an email to get a public, shareable link with a social preview image. The shared page never shows your email or company.

The AI is used **only** to turn text into form fields. All prices, savings and recommendations come from tested code.

## Quick start (Windows 11, PowerShell in VS Code)

You need **Node.js 22.22.2 or newer on the 22 line, or 24.15+** (check with `node -v`; the repo's `.nvmrc` says 22) and Git. Older versions such as Node 20 can run the app but cannot run the test tools (Vitest 5 and jsdom require Node 22.12+/22.22.2+).

```powershell
git clone <your-repo-url> costpilot
cd costpilot
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:3000. With **no** keys in `.env.local` the calculator works fully; saving reports, plain-English intake and email show an honest "not configured" message instead of failing.

### Run the checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

### Turn on the optional services (all have free tiers)

| Feature | Variable(s) | How to get it |
|---|---|---|
| Saving reports, AI spending cap | `DATABASE_URL` | Create a free project at https://neon.tech, copy the connection string. Tables are created automatically on first use. |
| Plain-English intake | `GEMINI_API_KEY` | Create a free key at https://aistudio.google.com. Intake also needs `DATABASE_URL`, because the spending cap lives in the database. |
| Emailing report links | `RESEND_API_KEY`, `EMAIL_FROM` | Create an account at https://resend.com. **Until you verify a domain there, Resend delivers only to your own account email**, and CostPilot will say the email could not be delivered. |
| Links and share images | `NEXT_PUBLIC_SITE_URL` | Your deployed URL, for example `https://costpilot-yourname.vercel.app` |
| **IP hashing (required in production)** | `IP_HASH_SALT` | Any long random string you make up, for example 32+ random characters. Without it, AI intake and saving reports switch themselves off in production. |
| Call-request alerts | `OWNER_EMAIL` | Optional. Your email, so every "request a call" lead is also emailed to you. With Resend's test sender it must be your own Resend account email. |
| Tuning | `LLM_DAILY_CAP_USD`, `GEMINI_MODEL` | Optional; see `.env.example`. The daily cap defaults to $4 and can never exceed $5. |

Put the values in `.env.local` (never commit it) and restart `npm run dev`.

### Deploy to Vercel

1. Push the repository to GitHub (public).
2. At https://vercel.com choose **Add New, Project**, import the repository, and keep the defaults (Next.js is detected).
3. Under **Environment Variables** add the variables from the table above (**including `IP_HASH_SALT`**), then **Deploy**.
4. Set `NEXT_PUBLIC_SITE_URL` to the URL Vercel gives you and redeploy.
5. Open the deployed site, run a calculation, save a report, and open the shared link in a private window to confirm it works without login.

### Seeing your leads

Saved reports and leads live in your Neon database; there is no admin page. To read them, open your project in Neon, choose **SQL Editor**, and run:

```sql
select created_at, email, company, role, spend_band, intent, email_status, report_id
from leads
order by created_at desc;
```

`intent` is `save`, `call` (asked for a Meterline call) or `price_alerts`. To see only call requests add `where wants_call`. A visitor's public report is at `/report/<report_id>`. If you set `OWNER_EMAIL`, call requests are also emailed to you as they arrive.

## Decisions (trade-offs and why)

1. **Savings are measured against the previous step, and a model change must be no dearer like-for-like.** This costs some opportunities (a model that is only cheaper after caching is skipped) but makes it provable that savings never exceed the bill and that nothing is double-counted.
2. **Unverified prices are left out, not guessed.** If a cache or batch rule could not be confirmed on an official page (for example Gemini batch prices, or Luna caching), the engine claims no saving from it. The recommendations are more modest, but every figure can be defended.
3. **Plain-English intake runs on Google's free Gemini tier.** I had no paid LLM credits. The trade-off is that free-tier limits are unpublished and prompts may be used by Google, so users are warned, the manual form always works, and the $5/day cap is enforced in code anyway (counted at paid prices).
4. **Rate limits and the spending cap live in Postgres counters, not Redis.** One atomic SQL statement each, and no extra service to set up in six days. It would move to Redis at higher traffic (see `ARCHITECTURE.md`).
5. **A plain HTML/CSS chart and plain Tailwind components instead of a chart library and shadcn/ui, and no React Hook Form.** Four bars and one form do not need them; less JavaScript helps the Lighthouse score and makes the code easier to explain.
6. **Next.js "Cache Components" turned off.** The starter enabled this very new mode by default. It forces every database or date read into special wrappers, so I used the classic model (static pages plus `force-dynamic` for report pages).
7. **Neon instead of Supabase.** Supabase's free projects pause after a period of inactivity, which would break the live link while reviewers check it.
8. **Report links are saved only after the visitor sees results and chooses to save,** and the lead is stored in a different table from the public report, so privacy is structural rather than a filter.

## Project map (what to read first)

| Path | What it is |
|---|---|
| `src/lib/engine/` | The cost engine: `cost.ts` (price one model) and `optimize.ts` (the lever order). Start here. |
| `src/lib/data/models.ts`, `tiers.ts` | The verified price catalogue and the quality tiers |
| `src/lib/intake/` | Plain-English intake: prompt, schemas, Gemini client, normaliser, service |
| `src/lib/server/` | Database, rate limits, spending cap, email, report saving |
| `src/app/` | Pages and the two API routes (`api/intake`, `api/reports`) |
| `src/components/` | Form, results and shared UI |
| `tests/` | Automated tests (listed in `TESTS.md`) |

## Known limitations and honest status

- **Not yet verified with real credentials:** the live Gemini call, the Neon database, and Resend email. In development these were exercised only against local stand-ins (an in-memory Postgres, and stubbed HTTP responses in tests).
- **Not measured:** Lighthouse scores. The targets are Performance 85+, Accessibility 90+, Best Practices 90+ on mobile; run Lighthouse on the deployed URL and record the real numbers. An automated accessibility scan (axe-core) of the rendered pages found no structural violations, but that is not a Lighthouse score.
- Some prices came from official provider pages seen as search excerpts and must be re-checked in a browser; quality tiers are estimates with some weak placements. See `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Form state is stored in `localStorage`: it is per browser and device and can be cleared by the user.
- The price-change list records interest only; automatic alerts are not built.
- Per-IP limits trust the client-IP headers that Vercel sets. On other hosts those headers can be forged, which would weaken the per-IP limits (the global daily AI spending cap still holds).
- A report link is emailed to a given address at most once every 24 hours, and email links only ever use the configured site address.
- `CUSTOMER_CONVERSATIONS.md` and `RETRO.md` are templates for you to complete with real experience.

## Documentation

`ARCHITECTURE.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `TESTS.md`, `BUILD_LOG.md`, `RETRO.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md`, `LANDING_COPY.md`, `METRICS.md`.
