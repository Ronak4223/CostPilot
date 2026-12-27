import { Badge, Card } from "@/components/ui";
import type { CostResult } from "@/lib/engine/cost";
import type { LineResult } from "@/lib/engine/optimize";
import { PROVIDER_LABELS, QUALITY_LABELS, TASK_LABELS } from "@/lib/labels";
import type { Workload } from "@/lib/types";
import { formatMoneySmart, formatNumber } from "@/lib/util";

function planSummary(line: LineResult): string {
  const { plan } = line;
  const base =
    plan.kind === "switch"
      ? `Switch to ${plan.modelName}`
      : plan.kind === "route"
        ? `Route ${plan.routeSharePct}% of easy requests to ${plan.routeToModelName}, keep ${plan.modelName} for the rest`
        : `Stay on ${plan.modelName}`;
  const extras: string[] = [];
  if (line.levers.caching > 0) extras.push("add prompt caching");
  if (line.levers.batch > 0) extras.push(`batch ${plan.batchSharePct}% of requests`);
  return extras.length ? `${base}, and ${extras.join(" and ")}` : base;
}

function MathTable({ results }: { results: CostResult[] }) {
  return (
    <div className="flex flex-col gap-4">
      {results.map((result) => (
        <div key={result.modelId}>
          {result.segments.map((segment) => (
            <div key={segment.label} className="mb-3 overflow-x-auto">
              <p className="text-sm font-semibold">
                {result.modelId} · {segment.label} ({formatNumber(Math.round(segment.requests))} requests)
              </p>
              <table className="mt-1 w-full min-w-[420px] text-left text-sm">
                <thead className="text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Part</th>
                    <th className="py-1 pr-3 text-right font-medium">Tokens</th>
                    <th className="py-1 pr-3 text-right font-medium">$ per 1M</th>
                    <th className="py-1 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {segment.parts.map((part) => (
                    <tr key={part.label} className="border-t border-line">
                      <td className="py-1 pr-3">{part.label}</td>
                      <td className="py-1 pr-3 text-right">{formatNumber(Math.round(part.tokens))}</td>
                      <td className="py-1 pr-3 text-right">{part.perM.toLocaleString("en-US", { maximumFractionDigits: 4 })}</td>
                      <td className="py-1 text-right">{formatMoneySmart(part.cost)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-line font-semibold">
                    <td className="py-1" colSpan={3}>
                      Subtotal
                    </td>
                    <td className="py-1 text-right">{formatMoneySmart(segment.cost)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function LineCard({ line, workload, index, footer }: { line: LineResult; workload: Workload; index: number; footer?: React.ReactNode }) {
  const savingsPct = line.steps.c0 > 0 ? Math.round((line.savings / line.steps.c0) * 100) : 0;
  const s = line.steps;
  return (
    <Card className="animate-rise p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">
            {workload.label || `Workload ${index + 1}`}
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            {TASK_LABELS[workload.taskType]} · {formatNumber(workload.requestsPerMonth)} requests/mo · {formatNumber(workload.inputTokens)} in / {formatNumber(workload.outputTokens)} out tokens ·{" "}
            {QUALITY_LABELS[workload.quality]}
          </p>
        </div>
        <Badge tone={line.savings > 0 ? "teal" : "neutral"}>{line.savings > 0 ? `Saves ~${savingsPct}%` : "No change recommended"}</Badge>
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-4">
        <div>
          <dt className="text-sm text-muted">Current model</dt>
          <dd className="font-semibold">{line.currentModelName}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Current cost</dt>
          <dd className="text-xl font-bold">{formatMoneySmart(s.c0)}<span className="text-sm font-normal text-muted"> /mo</span></dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Optimised cost</dt>
          <dd className="text-xl font-bold text-teal">{formatMoneySmart(s.c3)}<span className="text-sm font-normal text-muted"> /mo</span></dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Estimated saving</dt>
          <dd className="text-xl font-bold text-teal">{formatMoneySmart(line.savings)}<span className="text-sm font-normal text-muted"> /mo</span></dd>
        </div>
      </dl>

      <div className="mt-4 rounded-[var(--radius-control)] bg-surface p-4">
        <p className="text-sm font-semibold text-ink-soft">Recommended</p>
        <p className="mt-0.5 font-semibold">{planSummary(line)}</p>
        <p className="mt-1.5 text-ink-soft">{line.reason}</p>
      </div>

      <details className="mt-4 group" open>
        <summary className="cursor-pointer rounded text-[15px] font-semibold text-brand">Top model options for this workload</summary>
        <ol className="mt-3 grid gap-3 md:grid-cols-3">
          {line.alternatives.map((alt, i) => (
            <li key={alt.modelId} className={`rounded-[var(--radius-control)] border p-3.5 ${alt.isRecommended ? "border-teal bg-teal-soft/40" : "border-line"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-muted">#{i + 1}</span>
                {alt.isRecommended && <Badge tone="teal">Recommended</Badge>}
                {alt.isCurrent && <Badge>Current model</Badge>}
              </div>
              <p className="mt-1 font-semibold">{alt.name}</p>
              <p className="text-sm text-muted">{PROVIDER_LABELS[alt.provider]}</p>
              <p className="mt-2 text-lg font-bold">{formatMoneySmart(alt.monthlyCost)}<span className="text-sm font-normal text-muted"> /mo est.</span></p>
              <p className="text-sm text-ink-soft">
                Quality tier {alt.tier} of 3 ({alt.tierName}) · evidence: {alt.evidence.replace("-", " ")}
              </p>
              <p className="mt-2 text-sm leading-snug text-ink-soft">{alt.tradeOff}</p>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted">
          Quality tiers are estimates from public benchmarks and provider documentation. They are not a guarantee that a cheaper model will give equivalent answers on your prompts, so test before switching.
        </p>
      </details>

      <details className="mt-3">
        <summary className="cursor-pointer rounded text-[15px] font-semibold text-brand">Show the math</summary>
        <div className="mt-3 flex flex-col gap-4 text-sm">
          <div>
            <p className="font-semibold">Order of steps (each saving is measured against the step before, so nothing is counted twice)</p>
            <ol className="mt-1.5 list-decimal pl-5 text-ink-soft">
              <li>Today: {formatMoneySmart(s.c0)}</li>
              <li>
                After {line.plan.kind === "route" ? "routing" : line.plan.kind === "switch" ? "changing model" : "keeping the model"}: {formatMoneySmart(s.c1)} (saves {formatMoneySmart(line.levers.downgrade + line.levers.routing)})
              </li>
              <li>After prompt caching: {formatMoneySmart(s.c2)} (saves {formatMoneySmart(line.levers.caching)})</li>
              <li>After batch pricing: {formatMoneySmart(s.c3)} (saves {formatMoneySmart(line.levers.batch)})</li>
              <li>With Meterline&apos;s assumed committed-capacity discount: {formatMoneySmart(s.c4)} (shown separately, not in the totals above)</li>
            </ol>
          </div>
          <div>
            <p className="mb-2 font-semibold">Today&apos;s bill</p>
            <MathTable results={line.math.current} />
          </div>
          <div>
            <p className="mb-2 font-semibold">Recommended setup</p>
            <MathTable results={line.math.recommended} />
          </div>
        </div>
      </details>

      {(line.assumptions.length > 0 || line.notes.length > 0) && (
        <div className="mt-4 text-sm">
          {line.assumptions.length > 0 && (
            <>
              <p className="flex items-center gap-2 font-semibold">
                <Badge tone="amber">Estimate</Badge> Assumptions behind this line
              </p>
              <ul className="mt-1.5 list-disc pl-5 text-ink-soft">
                {line.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
          {line.notes.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-ink-soft">
              {line.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {footer}
    </Card>
  );
}
