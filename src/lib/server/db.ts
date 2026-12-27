/**
 * Database access. We use Neon Postgres over HTTPS (works well in serverless functions).
 * Everything goes through one tiny interface, Db.query(), so tests can plug in an in-memory Postgres.
 *
 * If DATABASE_URL is not set, getDb() returns null and features that need the database
 * (AI intake's spending cap, saving reports) switch off with an honest message instead of failing.
 */
import { neon } from "@neondatabase/serverless";

export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

let testDb: Db | null = null;
let cached: Db | null = null;

/** Tests inject an in-memory database here. Never called in production code. */
export function setDbForTests(db: Db | null): void {
  testDb = db;
}

export function getDb(): Db | null {
  if (testDb) return testDb;
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!cached) {
    const sql = neon(url);
    cached = { query: async <T,>(text: string, params: unknown[] = []) => (await sql.query(text, params)) as T[] };
  }
  return cached;
}

/** Table definitions. Mirrored in db/schema.sql for people who want to read or run the SQL by hand. */
export const SCHEMA_STATEMENTS = [
  `create table if not exists reports (
     id text primary key,
     inputs jsonb not null,
     result jsonb not null,
     price_as_of date not null,
     created_at timestamptz not null default now()
   )`,
  `create table if not exists leads (
     id bigserial primary key,
     email text not null,
     company text,
     role text,
     spend_band text,
     intent text not null default 'save',
     wants_call boolean not null default false,
     price_alerts boolean not null default false,
     report_id text,
     email_status text,
     created_at timestamptz not null default now()
   )`,
  `create table if not exists rate_limits (
     key text not null,
     window_start timestamptz not null,
     count integer not null default 0,
     primary key (key, window_start)
   )`,
  `create table if not exists email_send_limits (
     email text primary key,
     claim_id text not null,
     reserved_until timestamptz not null
   )`,
  `create table if not exists llm_spend (
     day date primary key,
     spent_usd numeric not null default 0,
     calls integer not null default 0
   )`,
];

const ready = new WeakSet<Db>();

/** Creates the tables on first use, so there is no separate migration step to forget. */
export async function ensureSchema(db: Db): Promise<void> {
  if (ready.has(db)) return;
  for (const statement of SCHEMA_STATEMENTS) {
    try {
      await db.query(statement);
    } catch (error) {
      // Two cold starts creating the same table at once can make Postgres report "already exists" / a duplicate key.
      // The table then exists, so one retry settles it. Any other error is real and is rethrown.
      const code = (error as { code?: string }).code;
      if (code !== "42P07" && code !== "23505" && code !== "42710") throw error;
      await db.query(statement);
    }
  }
  ready.add(db);
}
