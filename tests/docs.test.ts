/**
 * "Documentation stays honest" tests: they check that the written deliverables match the code and the
 * assignment's hard rules (exact file names, word counts, no secrets in the repo, no secrets in client code).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAQ } from "@/content/faq";
import { MODELS } from "@/lib/data/models";
import { TIER_TABLE } from "@/lib/data/tiers";
import { SYSTEM_PROMPT_TEMPLATE } from "@/lib/intake/prompt";

const root = process.cwd();
/** Reads a file with Windows (CRLF) line endings converted to LF, so the checks behave the same on every machine. */
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");

/** Counts words the way a reader would: tokens that contain a letter or digit (ignores Markdown symbols). */
function countWords(markdown: string): number {
  return markdown.split(/\s+/).filter((token) => /[A-Za-z0-9]/.test(token)).length;
}

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git", "coverage"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else found.push(full);
  }
  return found;
}

describe("required deliverable files exist with the exact names", () => {
  const required = [
    "README.md",
    "ARCHITECTURE.md",
    "BUILD_LOG.md",
    "RETRO.md",
    "TESTS.md",
    ".github/workflows/ci.yml",
    "PRICING_SOURCES.md",
    "MODEL_TIERS.md",
    "PROMPTS.md",
    "GTM.md",
    "UNIT_ECONOMICS.md",
    "CUSTOMER_CONVERSATIONS.md",
    "LANDING_COPY.md",
    "METRICS.md",
  ];
  for (const file of required) {
    it(`has ${file}`, () => expect(fs.existsSync(path.join(root, file))).toBe(true));
  }
});

describe("pricing and tier documents match the catalogue", () => {
  const pricing = read("PRICING_SOURCES.md");
  const tiers = read("MODEL_TIERS.md");

  it("lists every model with its ID, official source URL and check date", () => {
    for (const model of MODELS) {
      expect(pricing, model.id).toContain(`\`${model.id}\``);
      expect(pricing, `${model.id} source`).toContain(model.sourceUrl);
      expect(pricing, `${model.id} date`).toContain(`checked ${model.checkedOn}`);
    }
  });

  it("uses the assignment's line format: '— <URL> — checked YYYY-MM-DD'", () => {
    const lines = pricing.split("\n").filter((line) => /per 1M tokens/.test(line) && line.startsWith("- "));
    expect(lines.length).toBeGreaterThan(15);
    for (const line of lines) expect(line).toMatch(/— https?:\/\/\S+ — checked \d{4}-\d{2}-\d{2}/);
  });

  it("places every catalogue model in a tier with a stated basis, and documents it", () => {
    for (const model of MODELS) {
      expect(TIER_TABLE[model.id], model.id).toBeDefined();
      expect(TIER_TABLE[model.id].basis.length).toBeGreaterThan(10);
      expect(tiers, model.id).toContain(`\`${model.id}\``);
    }
  });

  it("labels the Meterline 20% discount as an assumption, not a provider price", () => {
    expect(pricing).toMatch(/20% discount\.\*\* The assignment says to assume a flat 20% off list price\. This is an assignment assumption, not a verified public Meterline price/);
    expect(pricing).toMatch(/applies it to your \*optimised\* spend/);
  });
});

describe("PROMPTS.md contains the real prompt", () => {
  it("includes the exact system prompt template used by the code", () => {
    expect(read("PROMPTS.md")).toContain(SYSTEM_PROMPT_TEMPLATE);
  });
});

describe("entrepreneurial documents obey the assignment's limits", () => {
  it("GTM.md is 300-700 words", () => {
    const n = countWords(read("GTM.md"));
    expect(n).toBeGreaterThanOrEqual(300);
    expect(n).toBeLessThanOrEqual(700);
  });
  it("UNIT_ECONOMICS.md is 300-700 words", () => {
    const n = countWords(read("UNIT_ECONOMICS.md"));
    expect(n).toBeGreaterThanOrEqual(300);
    expect(n).toBeLessThanOrEqual(700);
  });
  it("METRICS.md is 200-500 words and does not use daily active users as the North Star", () => {
    const text = read("METRICS.md");
    const n = countWords(text);
    expect(n).toBeGreaterThanOrEqual(200);
    expect(n).toBeLessThanOrEqual(500);
    expect(text).toMatch(/North Star/i);
    expect(text).not.toMatch(/North Star:\s*daily active users/i);
  });
  it("LANDING_COPY.md: headline <= 10 words, subheadline <= 25 words, five FAQs incl. the two required", () => {
    const text = read("LANDING_COPY.md");
    const hero = /## Hero headline[^\n]*\n\n\*\*(.+)\*\*/.exec(text)?.[1] ?? "";
    const sub = /## Subheadline[^\n]*\n\n(.+)/.exec(text)?.[1] ?? "";
    expect(countWords(hero)).toBeGreaterThan(0);
    expect(countWords(hero)).toBeLessThanOrEqual(10);
    expect(countWords(sub)).toBeLessThanOrEqual(25);
    expect(FAQ).toHaveLength(5);
    for (const item of FAQ) expect(text).toContain(item.q);
    expect(text).toContain("Is my data stored?");
    expect(text).toContain("How accurate is this?");
    expect(text).toMatch(/MOCKED/);
  });
});

/**
 * Checks a BUILD_LOG.md text against the assignment's format: every entry is "## Day N — YYYY-MM-DD" followed by
 * the five bold labels, in order. Values may be several lines long (for example a bullet list).
 */
