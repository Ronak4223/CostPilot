"use client";

import { Badge, Card, Button, Field, SelectInput, TextInput } from "@/components/ui";
import { defaultModelFor, getModel, MODELS, modelsForProvider } from "@/lib/data/models";
import type { DraftWorkload, FieldErrors } from "@/lib/draft";
import { PROVIDER_LABELS, QUALITY_HELP, QUALITY_LABELS, TASK_HELP, TASK_LABELS } from "@/lib/labels";
import { PROVIDERS, QUALITY_LEVELS, TASK_TYPES, type ProviderId, type Quality, type TaskType } from "@/lib/types";
import { ProvenanceBadge } from "./provenance-badge";

const ROLE_LABEL = { flagship: "flagship", mid: "mid-tier", small: "smallest" } as const;

/** Plain-English note under the "already saving money" boxes, based on what the provider documents. */
function cachingHelp(modelId: string | null): string {
  const model = modelId ? getModel(modelId) : undefined;
  if (!model) return "Pick a model to see how its provider handles prompt caching.";
  if (!model.caching) return "We have no verified caching price for this model, so no caching saving is counted either way.";
  if (model.caching.automaticCaching === true) {
    return `${model.name} caches repeated prompt beginnings automatically (per the provider's docs), so this starts ticked. Untick it only if the shared text is not at the start of your prompts.`;
  }
  if (model.caching.automaticCaching === false) {
    return `${model.name} only caches when your code asks for it on each request, so this starts unticked. Tick it if you already do that.`;
  }
  return "We could not verify whether this provider caches automatically, so this starts unticked. Tick it if you already use its cache; leave it unticked to estimate an opt-in caching change.";
}

function numberValue(value: string): number | null {
  return value.trim() === "" ? null : Number(value);
}

