import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsView } from "@/components/results/results-view";
import { ButtonLink } from "@/components/ui";
import { loadPublicReport } from "@/lib/server/loadReport";
import { formatMoneySmart } from "@/lib/util";

/** Reports are looked up in the database on demand. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { report } = await loadPublicReport(id);
  if (!report) return { title: "Report not found", robots: { index: false } };
  const t = report.result.totals;
  const title = report.result.band === "low" ? "An already-efficient LLM setup" : `Estimated ${formatMoneySmart(t.annualSavings)}/year in LLM savings`;
  const description = `A CostPilot report: estimated spend ${formatMoneySmart(t.currentMonthly)}/month today vs ${formatMoneySmart(t.optimizedMonthly)}/month optimised across ${report.result.lines.length} workload${report.result.lines.length === 1 ? "" : "s"}.`;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: { title, description, type: "article", url: `/report/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  const { report, configured } = await loadPublicReport(id);

  if (!configured) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Reports are unavailable on this server</h1>
        <p className="mt-2 text-ink-soft">The database behind shared reports is not configured here.</p>
      </div>
    );
  }
  if (!report) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] bg-surface p-4">
        <p className="text-sm text-ink-soft">
          <strong className="text-ink">Shared CostPilot report.</strong> Prices checked {report.asOf}. Workload names, email and company are never included in shared reports.
        </p>
        <ButtonLink href="/check" className="min-h-10 px-4">
          Check your own costs
        </ButtonLink>
      </div>
      <ResultsView result={report.result} workloads={report.inputs.workloads} mode="public" />
      <div className="mt-12 rounded-[var(--radius-card)] border border-line bg-white p-6 text-center shadow-card sm:p-8">
        <h2 className="text-2xl font-bold">How much could your team save?</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink-soft">Add your own workloads, or describe them in plain English. It&apos;s free, takes a couple of minutes and needs no account.</p>
        <ButtonLink href="/check" className="mt-5 min-h-12 px-7 text-base">
          Check my LLM costs
        </ButtonLink>
      </div>
    </div>
  );
}
