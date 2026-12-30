import { fulfillCheckoutSession } from "@/lib/fulfill";
import { jsonError } from "@/lib/http";
import { requestBaseUrl } from "@/lib/urls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim() || "";
  if (!sessionId) return jsonError("Missing session_id.", 400);
  try {
    const result = await fulfillCheckoutSession(sessionId, { baseUrl: requestBaseUrl(request) });
    return Response.json(result);
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    const message = error instanceof Error ? error.message : "Fulfillment failed";
    if (message.includes("STRIPE_SECRET_KEY")) {
      return jsonError("Payment verification is not configured yet.", 503);
    }
    return jsonError(message, status || 500);
  }
}
