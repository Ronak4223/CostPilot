"use client";

import { useState } from "react";
import { Button, Card, TextArea } from "@/components/ui";
import { draftSchema, type DraftWorkload } from "@/lib/draft";
import { getFormState, setFormState } from "@/lib/store";
import { z } from "zod";

const MAX_CHARS = 2000;
const EXAMPLE =
  "We run a customer support bot on a powerful GPT model, around 40,000 chats a month with a long shared system prompt. We also run a nightly job that classifies 200,000 support tickets.";

type Status = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string };

/** Has the visitor typed or edited anything already (so replacing their form would lose work)? */
function hasUserData(workloads: DraftWorkload[]): boolean {
  return workloads.some((w) => w.label.trim() !== "" || Object.keys(w.provenance).length > 0) || workloads.length > 1;
}

const responseSchema = z.object({
  ok: z.literal(true),
  workloads: z.array(draftSchema).min(1),
  notes: z.array(z.string()),
});

export function IntakePanel({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, setPending] = useState<{ workloads: DraftWorkload[]; notes: string[] } | null>(null);

  function apply(workloads: DraftWorkload[], notes: string[]) {
    setFormState((current) => ({ ...current, workloads, reviewPending: true, intakeNotes: notes, calculated: false }));
    setPending(null);
    onDone();
  }

  async function extract() {
    setStatus({ kind: "loading" });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
        signal: controller.signal,
      });
      const data: unknown = await response.json();
      const parsed = responseSchema.safeParse(data);
      if (!response.ok || !parsed.success) {
        const message = (data as { message?: string } | null)?.message;
        setStatus({ kind: "error", message: message ?? "AI intake is unavailable right now. You can continue by filling in the form manually." });
        return;
      }
      setStatus({ kind: "idle" });
      if (hasUserData(getFormState().workloads)) setPending({ workloads: parsed.data.workloads, notes: parsed.data.notes });
      else apply(parsed.data.workloads, parsed.data.notes);
    } catch {
      setStatus({ kind: "error", message: "AI intake did not respond in time. You can continue by filling in the form manually." });
    } finally {
      clearTimeout(timer);
    }
  }

  const tooLong = text.length > MAX_CHARS;
  const loading = status.kind === "loading";

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold">Step 1 · Describe it in plain English</h2>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink-soft">Optional</span>
      </div>
      <p className="mt-2 text-ink-soft">
        Not sure about token counts? Tell us what you run. An AI turns your words into editable suggestions, and you review them before anything is calculated. The AI never
        calculates costs.
      </p>
      <label htmlFor="intake-text" className="mt-4 block text-sm font-semibold">
        Your workloads
      </label>
      <TextArea
        id="intake-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={EXAMPLE}
        aria-describedby="intake-help"
        className="mt-1.5"
        maxLength={MAX_CHARS + 200}
      />
      <div id="intake-help" className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>Your text is sent to Google&apos;s Gemini API to extract fields and is not stored by CostPilot. Please don&apos;t paste secrets or customer data.</span>
        <span className={tooLong ? "font-semibold text-danger" : ""}>
          {text.length.toLocaleString("en-US")} / {MAX_CHARS.toLocaleString("en-US")}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button onClick={extract} disabled={loading || tooLong || text.trim().length < 10}>
          {loading ? "Reading your description…" : "Fill in the form for me"}
        </Button>
        <Button variant="ghost" onClick={() => setText(EXAMPLE)} disabled={loading}>
          Use an example
        </Button>
      </div>
      {pending && (
        <div role="alert" className="mt-4 rounded-[var(--radius-control)] border border-amber/30 bg-amber-soft p-4 text-amber">
          <p className="font-semibold">You already have workloads in the form.</p>
          <p className="mt-1 text-sm">Replace them with the AI&apos;s suggestions, or keep what you have?</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={() => apply(pending.workloads, pending.notes)}>Replace my workloads</Button>
            <Button variant="secondary" onClick={() => setPending(null)}>Keep my workloads</Button>
          </div>
        </div>
      )}
      <div aria-live="polite" className="mt-3">
        {loading && <p className="text-sm text-ink-soft">This usually takes a few seconds. You can also skip ahead and fill in the form below.</p>}
        {status.kind === "error" && (
          <p role="alert" className="rounded-[var(--radius-control)] border border-amber/30 bg-amber-soft p-3 text-sm text-amber">
            {status.message}
          </p>
        )}
      </div>
    </Card>
  );
}
