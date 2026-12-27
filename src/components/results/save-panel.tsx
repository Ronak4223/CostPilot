"use client";

import { useState } from "react";
import { Button, Card, Field, SelectInput, TextInput } from "@/components/ui";
import type { Assumptions, Workload } from "@/lib/types";
import { SPEND_BANDS } from "@/lib/types";
import { contactSchema, type Intent } from "@/lib/validation";

interface Saved {
  reportUrl: string;
  reportPath: string;
  email: { status: "sent" | "not_configured" | "failed" | "skipped"; message: string };
}

const INTENT_LABELS: Record<Intent, { title: string; help: string }> = {
  save: { title: "Save my report", help: "Get a link to this report that you can bookmark or share." },
  call: { title: "Save it and request a call with Meterline", help: "A short call about committed capacity and routing for your volumes." },
  price_alerts: { title: "Save it and add me to the price-change list", help: "Automatic alerts are planned; for now this records your interest." },
};

export function SavePanel({ workloads, assumptions, asOf, intent, onIntentChange }: { workloads: Workload[]; assumptions: Assumptions; /** The price date the visitor's estimate used, so the saved report matches what they saw. */ asOf: string; intent: Intent; onIntentChange: (i: Intent) => void }) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [trap, setTrap] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit() {
    setFailure(null);
    const contact = contactSchema.safeParse({
      email,
      company: company || undefined,
      role: role || undefined,
      spendBand: spendBand || undefined,
      intent,
    });
    if (!contact.success) {
      const next: Record<string, string> = {};
      for (const issue of contact.error.issues) next[String(issue.path[0])] ||= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads, assumptions, asOf, contact: contact.data, website: trap }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setFailure(data?.message ?? "We couldn't save your report. Your results above are unaffected, so please try again in a moment.");
        return;
      }
      setSaved(data as Saved);
    } catch {
      setFailure("We couldn't reach the server. Your results above are unaffected, so please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailure("Copying isn't available in this browser. Select the link and copy it by hand.");
    }
  }

  if (saved) {
    return (
      <Card id="save" className="p-6 sm:p-8" role="status">
        <h2 className="text-2xl font-bold">Your report is saved</h2>
        <p
          className={`mt-3 rounded-[var(--radius-control)] p-3 text-[15px] ${saved.email.status === "sent" ? "bg-teal-soft text-teal" : "border border-amber/30 bg-amber-soft text-amber"}`}
        >
          {saved.email.status === "sent" ? saved.email.message : `${saved.email.message} Please keep the link below instead.`}
        </p>
        <p className="mt-4 text-sm font-semibold">Public link (anyone with it can view this report; your email and company are never shown)</p>
        <input readOnly aria-label="Public report link" value={saved.reportUrl} onFocus={(e) => e.currentTarget.select()} className="mt-1.5 w-full rounded-[var(--radius-control)] border border-field bg-surface px-3 py-2.5 text-[15px]" />
        <div className="mt-3 flex flex-wrap gap-3">
          <Button onClick={() => copy(saved.reportUrl)}>{copied ? "Copied!" : "Copy link"}</Button>
          <a className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-field px-5 text-[15px] font-semibold hover:bg-surface" href={saved.reportPath}>
            Open the shared report
          </a>
        </div>
        {failure && <p role="alert" className="mt-3 text-sm text-danger">{failure}</p>}
      </Card>
    );
  }

  return (
    <Card id="save" className="p-6 sm:p-8">
      <h2 className="text-2xl font-bold">Save this report</h2>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Get a link you can bookmark or share. We ask for your email only now that you&apos;ve seen your results. Your email and company stay private: the shared report shows only models, volumes and savings.
      </p>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">What would you like?</legend>
        <div className="mt-2 flex flex-col gap-2">
          {(Object.keys(INTENT_LABELS) as Intent[]).map((key) => (
            <label key={key} className="flex items-start gap-3 rounded-[var(--radius-control)] border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="intent" className="mt-1 size-4 accent-brand" checked={intent === key} onChange={() => onIntentChange(key)} />
              <span>
                <span className="block font-semibold">{INTENT_LABELS[key].title}</span>
                <span className="block text-sm text-ink-soft">{INTENT_LABELS[key].help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Field id="save-email" label="Email address (required)" error={errors.email}>
          <TextInput id="save-email" type="email" autoComplete="email" value={email} aria-invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field id="save-company" label="Company (optional)" error={errors.company}>
          <TextInput id="save-company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} />
        </Field>
        <Field id="save-role" label="Your role (optional)" error={errors.role}>
          <TextInput id="save-role" autoComplete="organization-title" value={role} onChange={(e) => setRole(e.target.value)} />
        </Field>
        <Field id="save-band" label="Monthly LLM spend (optional)">
          <SelectInput id="save-band" value={spendBand} onChange={(e) => setSpendBand(e.target.value)}>
            <option value="">Prefer not to say</option>
            {SPEND_BANDS.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </SelectInput>
        </Field>
      </div>

      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="save-website">Website</label>
        <input id="save-website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
      </div>

      {failure && (
        <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
          {failure}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button onClick={submit} disabled={busy} className="min-h-12 px-7">
          {busy ? "Saving…" : INTENT_LABELS[intent].title}
        </Button>
        <p className="text-sm text-muted">See how we handle your data in the privacy notice.</p>
      </div>
    </Card>
  );
}
