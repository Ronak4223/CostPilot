import type { Metadata } from "next";
import { ResultsClient } from "@/components/results/results-client";

export const metadata: Metadata = {
  title: "Your estimated savings",
  robots: { index: false },
};

export default function ResultsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <ResultsClient />
    </div>
  );
}