export function WorkloadCard({
  draft,
  index,
  errors,
  canRemove,
  onChange,
  onRemove,
  onDuplicate,
}: {
  draft: DraftWorkload;
  index: number;
  errors: FieldErrors;
  canRemove: boolean;
  onChange: (patch: Partial<DraftWorkload>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}) {
  const id = (name: string) => `${draft.id}-${name}`;
  const p = draft.provenance;
  const models = draft.provider ? modelsForProvider(draft.provider) : MODELS;
  const describedBy = (name: string, hasHelp = true) => (errors[name] ? id(`${name}-error`) : hasHelp ? id(`${name}-help`) : undefined);

  return (
    <Card className="animate-rise p-5 sm:p-6" role="group" aria-labelledby={id("title")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={id("title")} className="text-lg font-bold">
          Workload {index + 1}
          {draft.label ? <span className="font-medium text-ink-soft"> · {draft.label}</span> : null}
        </h3>
        <div className="flex gap-2">
          <Button variant="ghost" className="min-h-10 px-3 text-sm" onClick={onDuplicate}>
            Duplicate
          </Button>
          <Button variant="danger" className="min-h-10 px-3 text-sm" onClick={onRemove} disabled={!canRemove} aria-label={`Remove workload ${index + 1}`}>
            Remove
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Field id={id("label")} label="Name (optional)" help="Only for you. It is never shown on shared reports." error={errors.label}>
          <TextInput id={id("label")} value={draft.label} maxLength={80} placeholder="e.g. Support bot" onChange={(e) => onChange({ label: e.target.value })} />
        </Field>
        <div className="hidden md:block" />

        <Field id={id("provider")} label="Current provider" badge={<ProvenanceBadge value={p.provider} />} error={errors.provider}>
          <SelectInput
            id={id("provider")}
            value={draft.provider ?? ""}
            aria-invalid={!!errors.provider}
            onChange={(e) => {
              const provider = e.target.value as ProviderId;
              onChange({ provider, modelId: defaultModelFor(provider).id });
            }}
          >
            {!draft.provider && <option value="">Choose a provider…</option>}
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field id={id("modelId")} label="Current model" badge={<ProvenanceBadge value={p.modelId} />} error={errors.modelId}>
          <SelectInput id={id("modelId")} value={draft.modelId ?? ""} aria-invalid={!!errors.modelId} onChange={(e) => onChange({ modelId: e.target.value })}>
            {!draft.modelId && <option value="">Choose a model…</option>}
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name} ({ROLE_LABEL[model.role]}){model.status === "preview" ? " · preview" : ""}{model.legacy ? " · older version" : ""}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field
          id={id("requestsPerMonth")}
          label="Requests per month"
          help="How many API calls you make in a typical month. A chat message and its reply is one request."
          badge={<ProvenanceBadge value={p.requestsPerMonth} />}
          error={errors.requestsPerMonth}
        >
          <TextInput
            id={id("requestsPerMonth")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={draft.requestsPerMonth ?? ""}
            aria-invalid={!!errors.requestsPerMonth}
            aria-describedby={describedBy("requestsPerMonth")}
            onChange={(e) => onChange({ requestsPerMonth: numberValue(e.target.value) })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field
            id={id("inputTokens")}
            label="Avg input tokens"
            help="What you send, per request."
            badge={<ProvenanceBadge value={p.inputTokens} />}
            error={errors.inputTokens}
          >
            <TextInput
              id={id("inputTokens")}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={draft.inputTokens ?? ""}
              aria-invalid={!!errors.inputTokens}
              aria-describedby={describedBy("inputTokens")}
              onChange={(e) => onChange({ inputTokens: numberValue(e.target.value) })}
            />
          </Field>
          <Field
            id={id("outputTokens")}
            label="Avg output tokens"
            help="What you get back, per request."
            badge={<ProvenanceBadge value={p.outputTokens} />}
            error={errors.outputTokens}
          >
            <TextInput
              id={id("outputTokens")}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={draft.outputTokens ?? ""}
              aria-invalid={!!errors.outputTokens}
              aria-describedby={describedBy("outputTokens")}
              onChange={(e) => onChange({ outputTokens: numberValue(e.target.value) })}
            />
          </Field>
        </div>
        <p className="-mt-2 text-sm text-muted md:col-span-2">
          A <strong className="font-semibold text-ink-soft">token</strong> is a chunk of text, roughly ¾ of an English word, so 1,000 tokens is about 750 words. Your provider&apos;s usage
          dashboard shows average tokens per request.
        </p>

        <Field
          id={id("taskType")}
          label="Task type"
          help={draft.taskType ? TASK_HELP[draft.taskType] : "What the model is mainly doing."}
          badge={<ProvenanceBadge value={p.taskType} />}
          error={errors.taskType}
        >
          <SelectInput
            id={id("taskType")}
            value={draft.taskType ?? ""}
            aria-invalid={!!errors.taskType}
            aria-describedby={describedBy("taskType")}
            onChange={(e) => onChange({ taskType: e.target.value as TaskType })}
          >
            {!draft.taskType && <option value="">Choose a task…</option>}
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_LABELS[task]}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field
          id={id("quality")}
          label="Quality requirement"
          help={draft.quality ? QUALITY_HELP[draft.quality] : "How good the answers must be."}
          badge={<ProvenanceBadge value={p.quality} />}
          error={errors.quality}
        >
          <SelectInput
            id={id("quality")}
            value={draft.quality ?? ""}
            aria-invalid={!!errors.quality}
            aria-describedby={describedBy("quality")}
            onChange={(e) => onChange({ quality: e.target.value as Quality })}
          >
            {!draft.quality && <option value="">Choose a requirement…</option>}
            {QUALITY_LEVELS.map((quality) => (
              <option key={quality} value={quality}>
                {QUALITY_LABELS[quality]}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field
          id={id("prefixPct")}
          label="Repeated prefix (% of input)"
          help="The part of every prompt that is identical, such as a system prompt or shared documents. This is what prompt caching can discount. 0 if unsure."
          badge={<ProvenanceBadge value={p.prefixPct} />}
          error={errors.prefixPct}
        >
          <TextInput
            id={id("prefixPct")}
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="any"
            value={draft.prefixPct ?? ""}
            aria-invalid={!!errors.prefixPct}
            aria-describedby={describedBy("prefixPct")}
            onChange={(e) => onChange({ prefixPct: numberValue(e.target.value) })}
          />
        </Field>

        <Field
          id={id("waitPct")}
          label="Requests that can wait up to 24 h (%)"
          help="Work nobody is waiting on, such as overnight jobs. Batch pricing needs this. 0 for user-facing traffic."
          badge={<ProvenanceBadge value={p.waitPct} />}
          error={errors.waitPct}
        >
          <TextInput
            id={id("waitPct")}
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="any"
            value={draft.waitPct ?? ""}
            aria-invalid={!!errors.waitPct}
            aria-describedby={describedBy("waitPct")}
            onChange={(e) => onChange({ waitPct: numberValue(e.target.value) })}
          />
        </Field>
      </div>

      <fieldset className="mt-5 rounded-[var(--radius-control)] bg-surface p-4">
        <legend className="px-1 text-sm font-semibold">Already saving money today? <Badge tone="neutral">Avoids inventing savings</Badge></legend>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:gap-8">
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" className="size-5 accent-brand" checked={draft.alreadyCaching} onChange={(e) => onChange({ alreadyCaching: e.target.checked })} />
            We already use prompt caching
            <ProvenanceBadge value={p.alreadyCaching} />
          </label>
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" className="size-5 accent-brand" checked={draft.alreadyBatching} onChange={(e) => onChange({ alreadyBatching: e.target.checked })} />
            We already use a batch API
            <ProvenanceBadge value={p.alreadyBatching} />
          </label>
        </div>
        <p className="mt-3 text-sm text-ink-soft">{cachingHelp(draft.modelId)}</p>
      </fieldset>
    </Card>
  );
}
