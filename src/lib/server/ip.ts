import { createHash } from "node:crypto";

/**
 * The caller's IP address.
 *
 * On Vercel, `x-forwarded-for` carries the real client IP (Vercel overwrites any value the client sends), and
 * `x-vercel-forwarded-for` is the same value even when another proxy sits in front. So we read Vercel's own header
 * first, then `x-real-ip`, then the first `x-forwarded-for` entry.
 *
 * LIMITATION: if this app is hosted somewhere that does NOT overwrite these headers, a caller can invent them and
 * dodge the per-IP limits (the global daily spending cap still holds). Deploy on Vercel, or put a proxy in front
 * that sets them.
 */
export function getClientIp(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0].trim();
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

/**
 * In production an IP_HASH_SALT must be set. Without a secret salt, the stored hashes of IPv4 addresses could be
 * reversed by trying every address, so the features that store them are switched off instead.
 */
export function ipHashingReady(): boolean {
  return !!process.env.IP_HASH_SALT || process.env.NODE_ENV !== "production";
}

/** We never store raw IP addresses: only a salted hash, which is enough for rate limiting. */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "costpilot-dev-salt"; // the fallback exists for local development and tests only
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export const MISSING_SALT_MESSAGE = "This server is missing its IP_HASH_SALT setting, so this feature is switched off until the owner sets it.";
