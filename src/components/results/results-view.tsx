import type { ReactNode } from "react";
import { Badge, Button, ButtonLink, Card } from "@/components/ui";
import type { EngineResult, LineResult } from "@/lib/engine/optimize";
import type { Workload } from "@/lib/types";
import type { Intent } from "@/lib/validation";
import { formatMoneySmart } from "@/lib/util";
import { AnimatedMoney } from "./animated-money";
import { LeverChart } from "./lever-chart";
import { LineCard } from "./line-card";

interface Props {
  result: EngineResult;
  workloads: Workload[];
  mode: "live" | "public";
  /** Live mode only: called when the user clicks the Meterline call or price-drop buttons. */
  onChooseIntent?: (intent: Intent) => void;
  /** Live mode only: extra content under each workload (the assumption editor). */
  lineFooter?: (line: LineResult, workload: Workload) => ReactNode;
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "teal" }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-card">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className={`mt-1 text-2xl font-bold sm:text-3xl ${tone === "teal" ? "text-teal" : "text-ink"}`}>
        <AnimatedMoney value={value} />
      </dd>
    </div>
  );
}

export function ResultsView({ result, workloads, mode, onChooseIntent, lineFooter }: Props) {
  const t = result.totals;
  const efficient = result.band === "low";

  return (
    <div className="flex flex-col gap-10">
      {/* 1. Headline numbers */}
      <section aria-labelledby="headline" className="animate-rise">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal">Estimated savings</p>
        <h1 id="headline" className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
          {efficient ? (
            <>Your setup looks efficient</>
          ) : (
            <>
              You could save about <AnimatedMoney value={t.annualSavings} className="text-teal" /> a year
            </>
          )}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-soft">
          {efficient
            ? `At today's prices we found only about ${formatMoneySmart(t.monthlySavings)} a month to save across ${workloads.length} workload${workloads.length === 1 ? "" : "s"}. We'd rather say so than invent a number.`
            : `Across ${workloads.length} workload${workloads.length === 1 ? "" : "s"}, using verified provider prices checked ${new Date(result.asOf + "T00:00:00Z").toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}. All savings are estimates.`}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Current monthly spend" value={t.currentMonthly} />
          <Stat label="Optimised monthly spend" value={t.optimizedMonthly} />
          <Stat label="Potential monthly savings" value={t.monthlySavings} tone="teal" />
          <Stat label="Potential annual savings" value={t.annualSavings} tone="teal" />
        </dl>
        {t.meterlineExtraMonthly > 0 && (
          <p className="mt-4 text-[15px] text-ink-soft">
            <Badge tone="amber">Assumption</Badge>{" "}
            If Meterline&apos;s committed capacity gave an assumed {t.meterlineDiscountPct}% discount on your optimised spend (an assumption for this tool, not a quote, and assuming it can be combined with caching and batch pricing), you could save a further{" "}
            <strong className="text-ink">{formatMoneySmart(t.meterlineExtraMonthly)}/month</strong>, bringing optimised spend to {formatMoneySmart(t.optimizedWithMeterlineMonthly)}/month.
          </p>
        )}
      </section>

      {/* 2. Savings-based message */}
      {result.band === "high" && (
        <section aria-labelledby="meterline" className="rounded-[var(--radius-card)] border border-brand/25 bg-brand-soft p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-dark">Meterline</p>
          <h2 id="meterline" className="mt-1 text-2xl font-bold">
            Savings this size are exactly what Meterline is built for
          </h2>
          <p className="mt-2 max-w-3xl text-ink-soft">
            Meterline sells committed-use API capacity at a discount and runs a routing gateway that sends each request to the cheapest model that can handle it. On top of the {formatMoneySmart(t.monthlySavings)}/month above,
            committed capacity (an assumed {t.meterlineDiscountPct}% discount on optimised spend) could add about {formatMoneySmart(t.meterlineExtraMonthly)}/month, and always-on routing could capture more of the easy traffic than a one-off model switch.
          </p>
          <div className="mt-4">
            {mode === "live" ? (
              <Button onClick={() => onChooseIntent?.("call")}>Talk to Meterline about this</Button>
            ) : (
              <ButtonLink href="/check">Check your own costs</ButtonLink>
            )}
          </div>
        </section>
      )}
      {efficient && (
        <section aria-labelledby="efficient" className="rounded-[var(--radius-card)] border border-line bg-surface p-6 sm:p-8">
          <h2 id="efficient" className="text-xl font-bold">
            Honest result: not much to save right now
          </h2>
          <p className="mt-2 max-w-3xl text-ink-soft">
            Your current models are already close to the cheapest verified options that meet your quality requirement, or your volume is small. Prices change often, so you can ask to be added to the price-change list for your model stack.
            (Automatic alerts are a planned feature; for now this records your interest.)
          </p>
          <div className="mt-4">
            {mode === "live" ? (
              <Button variant="secondary" onClick={() => onChooseIntent?.("price_alerts")}>
                Tell me when prices drop for my stack
              </Button>
            ) : (
              <ButtonLink href="/check" variant="secondary">
                Check your own costs
              </ButtonLink>
            )}
          </div>
        </section>
      )}

      {/* 3. Lever chart */}
      <section aria-labelledby="levers">
        <h2 id="levers" className="text-2xl font-bold">
          Where the savings come from
        </h2>
        <Card className="mt-4 p-5 sm:p-6">
          <LeverChart totals={t} />
        </Card>
      </section>

      {/* 4. Per-workload breakdown */}
      <section aria-labelledby="lines" className="flex flex-col gap-5">
        <h2 id="lines" className="text-2xl font-bold">
          Workload by workload
        </h2>
        {result.lines.map((line, index) => (
          <LineCard
            key={line.workloadId}
            line={line}
            workload={workloads.find((w) => w.id === line.workloadId) ?? workloads[index]}
            index={index}
            footer={lineFooter?.(line, workloads.find((w) => w.id === line.workloadId) ?? workloads[index])}
          />
        ))}
      </section>

      {/* 5. How to read this page */}
      <section aria-labelledby="legend" className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6">
        <h2 id="legend" className="text-lg font-bold">
          How to read these numbers
        </h2>
        <ul className="mt-3 grid gap-3 text-sm text-ink-soft sm:grid-cols-2">
          <li>
            <Badge tone="teal">Source</Badge> <strong className="text-ink">Verified provider facts</strong>: per-token prices, cache and batch rules, from each provider&apos;s own pages.
          </li>
          <li>
            <Badge tone="brand">Your input</Badge> <strong className="text-ink">Your numbers</strong>: volumes, token counts and shares you entered or confirmed.
          </li>
          <li>
            <Badge tone="amber">Estimate</Badge> <strong className="text-ink">Product assumptions</strong>: cache hit rate, routing share, quality tiers. Defaults you can change.
          </li>
          <li>
            <Badge>Calculated</Badge> <strong className="text-ink">Calculated estimates</strong>: the totals above, worked out by fixed formulas, never by AI.
          </li>
        </ul>
      </section>
    </div>
  );
}
