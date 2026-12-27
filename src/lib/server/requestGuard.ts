/**
 * Basic request hygiene for the two public POST routes: JSON only, same-site only, size-limited.
 * None of this replaces validation; it just stops other websites and oversized bodies from using our quota.
 */
export type GuardResult = { ok: true; body: unknown } | { ok: false; status: number; reason: string; message: string };

export async function readJsonBody(request: Request, maxChars: number): Promise<GuardResult> {
  const type = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!type.startsWith("application/json")) return { ok: false, status: 415, reason: "invalid", message: "Requests must be sent as JSON." };

  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("host") ?? new URL(request.url).host;
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      /* fall through: an unreadable Origin is treated as foreign */
    }
    if (originHost !== host) return { ok: false, status: 403, reason: "forbidden", message: "Requests from other websites are not allowed." };
  }

  if (Number(request.headers.get("content-length") ?? 0) > maxChars) return { ok: false, status: 413, reason: "too_large", message: "That request is too large." };
  const text = await request.text();
  if (text.length > maxChars) return { ok: false, status: 413, reason: "too_large", message: "That request is too large." };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, reason: "invalid", message: "That request was not valid JSON." };
  }
}