function buildLogProblems(raw: string): string[] {
  const log = raw.replace(/\r\n/g, "\n");
  const entries = log.split(/^## /m).slice(1);
  if (entries.length === 0) return ["no '## Day N — YYYY-MM-DD' entries found"];
  const problems: string[] = [];
  entries.forEach((entry, i) => {
    if (!/^Day \d+ — \d{4}-\d{2}-\d{2}\n/.test(entry)) problems.push(`entry ${i + 1}: bad heading`);
    const labels = ["Hours worked", "Shipped today", "Learned", "Stuck on", "Tomorrow"];
    let cursor = 0;
    for (const label of labels) {
      const at = entry.indexOf(`**${label}:**`, cursor);
      if (at === -1) { problems.push(`entry ${i + 1}: missing or out-of-order **${label}:**`); break; }
      const after = entry.slice(at + label.length + 5);
      const nextLabel = labels.slice(labels.indexOf(label) + 1).map((l) => after.indexOf(`**${l}:**`)).filter((n) => n >= 0);
      const value = nextLabel.length ? after.slice(0, Math.min(...nextLabel)) : after;
      if (value.trim() === "") problems.push(`entry ${i + 1}: **${label}:** is empty`);
      cursor = at + 1;
    }
  });
  return problems;
}

describe("BUILD_LOG.md uses the assignment's exact format", () => {
  it("the real file has valid entries", () => {
    expect(buildLogProblems(read("BUILD_LOG.md"))).toEqual([]);
  });

  it("accepts multi-line values and Windows (CRLF) line endings", () => {
    const entry = "## Day 2 — 2026-12-24\n**Hours worked:** 5\n**Shipped today:**\n- read the engine\n- created the database\n**Learned:** a lot\n**Stuck on:** nothing\n**Tomorrow:** deploy\n";
    expect(buildLogProblems(entry)).toEqual([]);
    expect(buildLogProblems(entry.replace(/\n/g, "\r\n"))).toEqual([]);
  });

  it("rejects entries that break the format", () => {
    expect(buildLogProblems("## Day 1 — 2026-12-23\n**Hours worked:** 3\n**Learned:** x\n**Stuck on:** y\n**Tomorrow:** z\n")).not.toEqual([]);
    expect(buildLogProblems("## Day one\n**Hours worked:** 3\n")).not.toEqual([]);
    expect(buildLogProblems("## Day 1 — 2026-12-23\n**Hours worked:**\n**Shipped today:** a\n**Learned:** b\n**Stuck on:** c\n**Tomorrow:** d\n")).not.toEqual([]);
    expect(buildLogProblems("# nothing here")).not.toEqual([]);
  });
});

describe("Node version requirement is declared and documented consistently", () => {
  const pkg = JSON.parse(read("package.json")) as { engines?: { node?: string } };
  it("package.json declares engines.node, and .nvmrc and the README agree", () => {
    expect(pkg.engines?.node).toBe("^22.22.2 || ^24.15.0 || >=26.0.0");
    expect(read(".nvmrc").trim()).toBe("22");
    expect(read("README.md")).toMatch(/Node\.js 22\.22\.2/);
    expect(read("README.md")).not.toMatch(/Node\.js 20\.9/);
  });

  it("is at least as strict as the test tools' own requirements", () => {
    const needs = (pkgName: string) => JSON.parse(read(`node_modules/${pkgName}/package.json`)).engines?.node as string;
    // jsdom is the strictest (^22.22.2 || ^24.15.0 || >=26); our range must not allow older Node than that.
    expect(needs("jsdom")).toContain("^22.22.2");
    expect(needs("vitest")).toMatch(/\^22\.12\.0/);
  });
});

describe("secrets and the browser bundle", () => {
  it(".env.example contains placeholder names only, and real env files are git-ignored", () => {
    for (const line of read(".env.example").split("\n")) {
      if (/^[A-Z_]+=/.test(line)) expect(line, line).toMatch(/^[A-Z_]+=$/);
    }
    const ignore = read(".gitignore");
    expect(ignore).toMatch(/^\.env\*$/m);
    expect(ignore).toMatch(/^!\.env\.example$/m);
  });

  it("no API key or database URL patterns appear in tracked source or docs", () => {
    const patterns = [/AIza[0-9A-Za-z_-]{30,}/, /\bre_[A-Za-z0-9]{20,}/, /\bsk-[A-Za-z0-9]{20,}/, /postgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/]+@/];
    const files = walk(root).filter((f) => /\.(ts|tsx|md|json|yml|sql|mjs|css)$/.test(f) && !f.endsWith("package-lock.json") && !f.endsWith("docs.test.ts"));
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      for (const pattern of patterns) expect(text, `${file} matches ${pattern}`).not.toMatch(pattern);
    }
  });

  it("client components never reference server secrets", () => {
    const files = walk(path.join(root, "src")).filter((f) => /\.tsx?$/.test(f));
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      if (text.trimStart().startsWith('"use client"')) {
        expect(text, file).not.toMatch(/GEMINI_API_KEY|RESEND_API_KEY|DATABASE_URL|IP_HASH_SALT/);
      }
    }
  });

  it("db/schema.sql defines every table the code uses", () => {
    const sql = read("db/schema.sql");
    for (const table of ["reports", "leads", "rate_limits", "llm_spend"]) expect(sql).toContain(`create table if not exists ${table}`);
  });
});
