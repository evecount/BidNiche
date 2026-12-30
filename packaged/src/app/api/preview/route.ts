import { createDraftOrder } from "@/lib/orders";
import { assertSameOriginWrite, jsonError, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { ZodError } from "zod";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const csrf = assertSameOriginWrite(request);
  if (csrf) return csrf;
  if (!rateLimit(clientKey(request, "preview"), 12, 60_000)) {
    return jsonError("Too many preview requests. Wait a minute and try again.", 429);
  }

  try {
    const body = await readJson(request);
    const { order, preview } = await createDraftOrder(body);
    return Response.json({
      orderId: order.id,
      preview,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError("Please complete every intake field within the stated limits.", 400);
    }
    if (error instanceof SyntaxError || (error instanceof Error && error.message.includes("too large"))) {
      return jsonError("The intake could not be read.", 400);
    }
    return jsonError("The preview could not be created.", 500);
  }
}
