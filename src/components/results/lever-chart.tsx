import { formatMoneySmart } from "@/lib/util";
import type { Totals } from "@/lib/engine/optimize";

const LEVERS: { key: keyof Totals["levers"]; label: string; help: string }[] = [
  { key: "downgrade", label: "Cheaper model", help: "Switching to a lower-priced model that meets your quality requirement" },
  { key: "routing", label: "Routing", help: "Sending easy requests to a small model (a share we assume)" },
  { key: "caching", label: "Prompt caching", help: "Paying less for the repeated part of your prompts" },
  { key: "batch", label: "Batch pricing", help: "Discounted processing for work that can wait up to 24 hours" },
];

/** A plain HTML/CSS bar chart: no chart library, so it is fast, accessible and easy to explain. */
export function LeverChart({ totals }: { totals: Totals }) {
  const max = Math.max(...LEVERS.map((l) => totals.levers[l.key]), 0.01);
  const sum = LEVERS.reduce((s, l) => s + totals.levers[l.key], 0);
  return (
    <div>
      <ul className="flex flex-col gap-4">
        {LEVERS.map((lever) => {
          const value = totals.levers[lever.key];
          const width = value > 0 ? Math.max(2, (value / max) * 100) : 0;
          return (
            <li key={lever.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{lever.label}</span>
                <span className="font-semibold tabular-nums">
                  {formatMoneySmart(value)}
                  <span className="font-normal text-muted"> /mo</span>
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-surface" aria-hidden="true">
                <div className="h-full rounded-full bg-teal transition-[width] duration-500 ease-out" style={{ width: `${width}%` }} />
              </div>
              <p className="mt-1 text-sm text-muted">{lever.help}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-soft">
        The four amounts add up to <strong className="text-ink">{formatMoneySmart(sum)}</strong> a month, your total estimated saving. Levers are applied in order (model first, then caching, then batch), so nothing is counted twice.
      </p>
    </div>
  );
}
