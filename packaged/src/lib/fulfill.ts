import { generateBrief } from "./ai";
import { briefToMarkdown, parseBrief, type Brief } from "./brief";
import { sendDeliveryEmail } from "./email";
import {
  getOrder,
  getOrderBySession,
  markDelivered,
  markGenerating,
  markGenerationFailed,
  markPaid,
  orderIntake,
} from "./orders";
import {
  assertPaidSession,
  getStripeGateway,
  paymentIntentId,
  sessionEmail,
  type CheckoutSessionLike,
} from "./stripe";
import { signDownloadToken } from "./tokens";
import type { OrderRow } from "./db";

export type FulfillmentResult = {
  orderId: string;
  status: string;
  title: string;
  markdown: string | null;
  downloadToken: string | null;
  error: string | null;
  retryable: boolean;
};

const inflight = new Map<string, Promise<FulfillmentResult>>();

export async function fulfillCheckoutSession(
  sessionId: string,
  options?: { baseUrl?: string },
): Promise<FulfillmentResult> {
  const existing = inflight.get(sessionId);
  if (existing) return existing;
  const work = fulfillOnce(sessionId, options).finally(() => inflight.delete(sessionId));
  inflight.set(sessionId, work);
  return work;
}

async function fulfillOnce(
  sessionId: string,
  options?: { baseUrl?: string },
): Promise<FulfillmentResult> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId) && !sessionId.startsWith("cs_test_stub_")) {
    throw Object.assign(new Error("Invalid checkout session."), { status: 400 });
  }

  const session = await getStripeGateway().retrieveCheckoutSession(sessionId);
  const orderId = session.metadata?.orderId;
  if (!orderId) {
    throw Object.assign(new Error("Checkout session is missing an order."), { status: 400 });
  }

  const order = await getOrder(orderId);
  if (!order) {
    throw Object.assign(new Error("Order not found."), { status: 404 });
  }

  if (order.status === "refunded") {
    return resultFrom(order, sessionId, "This purchase was refunded. Downloads are no longer available.");
  }

  assertPaidSession(session, order.id);
  await markPaid(order.id, {
    sessionId: session.id,
    paymentIntent: paymentIntentId(session),
    email: sessionEmail(session),
  });

  const paid = (await getOrder(order.id))!;
  if (paid.status === "delivered" && paid.markdown && paid.brief_json) {
    return resultFrom(paid, sessionId);
  }

  return generateForOrder(paid, session, options?.baseUrl);
}

export async function retryGeneration(sessionId: string, baseUrl?: string): Promise<FulfillmentResult> {
  const order = await getOrderBySession(sessionId);
  if (!order) {
    throw Object.assign(new Error("Order not found."), { status: 404 });
  }
  if (order.status === "refunded") {
    throw Object.assign(new Error("This purchase was refunded."), { status: 403 });
  }
  if (order.generation_attempts >= 5) {
    throw Object.assign(new Error("Retry limit reached. Email gwen@evecount.com."), { status: 429 });
  }
  return fulfillCheckoutSession(sessionId, { baseUrl });
}

async function generateForOrder(
  order: OrderRow,
  session: CheckoutSessionLike,
  baseUrl?: string,
): Promise<FulfillmentResult> {
  await markGenerating(order.id);
  try {
    const intake = orderIntake(order);
    const brief = await generateBrief(intake);
    const markdown = briefToMarkdown(intake, brief);
    await markDelivered(order.id, JSON.stringify(brief), markdown);
    const delivered = (await getOrder(order.id))!;
    if (delivered.customer_email && baseUrl) {
      try {
        await sendDeliveryEmail({
          to: delivered.customer_email,
          title: intake.title,
          downloadPageUrl: `${baseUrl}/success?session_id=${encodeURIComponent(session.id)}`,
        });
      } catch {
        // Delivery email is optional; the success page still serves the files.
      }
    }
    return resultFrom(delivered, session.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed";
    await markGenerationFailed(order.id, message);
    const failed = (await getOrder(order.id))!;
    return resultFrom(failed, session.id, "The brief could not be generated. You can retry without paying again.");
  }
}

async function resultFrom(
  order: OrderRow,
  sessionId: string,
  error: string | null = null,
): Promise<FulfillmentResult> {
  const intake = orderIntake(order);
  const delivered = order.status === "delivered" && Boolean(order.markdown);
  return {
    orderId: order.id,
    status: order.status,
    title: intake.title,
    markdown: delivered ? order.markdown : null,
    downloadToken: delivered ? await signDownloadToken(order.id, sessionId) : null,
    error: error ?? order.generation_error,
    retryable: order.status === "failed" || order.status === "paid",
  };
}

export function briefFromOrder(order: OrderRow): Brief | null {
  if (!order.brief_json) return null;
  return parseBrief(JSON.parse(order.brief_json));
}
