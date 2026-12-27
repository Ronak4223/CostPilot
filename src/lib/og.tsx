import { ImageResponse } from "next/og";
import type { PublicReport } from "@/lib/server/reports";
import { formatMoneySmart } from "@/lib/util";

export const OG_SIZE = { width: 1200, height: 630 };

/** The 1200x630 picture shown when a report link is pasted into Slack, X, WhatsApp and similar. */
export function renderReportImage(report: PublicReport | null): ImageResponse {
  const totals = report?.result.totals;
  const efficient = report ? report.result.band === "low" : false;
  const big = !report ? "Check your LLM costs" : efficient ? "Already efficient" : formatMoneySmart(totals!.annualSavings);
  const label = !report ? "Understand your AI spending. Discover where you can save." : efficient ? "Little to save at today's prices" : "estimated annual savings on LLM APIs";
  const detail = report && totals ? `${formatMoneySmart(totals.currentMonthly)}/mo now  →  ${formatMoneySmart(totals.optimizedMonthly)}/mo optimised · ${report.result.lines.length} workload${report.result.lines.length === 1 ? "" : "s"}` : "Free estimate in two minutes. No account needed.";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: 64, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 48, height: 48, borderRadius: 10, background: "#1D4ED8", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 28, fontWeight: 700 }}>C</div>
          <div style={{ marginLeft: 16, fontSize: 36, fontWeight: 700, color: "#0F1E33" }}>CostPilot</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: report && !efficient ? 150 : 96, fontWeight: 800, color: "#0F766E", lineHeight: 1.05 }}>{big}</div>
          <div style={{ marginTop: 12, fontSize: 38, color: "#0F1E33" }}>{label}</div>
          <div style={{ marginTop: 20, fontSize: 28, color: "#3D4D63" }}>{detail}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#566579", borderTop: "2px solid #DDE3EA", paddingTop: 20 }}>
          <span>Estimates from verified provider prices</span>
          <span>Check your own costs →</span>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
