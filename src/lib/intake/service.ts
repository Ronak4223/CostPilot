/**
 * POST /api/intake: plain-English description in, structured SUGGESTIONS out.
 *
 * Order of defences (cheapest first):
 *   1. size and shape of the request   2. is AI configured?   3. per-IP rate limits
 *   4. the hard daily spending cap     5. short timeout       6. strict schema validation of the reply
 * Any failure returns a clear message; the browser then shows the manual form. The model never sees prices
 * and never produces a cost: it only extracts fields.
 */
import { optionalString } from "@/lib/util";
import { intakeRequestSchema } from "@/lib/validation";
import type { Db } from "@/lib/server/db";
import { ensureSchema } from "@/lib/server/db";
import { dailyCapUsd, reserveBudget, settleBudget } from "@/lib/server/budget";
import { readJsonBody } from "@/lib/server/requestGuard";
import { getClientIp, hashIp, ipHashingReady, MISSING_SALT_MESSAGE } from "@/lib/server/ip";
import { INTAKE_LIMITS, withinAllLimits } from "@/lib/server/rateLimit";
import { actualCostUsd, callGemini, countGeminiInputTokens, DEFAULT_GEMINI_MODEL, GeminiError, stripCodeFence, worstCaseCostUsd } from "./gemini";
import { normalizeExtraction } from "./normalize";
import { buildSystemPrompt, buildUserMessage } from "./prompt";
import { extractionSchema } from "./schema";

export interface IntakeDeps {
  db: Db | null;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const MANUAL = " You can continue by filling in the form manually.";

function fail(status: number, reason: string, message: string): Response {
  const sentence = message.trim().replace(/[.!?]*$/, ".");
  return Response.json({ ok: false, reason, message: sentence + MANUAL }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function handleIntake(request: Request, deps: IntakeDeps): Promise<Response> {
  const guard = await readJsonBody(request, 20_000);
  if (!guard.ok) return fail(guard.status, guard.reason, guard.message);
  const body = guard.body;

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const raw = optionalString((body as { description?: unknown })?.description);
    const tooLong = raw.length > 2000;
    return fail(400, tooLong ? "too_long" : "invalid", tooLong ? "The description is longer than 2,000 characters." : (parsed.error.issues[0]?.message ?? "Invalid description."));
  }
  const description = parsed.data.description;

  // The spending cap lives in the database, so no database means no AI (we cannot prove the cap holds).
  if (!deps.apiKey || !deps.db) {
    return fail(503, "not_configured", "AI intake is not switched on for this site.");
  }
  if (!ipHashingReady()) return fail(503, "not_configured", MISSING_SALT_MESSAGE);
  const db = deps.db;
  await ensureSchema(db);

  const ipHash = hashIp(getClientIp(request));
  if (!(await withinAllLimits(db, ipHash, INTAKE_LIMITS))) {
    return fail(429, "rate_limited", "You have used AI intake too many times in a short while.");
  }

  const systemPrompt = buildSystemPrompt();
  const userText = buildUserMessage(description);
  const model = deps.model ?? DEFAULT_GEMINI_MODEL;
  const cap = dailyCapUsd();

  let raw: string | null = null;
  // Attempt 1 asks Gemini to follow our JSON schema. If Gemini rejects that request format (HTTP 400),
  // attempt 2 asks for JSON in plain words. Our own validation below is the real safety net either way.
  for (const useSchema of [true, false]) {
    const call = { apiKey: deps.apiKey, model, systemPrompt, userText, useSchema, fetchImpl: deps.fetchImpl, timeoutMs: deps.timeoutMs };
    let inputTokens: number;
    try {
      inputTokens = await countGeminiInputTokens(call);
    } catch (error) {
      if (error instanceof GeminiError && error.kind === "bad_request" && useSchema) continue;
      const kind = error instanceof GeminiError ? error.kind : "upstream";
      if (kind === "timeout") return fail(504, "timeout", "The AI took too long to respond.");
      return fail(502, "upstream_error", "The AI service is unavailable right now.");
    }
    const reserved = worstCaseCostUsd(inputTokens, useSchema);
    const reservationDay = await reserveBudget(db, reserved, cap);
    if (!reservationDay) {
      return fail(429, "budget", "The daily AI budget for this site has been used up. It resets at midnight UTC.");
    }
    try {
      const result = await callGemini(call);
      // Only replace the worst-case reservation with the real cost if Gemini told us the real token counts.
      if (result.usageKnown) await settleBudget(db, reserved, actualCostUsd(result.inputTokens, result.outputTokens), reservationDay);
      raw = result.text;
      break;
    } catch (error) {
      if (error instanceof GeminiError && error.kind === "bad_request" && useSchema) {
        await settleBudget(db, reserved, 0, reservationDay); // a rejected request is not billed
        continue;
      }
      const kind = error instanceof GeminiError ? error.kind : "upstream";
      if (kind === "timeout") return fail(504, "timeout", "The AI took too long to respond.");
      return fail(502, "upstream_error", "The AI service is unavailable right now.");
    }
  }
  if (raw === null) return fail(502, "upstream_error", "The AI service is unavailable right now.");

  let extraction;
  try {
    extraction = extractionSchema.parse(JSON.parse(stripCodeFence(raw)));
  } catch {
    return fail(502, "invalid_output", "The AI returned something we could not use safely.");
  }

  const { drafts, notes } = normalizeExtraction(extraction, description);
  return Response.json({ ok: true, workloads: drafts, notes }, { headers: { "Cache-Control": "no-store" } });
}
