import { getDb } from "@/lib/server/db";
import { handleCreateReport } from "@/lib/server/reportService";

export const maxDuration = 30;

export async function POST(request: Request) {
  return handleCreateReport(request, {
    db: getDb(),
    ownerEmail: process.env.OWNER_EMAIL || undefined,
    email: { apiKey: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM || undefined },
  });
}
