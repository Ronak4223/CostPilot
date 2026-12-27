import { OG_SIZE, renderReportImage } from "@/lib/og";
import { loadPublicReport } from "@/lib/server/loadReport";

export const alt = "Estimated LLM savings from a CostPilot report";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { report } = await loadPublicReport(id);
  return renderReportImage(report);
}
