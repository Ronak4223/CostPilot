import { afterEach, describe, expect, it, vi } from "vitest";
import { getClientIp, hashIp, ipHashingReady } from "@/lib/server/ip";

afterEach(() => vi.unstubAllEnvs());
const req = (headers: Record<string, string>) => new Request("http://localhost/x", { headers });

describe("I9: client IP detection", () => {
  it("prefers Vercel's own header, so a forged x-forwarded-for or x-real-ip is ignored", () => {
    expect(getClientIp(req({ "x-vercel-forwarded-for": "203.0.113.7", "x-forwarded-for": "6.6.6.6, 203.0.113.7", "x-real-ip": "7.7.7.7" }))).toBe("203.0.113.7");
  });
  it("falls back to x-real-ip, then the first x-forwarded-for entry, then 'unknown'", () => {
    expect(getClientIp(req({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "1.1.1.1" }))).toBe("198.51.100.2");
    expect(getClientIp(req({ "x-forwarded-for": " 192.0.2.9 , 10.0.0.1" }))).toBe("192.0.2.9");
    expect(getClientIp(req({}))).toBe("unknown");
  });
});

describe("I9: IP hashing", () => {
  it("is salted: the same IP hashes differently under different secrets, and is never the raw address", () => {
    vi.stubEnv("IP_HASH_SALT", "salt-one");
    const one = hashIp("203.0.113.7");
    vi.stubEnv("IP_HASH_SALT", "salt-two");
    const two = hashIp("203.0.113.7");
    expect(one).not.toBe(two);
    expect(one).not.toContain("203.0.113.7");
    expect(one).toMatch(/^[0-9a-f]{32}$/);
  });
  it("is deterministic for a given salt (so rate limiting works)", () => {
    vi.stubEnv("IP_HASH_SALT", "salt-one");
    expect(hashIp("198.51.100.1")).toBe(hashIp("198.51.100.1"));
  });
  it("is only 'ready' in production when a secret salt is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("IP_HASH_SALT", "");
    expect(ipHashingReady()).toBe(false);
    vi.stubEnv("IP_HASH_SALT", "something-secret");
    expect(ipHashingReady()).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("IP_HASH_SALT", "");
    expect(ipHashingReady()).toBe(true); // local development may use the built-in dev salt
  });
});
