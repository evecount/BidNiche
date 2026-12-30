import { getOrder, markCheckoutStarted } from "@/lib/orders";
import { getStripeGateway } from "@/lib/stripe";
import { assertSameOriginWrite, jsonError, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const csrf = assertSameOriginWrite(request);
  if (csrf) return csrf;
  if (!rateLimit(clientKey(request, "checkout"), 8, 60_000)) {
    return jsonError("Too many checkout attempts. Wait a minute and try again.", 429);
  }

  try {
    const body = (await readJson(request)) as { orderId?: string };
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    if (!/^ord_[a-f0-9]{24}$/.test(orderId)) {
      return jsonError("A valid order is required before checkout.", 400);
    }
    const order = await getOrder(orderId);
    if (!order) return jsonError("Order not found.", 404);
    if (order.status === "refunded") return jsonError("This order was refunded.", 403);
    if (order.status === "delivered") {
      return jsonError("This order is already paid and delivered.", 409);
    }

    const session = await getStripeGateway().createCheckoutSession({ orderId: order.id, request });
    await markCheckoutStarted(order.id, session.id);
    return Response.json({ url: session.url, sessionId: session.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    if (message.includes("STRIPE_SECRET_KEY")) {
      return jsonError("Checkout is not configured yet.", 503);
    }
    return jsonError("Checkout could not be started.", 500);
  }
}
