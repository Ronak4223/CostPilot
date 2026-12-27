/**
 * Per-IP rate limiting using a counter table (fixed time windows).
 * One atomic SQL statement increments the counter, so two simultaneous requests cannot both slip through.
 */
import type { Db } from "./db";

export interface RateLimitRule {
  scope: string;
  windowSeconds: number;
  max: number;
}

export async function checkRateLimit(db: Db, ipHash: string, rule: RateLimitRule, nowMs = Date.now()): Promise<boolean> {
  const windowStart = Math.floor(nowMs / 1000 / rule.windowSeconds) * rule.windowSeconds;
  const key = `${rule.scope}:${rule.windowSeconds}:${ipHash}`;
  const rows = await db.query<{ count: number }>(
    `insert into rate_limits (key, window_start, count) values ($1, to_timestamp($2::double precision), 1)
     on conflict (key, window_start) do update set count = rate_limits.count + 1
     returning count`,
    [key, windowStart],
  );
  // Tidy up old windows now and then so the table stays small.
  if (Math.random() < 0.02) {
    await db.query(`delete from rate_limits where window_start < now() - interval '2 days'`);
  }
  return Number(rows[0].count) <= rule.max;
}

/** Returns true only if the caller is within ALL the rules. */
export async function withinAllLimits(db: Db, ipHash: string, rules: RateLimitRule[], nowMs = Date.now()): Promise<boolean> {
  for (const rule of rules) {
    if (!(await checkRateLimit(db, ipHash, rule, nowMs))) return false;
  }
  return true;
}

export const INTAKE_LIMITS: RateLimitRule[] = [
  { scope: "intake", windowSeconds: 60, max: 5 },
  { scope: "intake", windowSeconds: 86_400, max: 20 },
];

export const LEAD_LIMITS: RateLimitRule[] = [
  { scope: "lead", windowSeconds: 3_600, max: 5 },
  { scope: "lead", windowSeconds: 86_400, max: 20 },
];
