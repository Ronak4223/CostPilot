"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import { cachingDefaultFor } from "@/lib/data/models";
import { DRAFT_FIELDS, newDraft, newId, validateDrafts, type DraftWorkload, type FieldErrors } from "@/lib/draft";
import { PRESETS } from "@/lib/presets";
import { resetFormState, setFormState, useFormState, useHydrated } from "@/lib/store";
import { IntakePanel } from "./intake-panel";
import { WorkloadCard } from "./workload-card";

export function CheckClient() {
  const router = useRouter();
  const hydrated = useHydrated();
  const form = useFormState();
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [confirmed, setConfirmed] = useState(false);
  const formTop = useRef<HTMLHeadingElement>(null);

  function updateDraft(id: string, patch: Partial<DraftWorkload>) {
    setFormState((current) => ({
      ...current,
      workloads: current.workloads.map((w) => {
        if (w.id !== id) return w;
        // Editing a field means the user has now vouched for it, so its "AI guess" badge goes away.
        const provenance = { ...w.provenance };
        for (const key of Object.keys(patch)) if ((DRAFT_FIELDS as readonly string[]).includes(key)) provenance[key] = "user";
        const next = { ...w, ...patch, provenance };
        // Picking a different model resets "already using caching" to that provider's default (automatic
        // providers start ticked), unless the user has already set that box themselves.
        if ("modelId" in patch && !("alreadyCaching" in patch) && w.provenance.alreadyCaching !== "user") {
          next.alreadyCaching = patch.modelId ? cachingDefaultFor(patch.modelId) : false;
        }
        return next;
      }),
    }));
  }

  function addDraft(draft: DraftWorkload = newDraft()) {
    setFormState((current) => ({ ...current, workloads: [...current.workloads, draft].slice(0, 10) }));
  }

  function calculate() {
    const outcome = validateDrafts(form.workloads);
    setErrors(outcome.errors);
    if (!outcome.ok) {
      requestAnimationFrame(() => document.getElementById("form-errors")?.focus());
      return;
    }
    setFormState((current) => ({ ...current, reviewPending: false, intakeNotes: [], calculated: true }));
    router.push("/results");
  }

  if (!hydrated) {
    return <div className="mt-8 h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" aria-label="Loading your saved form" role="status" />;
  }

  const problemCount = Object.keys(errors).length;
  const blockedByReview = form.reviewPending && !confirmed;

  return (
    <div className="mt-8 flex flex-col gap-8">
      <IntakePanel
        onDone={() => {
          setErrors({});
          setConfirmed(false);
          requestAnimationFrame(() => formTop.current?.focus());
        }}
      />

      <section aria-labelledby="step2" className="flex flex-col gap-5">
        <div>
          <h2 id="step2" ref={formTop} tabIndex={-1} className="text-xl font-bold outline-none">
            Step 2 · Your workloads
          </h2>
          <p className="mt-1 text-ink-soft">
            One card per use of an LLM, such as a chatbot or a nightly job. The values below are <strong className="font-semibold">starting points: edit them</strong>. Your work is saved in
            this browser, so a refresh won&apos;t erase it.
          </p>
        </div>

        {form.reviewPending && (
          <div role="status" className="rounded-[var(--radius-card)] border border-amber/30 bg-amber-soft p-4 text-amber">
            <p className="font-semibold">Please review what the AI suggested before we calculate anything.</p>
            <p className="mt-1 text-sm">
              Values marked <strong>AI guess</strong> were inferred, not stated by you, and <strong>Missing</strong> values need filling in. Change anything that&apos;s off.
            </p>
            {form.intakeNotes.length > 0 && (
              <div className="mt-2 text-sm">
                <p className="font-semibold">Questions to check:</p>
                <ul className="mt-1 list-disc pl-5">
                  {form.intakeNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {problemCount > 0 && (
          <div id="form-errors" tabIndex={-1} role="alert" className="rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft p-4 text-danger outline-none">
            <p className="font-semibold">
              {problemCount === 1 ? "One workload needs attention" : `${problemCount} workloads need attention`}: see the messages in red below.
            </p>
          </div>
        )}

        {form.workloads.map((draft, index) => (
          <WorkloadCard
            key={draft.id}
            draft={draft}
            index={index}
            errors={errors[draft.id] ?? {}}
            canRemove={form.workloads.length > 1}
            onChange={(patch) => updateDraft(draft.id, patch)}
            onRemove={() => setFormState((c) => ({ ...c, workloads: c.workloads.filter((w) => w.id !== draft.id) }))}
            onDuplicate={() => addDraft({ ...draft, id: newId(), label: draft.label ? `${draft.label} (copy)` : "", provenance: { ...draft.provenance } })}
          />
        ))}

        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => addDraft()} disabled={form.workloads.length >= 10}>
              + Add another workload
            </Button>
            <span className="text-sm text-ink-soft">or start from an example:</span>
            {PRESETS.map((preset) => (
              <Button key={preset.key} variant="ghost" className="min-h-10 px-3 text-sm" onClick={() => addDraft(preset.build())} disabled={form.workloads.length >= 10} title={preset.summary}>
                {preset.title}
              </Button>
            ))}
          </div>
        </Card>
      </section>

      <section aria-labelledby="step3" className="flex flex-col gap-4 border-t border-line pt-8">
        <h2 id="step3" className="text-xl font-bold">
          Step 3 · See your estimate
        </h2>
        {form.reviewPending && (
          <label className="flex items-start gap-3 text-[15px]">
            <input type="checkbox" className="mt-0.5 size-5 accent-brand" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>I&apos;ve reviewed the AI-suggested values above and they look right.</span>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={calculate} disabled={blockedByReview} className="min-h-12 px-7 text-base">
            Calculate my savings
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              resetFormState();
              setErrors({});
              setConfirmed(false);
            }}
          >
            Clear the form
          </Button>
        </div>
        {blockedByReview && <p className="text-sm text-muted">Tick the box above to confirm you&apos;ve reviewed the AI&apos;s suggestions.</p>}
        <p className="text-sm text-muted">Nothing is sent to our servers when you calculate. The maths runs in your browser using the verified price list.</p>
      </section>
    </div>
  );
}
