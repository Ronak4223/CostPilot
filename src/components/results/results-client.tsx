"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ButtonLink, Card, Field, TextInput } from "@/components/ui";
import { validateDrafts } from "@/lib/draft";
import { optimizeAll } from "@/lib/engine/optimize";
import { setFormState, useFormState, useHydrated } from "@/lib/store";
import { todayUtc } from "@/lib/util";
import type { Intent } from "@/lib/validation";
import { LineAssumptionEditor } from "./line-assumption-editor";
import { ResultsView } from "./results-view";
import { SavePanel } from "./save-panel";

export function ResultsClient() {
  const hydrated = useHydrated();
  const form = useFormState();
  const [intent, setIntent] = useState<Intent>("save");

  const outcome = useMemo(() => validateDrafts(form.workloads), [form.workloads]);
  const result = useMemo(
    () => (outcome.ok && !form.reviewPending && form.calculated ? optimizeAll(outcome.workloads, form.assumptions, todayUtc()) : null),
    [outcome, form.assumptions, form.reviewPending, form.calculated],
  );

  if (!hydrated) return <div role="status" aria-label="Loading your results" className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" />;

  if (!result) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-2xl font-bold">{form.calculated || form.reviewPending ? "We need a little more information first" : "No estimate yet"}</h1>
        <p className="mx-auto mt-2 max-w-xl text-ink-soft">
          {form.reviewPending
            ? "Please review the values the AI suggested and confirm them before we calculate anything."
            : !form.calculated
              ? "Add your workloads (or describe them in plain English) and press Calculate. We only show an estimate for numbers you have entered or confirmed, never for the starting values."
              : "Some workload details are missing or invalid, so we can't calculate yet."}
        </p>
        <ButtonLink href="/check" className="mt-5">
          {form.calculated || form.reviewPending ? "Go back to the form" : "Start with your workloads"}
        </ButtonLink>
      </Card>
    );
  }

  /** Saves a global assumption only once the typed text is a number in range, so clearing the box never snaps it to 0. */
  function commitAssumption(key: "meterlineDiscountPct" | "deepseekPeakSharePct", raw: string, max: number) {
    const value = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(value) || value < 0 || value > max) return;
    setFormState((c) => ({ ...c, assumptions: { ...c.assumptions, [key]: value } }));
  }

  function chooseIntent(next: Intent) {
    setIntent(next);
    requestAnimationFrame(() => {
      document.getElementById("save")?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("save-email")?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/check" className="rounded font-semibold text-brand hover:underline">
          ← Edit my workloads
        </Link>
        <p className="text-sm text-muted">Your numbers are calculated in your browser and saved only on this device until you save a report.</p>
      </div>

      <ResultsView
        result={result}
        workloads={outcome.workloads}
        mode="live"
        onChooseIntent={chooseIntent}
        lineFooter={(_line, workload) => <LineAssumptionEditor workload={workload} />}
      />

      <Card className="no-print p-5 sm:p-6">
        <h2 className="text-lg font-bold">
          Assumptions that apply to everything <span className="ml-1 rounded-full border border-amber/20 bg-amber-soft px-2.5 py-0.5 align-middle text-xs font-semibold text-amber">Estimates</span>
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            id="assume-meterline"
            label="Meterline committed-capacity discount (%)"
            help="The assignment assumes a flat 20% off list price. We apply it to your optimised spend and assume it can be combined with caching and batch pricing. It is an assumption for illustration, not a published Meterline price."
          >
            <TextInput
              id="assume-meterline"
              type="number"
              min={0}
              max={50}
              step="any"
              defaultValue={form.assumptions.meterlineDiscountPct}
              onChange={(e) => commitAssumption("meterlineDiscountPct", e.target.value, 50)}
            />
          </Field>
          <Field id="assume-peak" label="DeepSeek: share of traffic in peak-price hours (%)" help="DeepSeek charges double on weekday peak hours. Only matters if DeepSeek appears above.">
            <TextInput
              id="assume-peak"
              type="number"
              min={0}
              max={100}
              step="any"
              defaultValue={form.assumptions.deepseekPeakSharePct}
              onChange={(e) => commitAssumption("deepseekPeakSharePct", e.target.value, 100)}
            />
          </Field>
        </div>
      </Card>

      <div className="no-print">
        <SavePanel workloads={outcome.workloads} assumptions={form.assumptions} asOf={result.asOf} intent={intent} onIntentChange={setIntent} />
      </div>
    </div>
  );
}
