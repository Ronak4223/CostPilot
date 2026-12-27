import { cache } from "react";
import { getDb, ensureSchema } from "./db";
import { getPublicReport, type PublicReport } from "./reports";

/** Loads a public report once per request (the page and its metadata both need it). Returns null if missing. */
export const loadPublicReport = cache(async (id: string): Promise<{ report: PublicReport | null; configured: boolean }> => {
  const db = getDb();
  if (!db) return { report: null, configured: false };
  await ensureSchema(db);
  return { report: await getPublicReport(db, id), configured: true };
});
