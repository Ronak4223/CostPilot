import { handleIntake } from "@/lib/intake/service";
import { getDb } from "@/lib/server/db";

export const maxDuration = 30;

export async function POST(request: Request) {
  return handleIntake(request, {
    db: getDb(),
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || undefined,
  });
}
