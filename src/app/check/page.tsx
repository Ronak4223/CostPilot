import type { Metadata } from "next";
import { CheckClient } from "@/components/check/check-client";

export const metadata: Metadata = {
  title: "Check your LLM costs",
  description: "Add your LLM workloads, or describe them in plain English, and get an estimated cost breakdown with realistic savings.",
};

export default function CheckPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-wide text-teal">Check my costs</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Tell us how you use LLM APIs</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">
        Add each workload, or describe them in your own words. It takes a couple of minutes, and no account is needed.
      </p>
      <CheckClient />
    </div>
  );
}
