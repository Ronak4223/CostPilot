/**
 * POST /api/reports: validate, rate-limit, RE-CALCULATE on the server, store the report and the lead
 * separately, then try to email the link. Exposed as a plain function so tests can call it directly.
 */
import { randomUUID } from "node:crypto";
import { optimizeAll } from "@/lib/engine/optimize";
import { reportRequestSchema } from "@/lib/validation";
import type { Db } from "./db";
import { ensureSchema } from "./db";
import { sendOwnerNotification, sendReportEmail, type EmailDeps, type EmailOutcome } from "./email";
import { readJsonBody } from "./requestGuard";
import { getClientIp, hashIp, ipHashingReady, MISSING_SALT_MESSAGE } from "./ip";
import { LEAD_LIMITS, withinAllLimits } from "./rateLimit";
import { insertLead, insertReport, newReportId, setEmailStatus, toPublicInputs } from "./reports";
import { configuredSiteUrl, siteUrl } from "./site";

export interface ReportDeps {
  db: Db | null;
  email: EmailDeps;
  /** If set, "request a call" leads are also emailed to this address (the site owner). */
  ownerEmail?: string;
  now?: () => Date;
}

/** Atomically claim an address before sending so concurrent requests cannot both pass the throttle. */
async function claimEmailSlot(db: Db, email: string): Promise<string | null> {
  const claimId = randomUUID();
  const rows = await db.query<{ claim_id: string }>(
    `insert into email_send_limits (email, claim_id, reserved_until)
     values ($1, $2, now() + interval '10 minutes')
     on conflict (email) do update
       set claim_id = excluded.claim_id, reserved_until = excluded.reserved_until
       where email_send_limits.reserved_until <= now()
     returning claim_id`,
    [email, claimId],
  );
  return rows.length ? claimId : null;
}

async function completeEmailSlot(db: Db, email: string, claimId: string): Promise<void> {
  await db.query(
    `update email_send_limits set reserved_until = now() + interval '24 hours' where email = $1 and claim_id = $2`,
    [email, claimId],
  );
}

async function releaseEmailSlot(db: Db, email: string, claimId: string): Promise<void> {
  await db.query(`delete from email_send_limits where email = $1 and claim_id = $2`, [email, claimId]);
}

function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function handleCreateReport(request: Request, deps: ReportDeps): Promise<Response> {
  const guard = await readJsonBody(request, 100_000);
  if (!guard.ok) return json(guard.status, { ok: false, reason: guard.reason, message: guard.message });
  const body = guard.body;

  const parsed = reportRequestSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return json(400, { ok: false, reason: "invalid", message: `${first?.path.join(".") || "request"}: ${first?.message ?? "invalid"}` });
  }
  const { workloads, assumptions, contact, website, asOf: clientAsOf } = parsed.data;
  if (website) return json(400, { ok: false, reason: "invalid", message: "Request rejected." });

  if (!deps.db) {
    return json(503, {
      ok: false,
      reason: "not_configured",
      message: "Saving reports is not available because the database is not configured on this server. Your results on screen are unaffected.",
    });
  }
  if (!ipHashingReady()) return json(503, { ok: false, reason: "not_configured", message: MISSING_SALT_MESSAGE });
  const db = deps.db;
  await ensureSchema(db);

  const ipHash = hashIp(getClientIp(request));
  if (!(await withinAllLimits(db, ipHash, LEAD_LIMITS))) {
    return json(429, { ok: false, reason: "rate_limited", message: "Too many saves from your connection. Please try again later." });
  }

  // The server never trusts totals sent by the browser: it recalculates from the validated inputs.
  // Use the price date the visitor's own estimate used, so the saved report matches what they saw. Only accept it
  // if it is within a day of the server's date (it can differ around midnight UTC or by time zone).
  const today = (deps.now?.() ?? new Date()).toISOString().slice(0, 10);
  const asOf = clientAsOf && Math.abs(Date.parse(clientAsOf) - Date.parse(today)) <= 86_400_000 ? clientAsOf : today;
  const result = optimizeAll(workloads, assumptions, asOf);
  const reportId = newReportId();
  await insertReport(db, { id: reportId, inputs: toPublicInputs(workloads, assumptions), result, asOf });
  const leadId = await insertLead(db, { ...contact, reportId });

  // The link SHOWN on screen may fall back to the request's own address. The link put in an EMAIL never does:
  // a caller can forge the Host header, so emails use only the owner-configured site address.
  const trustedBase = configuredSiteUrl();
  const reportUrl = `${trustedBase ?? siteUrl(request)}/report/${reportId}`;
  const emailParams = {
    to: contact.email,
    reportUrl,
    monthlySavings: result.totals.monthlySavings,
    annualSavings: result.totals.annualSavings,
    intent: contact.intent,
  };
  let email: EmailOutcome;
  if (!deps.email.apiKey) {
    email = await sendReportEmail(emailParams, deps.email); // returns the honest "not configured" outcome
  } else if (!trustedBase) {
    email = { status: "not_configured", message: "Email links need the site address to be configured (NEXT_PUBLIC_SITE_URL), so no email was sent." };
  } else {
    const claimId = await claimEmailSlot(db, contact.email);
    if (!claimId) {
      email = { status: "skipped", message: "We already emailed a report link to this address in the last 24 hours, so we did not send another." };
    } else {
      email = await sendReportEmail(emailParams, deps.email);
      if (email.status === "sent") await completeEmailSlot(db, contact.email, claimId);
      else await releaseEmailSlot(db, contact.email, claimId);
    }
  }
  await setEmailStatus(db, leadId, email.status);

  // A call request must reach a human: tell the site owner (best effort, never affects the visitor's response).
  if (contact.intent === "call" && deps.ownerEmail && trustedBase) {
    await sendOwnerNotification(
      { ownerEmail: deps.ownerEmail, lead: contact, reportUrl, monthlySavings: result.totals.monthlySavings, annualSavings: result.totals.annualSavings },
      deps.email,
    );
  }

  return json(200, { ok: true, reportId, reportPath: `/report/${reportId}`, reportUrl, email });
}
