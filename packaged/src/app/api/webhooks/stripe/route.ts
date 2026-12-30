import { fulfillCheckoutSession } from "@/lib/fulfill";
import { getOrder, getOrderByPaymentIntent, markRefunded, rememberEvent } from "@/lib/orders";
import { getStripeGateway } from "@/lib/stripe";
import { jsonError } from "@/lib/http";
import { requestBaseUrl } from "@/lib/urls";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return jsonError("Webhook secret is not configured.", 503);
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError("Missing Stripe signature.", 400);

  const payload = await request.text();
  let event;
  try {
    event = getStripeGateway().constructEvent(payload, signature, secret);
  } catch {
    return jsonError("Invalid Stripe signature.", 400);
  }

  const fresh = await rememberEvent(event.id);
  if (!fresh) return Response.json({ received: true, duplicate: true });

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as { id?: string; payment_status?: string };
      if (session.id && session.payment_status !== "unpaid") {
        await fulfillCheckoutSession(session.id, { baseUrl: requestBaseUrl(request) });
      }
    }

    if (event.type === "charge.refunded") {
      const charge = event.data.object as { payment_intent?: string | null };
      if (charge.payment_intent) {
        const order = await getOrderByPaymentIntent(charge.payment_intent);
        if (order) await markRefunded(order.id);
      }
    }

    if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as { metadata?: { orderId?: string } };
      const orderId = session.metadata?.orderId;
      if (orderId) {
        const order = await getOrder(orderId);
        if (order && order.status !== "delivered") {
          await markRefunded(order.id);
        }
      }
    }
  } catch {
    return jsonError("Webhook processing failed.", 500);
  }

  return Response.json({ received: true });
}
