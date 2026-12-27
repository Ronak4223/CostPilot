import { PGlite } from "@electric-sql/pglite";
import { ensureSchema, type Db } from "@/lib/server/db";

/** A real (in-memory) Postgres for tests: the same SQL runs here as on Neon. */
export async function makeTestDb(): Promise<{ db: Db; reset: () => Promise<void> }> {
  const pg = new PGlite();
  const db: Db = {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query(text, params as never[])).rows as T[],
  };
  await ensureSchema(db);
  return {
    db,
      reset: async () => {
      await pg.exec("truncate table reports, leads, rate_limits, email_send_limits, llm_spend restart identity");
    },
  };
}
