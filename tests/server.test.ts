import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dailyCapUsd, reserveBudget, settleBudget, spentTodayUsd } from "@/lib/server/budget";
import { ensureSchema, type Db } from "@/lib/server/db";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { handleCreateReport } from "@/lib/server/reportService";
import { getPublicReport } from "@/lib/server/reports";
import { optimizeAll } from "@/lib/engine/optimize";
import { DEFAULT_ASSUMPTIONS } from "@/lib/types";
import { makeWorkload } from "./helpers";
import { makeTestDb } from "./testDb";

let db: Db;
let reset: () => Promise<void>;

beforeAll(async () => {
  ({ db, reset } = await makeTestDb());
});
beforeEach(async () => {
  await reset();
});
afterEach(() => vi.unstubAllEnvs());

describe("rate limiting", () => {
  it("allows the first N requests in a window and blocks the next", async () => {
    await ensureSchema(db);
    const rule = { scope: "test", windowSeconds: 60, max: 3 };
    // Use the current time: the table's occasional cleanup deletes windows older than two days, so a fake
    // 1970 timestamp would make this test fail at random.
    const now = Date.now();
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await checkRateLimit(db, "ip1", rule, now));
    expect(results).toEqual([true, true, true, false, false]);
    expect(await checkRateLimit(db, "ip2", rule, now)).toBe(true);
    expect(await checkRateLimit(db, "ip1", rule, now + 61_000)).toBe(true); // a new window
  });

  it("cleans up old windows without ever deleting the current one", async () => {
    await ensureSchema(db);
    await db.query("insert into rate_limits (key, window_start, count) values ('old', now() - interval '3 days', 9)");
    const original = Math.random;
    Math.random = () => 0; // force the cleanup branch
    try {
      expect(await checkRateLimit(db, "ip9", { scope: "t", windowSeconds: 60, max: 1 }, Date.now())).toBe(true);
    } finally {
      Math.random = original;
    }
    const rows = await db.query<{ key: string }>("select key from rate_limits");
    expect(rows.some((r) => r.key === "old")).toBe(false);
    expect(rows.some((r) => r.key.includes("ip9"))).toBe(true);
  });
});

describe("daily LLM spending cap", () => {
  it("lets exactly as many reservations through as fit under the cap, even when they arrive together", async () => {
    await ensureSchema(db);
    const attempts = await Promise.all(Array.from({ length: 20 }, () => reserveBudget(db, 0.5, 4)));
    expect(attempts.filter(Boolean)).toHaveLength(8); // 8 x $0.50 = $4.00
    expect(await spentTodayUsd(db)).toBeCloseTo(4, 6);
    expect(await reserveBudget(db, 0.01, 4)).toBeNull();
  });

  it("refunds the difference when a call turns out cheaper than the reservation", async () => {
    await ensureSchema(db);
    const day = "2026-12-31";
    await reserveBudget(db, 0.01, 4, day);
    await settleBudget(db, 0.01, 0.002, day);
    expect(await spentTodayUsd(db, day)).toBeCloseTo(0.002, 6);
  });

  it("settles the reservation on its original UTC day if the paid request crosses midnight", async () => {
    await ensureSchema(db);
    await reserveBudget(db, 0.01, 4, "2026-12-31");
    await reserveBudget(db, 0.02, 4, "2027-01-01");
    await settleBudget(db, 0.01, 0.003, "2026-12-31");
    expect(await spentTodayUsd(db, "2026-12-31")).toBeCloseTo(0.003, 6);
    expect(await spentTodayUsd(db, "2027-01-01")).toBeCloseTo(0.02, 6);
  });

  it("can never be configured above the assignment's $5 ceiling", () => {
    vi.stubEnv("LLM_DAILY_CAP_USD", "100");
    expect(dailyCapUsd()).toBe(5);
    vi.stubEnv("LLM_DAILY_CAP_USD", "2");
    expect(dailyCapUsd()).toBe(2);
    vi.stubEnv("LLM_DAILY_CAP_USD", "nonsense");
    expect(dailyCapUsd()).toBe(4);
  });
});

