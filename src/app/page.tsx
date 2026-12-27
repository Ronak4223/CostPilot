import { ButtonLink, Card, SectionHeading } from "@/components/ui";
import { FAQ } from "@/content/faq";
import { validateDrafts } from "@/lib/draft";
import { optimizeAll } from "@/lib/engine/optimize";
import { PRESETS } from "@/lib/presets";
import { DEFAULT_ASSUMPTIONS } from "@/lib/types";
import { formatMoneySmart, todayUtc } from "@/lib/util";

/** The landing page is rebuilt at most once a day, so the example always uses current prices. */
export const revalidate = 86_400;

const STEPS = [
  { n: "1", title: "Describe your usage", body: "Add each workload, or just tell us in plain English. We turn your words into editable fields and you check them." },
  { n: "2", title: "See your estimate", body: "A fixed, tested calculator prices your bill and tests four savings levers: cheaper models, prompt caching, batch pricing and routing." },
  { n: "3", title: "Save and share", body: "Keep a private-by-default link to your report, or share a public one that never shows your email or company." },
];

const TRUST = [
  { title: "Prices from official pages", body: "Every per-token price is traced to a provider page with the date we checked it. Anything we can't verify is left out." },
  { title: "Arithmetic, not AI", body: "AI only helps you fill in the form. The numbers come from deterministic code with automated tests, including a check that savings never exceed your bill." },
  { title: "Assumptions you can change", body: "Cache hit rate, routing share and similar guesses are labelled as estimates, with sensible defaults you can edit." },
  { title: "Honest about small wins", body: "If your setup is already efficient, we say so instead of manufacturing savings." },
];

export default function Home() {
  // The example report is calculated by the real engine from the built-in example workloads: nothing is made up.
  const drafts = [PRESETS[0].build(), PRESETS[1].build()];
  const outcome = validateDrafts(drafts);
  const sample = optimizeAll(outcome.workloads, DEFAULT_ASSUMPTIONS, todayUtc());

  return (
    <>
      <section className="border-b border-line bg-gradient-to-b from-white to-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
          <div className="animate-rise">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal">Free LLM cost check</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">See what your LLM bill should be.</h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              Describe your workloads and get an estimated cost breakdown and realistic savings, with every price traced to an official provider page.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/check" className="min-h-12 px-7 text-base">
                Check my LLM costs
              </ButtonLink>
              <ButtonLink href="#how-it-works" variant="secondary" className="min-h-12 px-6 text-base">
                How it works
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-muted">Free · No account · Email only if you want to save your report</p>
          </div>

          <Card className="animate-rise p-5 sm:p-6" aria-labelledby="example-title">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Example report · sample workloads, not real data</p>
            <h2 id="example-title" className="mt-1 text-lg font-bold">
              A support bot and a nightly tagging job
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-[var(--radius-control)] bg-surface p-3">
                <dt className="text-xs text-muted">Current spend</dt>
                <dd className="text-xl font-bold">{formatMoneySmart(sample.totals.currentMonthly)}<span className="text-sm font-normal text-muted">/mo</span></dd>
              </div>
              <div className="rounded-[var(--radius-control)] bg-surface p-3">
                <dt className="text-xs text-muted">Optimised</dt>
                <dd className="text-xl font-bold">{formatMoneySmart(sample.totals.optimizedMonthly)}<span className="text-sm font-normal text-muted">/mo</span></dd>
              </div>
              <div className="col-span-2 rounded-[var(--radius-control)] bg-teal-soft p-3">
                <dt className="text-xs font-medium text-teal">Estimated annual savings</dt>
                <dd className="text-3xl font-bold text-teal">{formatMoneySmart(sample.totals.annualSavings)}</dd>
              </div>
            </dl>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-ink-soft">
              {sample.lines.map((line, i) => (
                <li key={line.workloadId} className="flex justify-between gap-3 border-t border-line pt-2">
                  <span>
                    {drafts[i].label}: {line.currentModelName} → {line.plan.kind === "route" ? `${line.plan.modelName} + routing` : line.plan.modelName}
                  </span>
                  <span className="whitespace-nowrap font-semibold text-teal">{formatMoneySmart(line.savings)}/mo</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Calculated live by the same engine you&apos;ll use, with prices checked {sample.asOf}.</p>
          </Card>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="How it works" title="From a rough description to a clear estimate in minutes" />
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.n} className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-white" aria-hidden="true">
                {step.n}
              </span>
              <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <SectionHeading eyebrow="Why trust the estimate" title="Built for engineers who read the footnotes" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {TRUST.map((item) => (
              <div key={item.title} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
                <h3 className="text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="FAQ" title="Questions people ask" />
        <div className="mt-6 divide-y divide-line rounded-[var(--radius-card)] border border-line">
          {FAQ.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="cursor-pointer text-[17px] font-semibold">{item.q}</summary>
              <p className="mt-2 text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-14 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Understand your AI spending. Discover where you can save.</h2>
            <p className="mt-2 text-white/80">It takes about two minutes, and you only share your email if you choose to save a report.</p>
          </div>
          <ButtonLink href="/check" className="min-h-12 shrink-0 bg-white px-7 text-base text-ink! hover:bg-surface">
            Check my LLM costs
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
