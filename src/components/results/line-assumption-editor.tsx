"use client";

import { useState } from "react";
import { Badge, Field, TextInput } from "@/components/ui";
import { DEFAULT_ROUTING_SHARE_PCT } from "@/lib/engine/optimize";
import { setFormState } from "@/lib/store";
import type { Workload } from "@/lib/types";
import { OVERRIDE_LIMITS, type OverrideKey } from "@/lib/validation";

/**
 * Lets the user change the three per-workload assumptions and watch the numbers move. Blank = use the default.
 *
 * IMPORTANT: a value is only SAVED once it is a number inside its allowed range. While the user is mid-way
 * through typing (for example the "0" of "0.5") the text stays in the box with an inline message, but the
 * results page keeps using the last valid value. This is what stops a half-typed number from breaking the page.
 */
export function LineAssumptionEditor({ workload }: { workload: Workload }) {
  const [errors, setErrors] = useState<Partial<Record<OverrideKey, string>>>({});

  function commit(key: OverrideKey, raw: string) {
    const limits = OVERRIDE_LIMITS[key];
    let value: number | null = null;
    if (raw.trim() !== "") {
      value = Number(raw);
      if (!Number.isFinite(value) || value < limits.min || value > limits.max) {
        setErrors((current) => ({ ...current, [key]: `Not applied yet: use a number from ${limits.min} to ${limits.max}.` }));
        return;
      }
    }
    setErrors((current) => ({ ...current, [key]: undefined }));
    setFormState((current) => ({
      ...current,
      workloads: current.workloads.map((w) => (w.id === workload.id ? { ...w, overrides: { ...w.overrides, [key]: value } } : w)),
    }));
  }

  const o = workload.overrides ?? {};
  const base = `${workload.id}-assume`;
  return (
    <details className="no-print mt-4 rounded-[var(--radius-control)] border border-line p-4">
      <summary className="cursor-pointer text-[15px] font-semibold text-brand">
        Edit this workload&apos;s assumptions <Badge tone="amber">Estimates</Badge>
      </summary>
      <p className="mt-2 text-sm text-ink-soft">These are our default guesses. Change them if you know better; every figure on the page updates immediately. Leave a box empty to use the default.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Field
          id={`${base}-routing`}
          label="Easy requests sent to a small model (%)"
          help={`Default ${DEFAULT_ROUTING_SHARE_PCT[workload.taskType]}% for this task (our judgment, not measured data). Only used if routing beats switching.`}
          error={errors.routingSharePct}
        >
          <TextInput id={`${base}-routing`} type="number" min={0} max={100} step="any" defaultValue={o.routingSharePct ?? ""} placeholder="default" aria-invalid={!!errors.routingSharePct} onChange={(e) => commit("routingSharePct", e.target.value)} />
        </Field>
        <Field id={`${base}-hit`} label="Cache hit rate (%)" help="Share of the repeated prefix served from the cache. Default depends on how often requests arrive." error={errors.cacheHitRatePct}>
          <TextInput id={`${base}-hit`} type="number" min={0} max={100} step="any" defaultValue={o.cacheHitRatePct ?? ""} placeholder="automatic" aria-invalid={!!errors.cacheHitRatePct} onChange={(e) => commit("cacheHitRatePct", e.target.value)} />
        </Field>
        <Field id={`${base}-ratio`} label="Token count on a new model (×)" help="Models count tokens differently. 1 = same as yours; 1.3 = 30% more tokens." error={errors.tokenRatio}>
          <TextInput id={`${base}-ratio`} type="number" min={0.25} max={4} step="any" defaultValue={o.tokenRatio ?? ""} placeholder="1" aria-invalid={!!errors.tokenRatio} onChange={(e) => commit("tokenRatio", e.target.value)} />
        </Field>
      </div>
    </details>
  );
}
