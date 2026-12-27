/**
 * Saving and reading reports.
 *
 * PRIVACY DESIGN: reports and leads live in different tables. The public report page only ever calls
 * getPublicReport(), which selects from `reports` alone. A report row never contains an email, company,
 * or the user's own workload names (labels are replaced with "Workload 1", "Workload 2", ...).
 */
import { randomBytes } from "node:crypto";
import type { EngineResult } from "@/lib/engine/optimize";
import type { Assumptions, Workload } from "@/lib/types";
import type { Intent } from "@/lib/validation";
import type { Db } from "./db";

/** 12 random bytes = 96 bits, written as 16 URL-safe characters: not guessable. */
export function newReportId(): string {
  return randomBytes(12).toString("base64url");
}
export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{16}$/;

export interface PublicInputs {
  workloads: Workload[];
  assumptions: Assumptions;
}

export function toPublicInputs(workloads: Workload[], assumptions: Assumptions): PublicInputs {
  return {
    workloads: workloads.map((w, i) => ({ ...w, label: `Workload ${i + 1}` })),
    assumptions,
  };
}

export interface PublicReport {
  id: string;
  asOf: string;
  inputs: PublicInputs;
  result: EngineResult;
}

export async function insertReport(db: Db, report: { id: string; inputs: PublicInputs; result: EngineResult; asOf: string }): Promise<void> {
  await db.query(`insert into reports (id, inputs, result, price_as_of) values ($1, $2::jsonb, $3::jsonb, $4::date)`, [
    report.id,
    JSON.stringify(report.inputs),
    JSON.stringify(report.result),
    report.asOf,
  ]);
}

function asObject<T>(value: unknown): T {
  return (typeof value === "string" ? JSON.parse(value) : value) as T;
}

/** The ONLY function the public report page uses. It reads the reports table and nothing else. */
export async function getPublicReport(db: Db, id: string): Promise<PublicReport | null> {
  if (!REPORT_ID_PATTERN.test(id)) return null;
  const rows = await db.query<{ id: string; inputs: unknown; result: unknown; price_as_of: string }>(
    `select id, inputs, result, to_char(price_as_of, 'YYYY-MM-DD') as price_as_of from reports where id = $1`,
    [id],
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return { id: row.id, asOf: row.price_as_of, inputs: asObject<PublicInputs>(row.inputs), result: asObject<EngineResult>(row.result) };
}

export interface LeadInput {
  email: string;
  company?: string;
  role?: string;
  spendBand?: string;
  intent: Intent;
  reportId: string;
}

export async function insertLead(db: Db, lead: LeadInput): Promise<number> {
  const rows = await db.query<{ id: string | number }>(
    `insert into leads (email, company, role, spend_band, intent, wants_call, price_alerts, report_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [
      lead.email,
      lead.company || null,
      lead.role || null,
      lead.spendBand || null,
      lead.intent,
      lead.intent === "call",
      lead.intent === "price_alerts",
      lead.reportId,
    ],
  );
  return Number(rows[0].id);
}

export async function setEmailStatus(db: Db, leadId: number, status: string): Promise<void> {
  await db.query(`update leads set email_status = $1 where id = $2`, [status, leadId]);
}
