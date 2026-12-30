import { retryGeneration } from "@/lib/fulfill";
import { assertSameOriginWrite, jsonError, readJson } from "@/lib/http";
import { requestBaseUrl } from "@/lib/urls";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const csrf = assertSameOriginWrite(request);
  if (csrf) return csrf;
  try {
    const body = (await readJson(request)) as { sessionId?: string };
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    if (!sessionId) return jsonError("Missing session.", 400);
    const result = await retryGeneration(sessionId, requestBaseUrl(request));
    return Response.json(result);
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    const message = error instanceof Error ? error.message : "Retry failed";
    return jsonError(message, status || 500);
  }
}