describe("saving reports and the public report privacy rules", () => {
  const payload = (overrides: Record<string, unknown> = {}) => ({
    workloads: [makeWorkload({ label: "Acme Corp internal bot", provider: "openai", modelId: "gpt-6.3-astra", taskType: "classification", quality: "cheapest", requestsPerMonth: 200_000, inputTokens: 800, outputTokens: 50, prefixPct: 50, waitPct: 100 })],
    assumptions: DEFAULT_ASSUMPTIONS,
    contact: { email: "Jane.Doe@Example.com", company: "Acme Corp", role: "CTO", spendBand: "$1,000 - $5,000", intent: "save" },
    ...overrides,
  });
  const request = (body: unknown, ip = "5.5.5.5") =>
    new Request("http://localhost:3000/api/reports", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });

  it("stores the report, recalculates on the server, and never exposes private data publicly", async () => {
    const res = await handleCreateReport(request(payload()), { db, email: {} });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.reportId).toMatch(/^[A-Za-z0-9_-]{16}$/);

    const pub = await getPublicReport(db, body.reportId);
    expect(pub).not.toBeNull();
    const serialized = JSON.stringify(pub).toLowerCase();
    for (const secret of ["jane.doe", "example.com", "acme", "cto", "$1,000 - $5,000"]) expect(serialized).not.toContain(secret);
    expect(pub?.inputs.workloads[0].label).toBe("Workload 1");

    // The stored numbers came from the server's own calculation.
    const expected = optimizeAll(payload().workloads, DEFAULT_ASSUMPTIONS, pub!.asOf);
    expect(pub?.result.totals).toEqual(expected.totals);

    // The lead lives in a separate table, with the email normalised to lower case.
    const leads = await db.query<{ email: string; company: string; report_id: string }>("select email, company, report_id from leads");
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ email: "jane.doe@example.com", company: "Acme Corp", report_id: body.reportId });
  });

  it("says plainly that no email was sent when email is not configured", async () => {
    const body = await (await handleCreateReport(request(payload()), { db, email: {} })).json();
    expect(body.email.status).toBe("not_configured");
    expect(body.email.message).toMatch(/no email was sent/i);
    const [lead] = await db.query<{ email_status: string }>("select email_status from leads");
    expect(lead.email_status).toBe("not_configured");
  });

  it("reports 'sent' only when the provider accepts the message, and honestly reports test-mode refusals", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
    const ok = vi.fn(async () => new Response(JSON.stringify({ id: "abc" }), { status: 200 }));
    const sent = await (await handleCreateReport(request(payload()), { db, email: { apiKey: "re_test", fetchImpl: ok as unknown as typeof fetch } })).json();
    expect(sent.email.status).toBe("sent");
    const call = ok.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toBe("https://api.resend.com/emails");
    expect(String(call[1].body)).toContain("/report/");

    const refused = vi.fn(async () => new Response(JSON.stringify({ message: "You can only send testing emails to your own email address" }), { status: 403 }));
    // A different address (the same one would now be skipped by the 24-hour rule).
    const failed = await (await handleCreateReport(request(payload({ contact: { email: "other.person@example.com", intent: "save" } }), "6.6.6.6"), { db, email: { apiKey: "re_test", fetchImpl: refused as unknown as typeof fetch } })).json();
    expect(failed.ok).toBe(true); // the report is still saved
    expect(failed.email.status).toBe("failed");
    expect(failed.email.message).toMatch(/test mode|not verified/);
  });

  describe("I8: the app cannot be used to spam other people's inboxes", () => {
    const okMail = () => vi.fn(async () => new Response(JSON.stringify({ id: "mail" }), { status: 200 }));
    const sentTo = (mock: ReturnType<typeof okMail>) => mock.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)));

    it("only ever puts the owner-configured address in an email, even if the request claims a different host", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      const mail = okMail();
      const forged = new Request("http://evil.example/api/reports", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "4.4.4.4", host: "evil.example" }, body: JSON.stringify(payload()) });
      const body = await (await handleCreateReport(forged, { db, email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch } })).json();
      const email = sentTo(mail)[0];
      expect(email.text).toContain("https://costpilot.test/report/");
      expect(JSON.stringify(email)).not.toContain("evil.example");
      expect(body.reportUrl.startsWith("https://costpilot.test/report/")).toBe(true);
    });

    it("sends no email, and says why, when the site address is not configured", async () => {
      const mail = okMail();
      const body = await (await handleCreateReport(request(payload()), { db, email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch } })).json();
      expect(mail).not.toHaveBeenCalled();
      expect(body.email.status).toBe("not_configured");
      expect(body.email.message).toContain("NEXT_PUBLIC_SITE_URL");
      expect(body.ok).toBe(true); // the report itself is still saved
    });

    it("does not put a request-controlled host in the owner's email when the configured site address is missing", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
      vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
      const mail = okMail();
      const forged = new Request("https://evil.example/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "4.4.4.4", host: "evil.example" },
        body: JSON.stringify(payload({ contact: { email: "jane@example.com", intent: "call" } })),
      });
      const body = await (await handleCreateReport(forged, { db, ownerEmail: "owner@meterline.test", email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch } })).json();
      expect(mail).not.toHaveBeenCalled();
      expect(body.email.status).toBe("not_configured");
      expect(body.ok).toBe(true);
    });

    it("emails a given address at most once every 24 hours, whatever its capitalisation", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      const mail = okMail();
      const deps = { db, email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch } };
      const first = await (await handleCreateReport(request(payload(), "1.1.1.1"), deps)).json();
      const second = await (await handleCreateReport(request(payload({ contact: { email: "JANE.DOE@example.COM", intent: "save" } }), "2.2.2.2"), deps)).json();
      expect(first.email.status).toBe("sent");
      expect(second.email.status).toBe("skipped");
      expect(second.email.message).toMatch(/last 24 hours/);
      expect(second.ok).toBe(true);
      expect(mail).toHaveBeenCalledTimes(1);

      // A different address is unaffected.
      const other = await (await handleCreateReport(request(payload({ contact: { email: "someone.else@example.com", intent: "save" } }), "3.3.3.3"), deps)).json();
      expect(other.email.status).toBe("sent");

      // After 24 hours the first address can receive another.
      await db.query("update email_send_limits set reserved_until = now() - interval '1 minute' where email = 'jane.doe@example.com'");
      const later = await (await handleCreateReport(request(payload(), "5.5.5.5"), deps)).json();
      expect(later.email.status).toBe("sent");
    });

    it("atomically throttles simultaneous sends to the same normalized address", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      const mail = vi.fn(async () => {
        await new Promise<void>((resolve) => setTimeout(resolve, 20));
        return new Response(JSON.stringify({ id: "mail" }), { status: 200 });
      });
      const deps = { db, email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch } };
      const first = handleCreateReport(request(payload(), "1.1.1.1"), deps);
      const second = handleCreateReport(request(payload({ contact: { email: "JANE.DOE@example.COM", intent: "save" } }), "2.2.2.2"), deps);
      const responses = await Promise.all([first, second]);
      const outcomes = await Promise.all(responses.map((response) => response.json()));
      expect(outcomes.map((body) => body.email.status).sort()).toEqual(["sent", "skipped"]);
      expect(mail).toHaveBeenCalledTimes(1);
    });
  });

  describe("I10: call requests reach a human", () => {
    const okMail = () => vi.fn(async () => new Response(JSON.stringify({ id: "mail" }), { status: 200 }));
    const recipients = (mock: ReturnType<typeof okMail>) => mock.mock.calls.map((c) => (JSON.parse(String((c as unknown as [string, RequestInit])[1].body)) as { to: string[]; text: string }));

    it("emails the owner the lead's details when someone asks for a call", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      const mail = okMail();
      const res = await handleCreateReport(request(payload({ contact: { email: "jane@example.com", company: "Acme Corp", role: "CTO", spendBand: "$1,000 - $5,000", intent: "call" } })), {
        db,
        ownerEmail: "owner@meterline.test",
        email: { apiKey: "re_x", fetchImpl: mail as unknown as typeof fetch },
      });
      expect((await res.json()).ok).toBe(true);
      const sent = recipients(mail);
      expect(sent.map((m) => m.to[0])).toEqual(["jane@example.com", "owner@meterline.test"]);
      expect(sent[1].text).toContain("jane@example.com");
      expect(sent[1].text).toContain("Acme Corp");
      expect(sent[1].text).toContain("https://costpilot.test/report/");
    });

    it("does not notify the owner for a plain save, or when no owner address is configured", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      const save = okMail();
      await handleCreateReport(request(payload(), "6.6.6.6"), { db, ownerEmail: "owner@meterline.test", email: { apiKey: "re_x", fetchImpl: save as unknown as typeof fetch } });
      expect(save).toHaveBeenCalledTimes(1);
      const noOwner = okMail();
      await handleCreateReport(request(payload({ contact: { email: "a@b.co", intent: "call" } }), "7.7.7.7"), { db, email: { apiKey: "re_x", fetchImpl: noOwner as unknown as typeof fetch } });
      expect(noOwner).toHaveBeenCalledTimes(1);
    });

    it("a failed owner notification never breaks the visitor's save", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://costpilot.test");
      let calls = 0;
      const flaky = vi.fn(async () => (++calls === 1 ? new Response("{}", { status: 200 }) : Promise.reject(new Error("network down"))));
      const body = await (await handleCreateReport(request(payload({ contact: { email: "z@z.co", intent: "call" } }), "8.8.8.8"), { db, ownerEmail: "owner@meterline.test", email: { apiKey: "re_x", fetchImpl: flaky as unknown as typeof fetch } })).json();
      expect(body.ok).toBe(true);
      expect(body.email.status).toBe("sent");
    });
  });

  describe("I9: IP hashing needs a secret salt in production", () => {
    it("switches report saving off, with a clear reason, when production has no IP_HASH_SALT", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("IP_HASH_SALT", "");
      const res = await handleCreateReport(request(payload()), { db, email: {} });
      const body = await res.json();
      expect(res.status).toBe(503);
      expect(body.reason).toBe("not_configured");
      expect(body.message).toContain("IP_HASH_SALT");
      expect(await db.query("select 1 from reports")).toHaveLength(0);
      expect(await db.query("select 1 from rate_limits")).toHaveLength(0);
    });

    it("works in production once a salt is set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("IP_HASH_SALT", "a-long-random-secret-for-this-test");
      expect((await handleCreateReport(request(payload()), { db, email: {} })).status).toBe(200);
    });
  });

  it("rejects invalid input on the server even though the browser also checks it", async () => {
    const badEmail = await handleCreateReport(request(payload({ contact: { email: "not-an-email", intent: "save" } })), { db, email: {} });
    expect(badEmail.status).toBe(400);
    const badWorkload = await handleCreateReport(request(payload({ workloads: [makeWorkload({ requestsPerMonth: -5 })] })), { db, email: {} });
    expect(badWorkload.status).toBe(400);
    const wrongModel = await handleCreateReport(request(payload({ workloads: [makeWorkload({ provider: "openai", modelId: "claude-sonnet-5-5" })] })), { db, email: {} });
    expect(wrongModel.status).toBe(400);
    const spam = await handleCreateReport(request(payload({ website: "http://spam.example" })), { db, email: {} });
    expect(spam.status).toBe(400);
    expect(await db.query("select 1 from reports")).toHaveLength(0);
  });

  it("limits each IP to 5 saves an hour", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await handleCreateReport(request(payload(), "7.7.7.7"), { db, email: {} })).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("explains honestly when the database is not configured", async () => {
    const res = await handleCreateReport(request(payload()), { db: null, email: {} });
    expect(res.status).toBe(503);
    expect((await res.json()).reason).toBe("not_configured");
  });

  it("returns nothing for unknown or malformed report IDs", async () => {
    await ensureSchema(db);
    expect(await getPublicReport(db, "short")).toBeNull();
    expect(await getPublicReport(db, "AAAAAAAAAAAAAAAA")).toBeNull();
    expect(await getPublicReport(db, "'; drop table reports;--")).toBeNull();
  });
});
