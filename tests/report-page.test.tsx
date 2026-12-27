/**
 * Tests for the PUBLIC report page (server component) and its metadata, run against a real in-memory Postgres.
 * This is the page the whole "share it" growth loop depends on, so privacy is checked on the rendered HTML.
 */
import { renderToString } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ReportPage, { generateMetadata } from "@/app/report/[id]/page";
import { setDbForTests, type Db } from "@/lib/server/db";
import { handleCreateReport } from "@/lib/server/reportService";
import { DEFAULT_ASSUMPTIONS } from "@/lib/types";
import { makeWorkload } from "./helpers";
import { makeTestDb } from "./testDb";

let db: Db;
let reportId: string;

beforeAll(async () => {
  ({ db } = await makeTestDb());
  setDbForTests(db);
  const body = {
    workloads: [makeWorkload({ label: "Zeta Corp secret chatbot", provider: "openai", modelId: "gpt-6.3-astra", taskType: "classification", quality: "cheapest", requestsPerMonth: 200_000, inputTokens: 800, outputTokens: 50, prefixPct: 50, waitPct: 100 })],
    assumptions: DEFAULT_ASSUMPTIONS,
    contact: { email: "founder@zeta-corp.example", company: "Zeta Corp", role: "CEO", intent: "save" },
  };
  const res = await handleCreateReport(new Request("http://localhost:3000/api/reports", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify(body) }), { db, email: {} });
  reportId = (await res.json()).reportId;
});
afterAll(() => setDbForTests(null));

describe("public report page", () => {
  it("renders the savings, volumes and breakdown, and none of the private details", async () => {
    // React's server renderer puts "<!-- -->" between adjacent text pieces; remove them to read the visible text.
    const html = renderToString(await ReportPage({ params: Promise.resolve({ id: reportId }) })).replace(/<!-- -->/g, "");
    expect(html).toContain("Shared CostPilot report");
    expect(html).toContain("You could save about");
    expect(html).toContain("Workload 1");
    expect(html).toContain("200,000 requests/mo");
    expect(html).toContain("GPT-6.3 Astra");
    for (const secret of ["zeta", "founder@", "example", "CEO"]) expect(html.toLowerCase(), secret).not.toContain(secret.toLowerCase());
  });

  it("sets share-friendly metadata: a savings title, Twitter large-image card, and noindex", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ id: reportId }) });
    expect(String(meta.title)).toMatch(/Estimated \$[\d,]+\/year in LLM savings/);
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    expect(meta.openGraph).toMatchObject({ title: meta.title });
    expect(meta.robots).toEqual({ index: false });
  });

  it("answers 404 for an unknown report and for a malformed id", async () => {
    for (const id of ["AAAAAAAAAAAAAAAA", "short", "'; drop table reports;--"]) {
      await expect(ReportPage({ params: Promise.resolve({ id }) })).rejects.toMatchObject({ digest: expect.stringContaining("404") });
      expect((await generateMetadata({ params: Promise.resolve({ id }) })).title).toBe("Report not found");
    }
  });

  it("says plainly that reports are unavailable when no database is configured", async () => {
    setDbForTests(null);
    try {
      const html = renderToString(await ReportPage({ params: Promise.resolve({ id: reportId }) }));
      expect(html).toContain("Reports are unavailable on this server");
    } finally {
      setDbForTests(db);
    }
  });
});
