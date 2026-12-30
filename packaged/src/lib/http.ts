export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export function assertSameOriginWrite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return jsonError("Cross-site requests are not allowed.", 403);
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    const originHost = new URL(origin).host;
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (host && originHost === host.split(",")[0]?.trim()) return null;
  } catch {
    return jsonError("Invalid origin.", 403);
  }
  return jsonError("Cross-site requests are not allowed.", 403);
}

export async function readJson(request: Request, maxBytes = 16_384): Promise<unknown> {
  const length = Number(request.headers.get("content-length") || "0");
  if (length > maxBytes) {
    throw new Error("Request body is too large.");
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw new Error("Request body is too large.");
  }
  if (!text) return {};
  return JSON.parse(text) as unknown;
}
