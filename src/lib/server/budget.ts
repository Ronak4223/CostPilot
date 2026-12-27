/**
 * The hard daily spending cap on the LLM key (assignment limit: $5 a day).
 *
 * How it works: BEFORE every paid call we "reserve" the worst-case cost of that call in a table row for
 * today. The reservation is a single atomic SQL statement that only succeeds if the day's total would stay
 * under the cap. If it fails, no call is made. After the call we replace the reservation with the real
 * cost (from the token counts the API reports). So even many simultaneous visitors cannot overspend.
 */
import type { Db } from "./db";

/** The assignment's absolute ceiling. The configured cap can be lower but never higher. */
export const HARD_CEILING_USD = 5;
/** Default cap: $4, leaving a $1 safety margin under the ceiling. */
export const DEFAULT_CAP_USD = 4;

export function dailyCapUsd(): number {
  const configured = Number(process.env.LLM_DAILY_CAP_USD);
  const value = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_CAP_USD;
  return Math.min(value, HARD_CEILING_USD);
}

/** Atomically add `amountUsd` to a UTC day's spend if it fits under the cap. Returns the reserved day. */
export async function reserveBudget(db: Db, amountUsd: number, capUsd: number, day = utcDay()): Promise<string | null> {
  if (amountUsd > capUsd) return null;
  const rows = await db.query<{ spent_usd: string }>(
    `insert into llm_spend (day, spent_usd, calls) values ($3::date, $1::numeric, 1)
     on conflict (day) do update
       set spent_usd = llm_spend.spent_usd + $1::numeric, calls = llm_spend.calls + 1
       where llm_spend.spent_usd + $1::numeric <= $2::numeric
     returning spent_usd`,
    [amountUsd, capUsd, day],
  );
  return rows.length > 0 ? day : null;
}

/** Replace a reservation with the real cost once the API has reported its token usage. */
export async function settleBudget(db: Db, reservedUsd: number, actualUsd: number, day: string): Promise<void> {
  await db.query(
    `update llm_spend set spent_usd = greatest(0, spent_usd + $1::numeric) where day = $2::date`,
    [actualUsd - reservedUsd, day],
  );
}

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function spentTodayUsd(db: Db, day = utcDay()): Promise<number> {
  const rows = await db.query<{ spent_usd: string }>(`select spent_usd from llm_spend where day = $1::date`, [day]);
  return rows.length ? Number(rows[0].spent_usd) : 0;
}
