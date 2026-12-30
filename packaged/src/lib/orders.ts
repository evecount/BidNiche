import { execute, queryOne, type OrderRow } from "./db";
import { buildFreePreview, parseIntake, type Intake } from "./intake";
import { newOrderId } from "./ids";

export async function createDraftOrder(rawIntake: unknown): Promise<{
  order: OrderRow;
  intake: Intake;
  preview: ReturnType<typeof buildFreePreview>;
}> {
  const intake = parseIntake(rawIntake);
  const preview = buildFreePreview(intake);
  const order: OrderRow = {
    id: newOrderId(),
    intake_json: JSON.stringify(intake),
    preview_markdown: preview.markdown,
    status: "draft",
    stripe_session_id: null,
    stripe_payment_intent: null,
    customer_email: null,
    brief_json: null,
    markdown: null,
    generation_error: null,
    generation_attempts: 0,
    created_at: new Date().toISOString(),
    paid_at: null,
    delivered_at: null,
  };
  await execute(
    `insert into orders (
      id, intake_json, preview_markdown, status, stripe_session_id, stripe_payment_intent,
      customer_email, brief_json, markdown, generation_error, generation_attempts, created_at, paid_at, delivered_at
    ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.id,
      order.intake_json,
      order.preview_markdown,
      order.status,
      order.stripe_session_id,
      order.stripe_payment_intent,
      order.customer_email,
      order.brief_json,
      order.markdown,
      order.generation_error,
      order.generation_attempts,
      order.created_at,
      order.paid_at,
      order.delivered_at,
    ],
  );
  return { order, intake, preview };
}

export async function getOrder(id: string): Promise<OrderRow | null> {
  return queryOne<OrderRow>("select * from orders where id = ?", [id]);
}

export async function getOrderBySession(sessionId: string): Promise<OrderRow | null> {
  return queryOne<OrderRow>("select * from orders where stripe_session_id = ?", [sessionId]);
}

export async function getOrderByPaymentIntent(paymentIntent: string): Promise<OrderRow | null> {
  return queryOne<OrderRow>("select * from orders where stripe_payment_intent = ?", [paymentIntent]);
}

export async function markCheckoutStarted(orderId: string, sessionId: string): Promise<void> {
  await execute("update orders set status = ?, stripe_session_id = ? where id = ?", [
    "checkout",
    sessionId,
    orderId,
  ]);
}

export async function markPaid(
  orderId: string,
  fields: { sessionId: string; paymentIntent: string | null; email: string | null },
): Promise<void> {
  await execute(
    `update orders
     set status = case when status = 'delivered' then status else 'paid' end,
         stripe_session_id = ?,
         stripe_payment_intent = coalesce(?, stripe_payment_intent),
         customer_email = coalesce(?, customer_email),
         paid_at = coalesce(paid_at, ?)
     where id = ? and status != 'refunded'`,
    [fields.sessionId, fields.paymentIntent, fields.email, new Date().toISOString(), orderId],
  );
}

export async function markGenerating(orderId: string): Promise<void> {
  await execute(
    "update orders set status = 'generating', generation_attempts = generation_attempts + 1, generation_error = null where id = ? and status != 'refunded'",
    [orderId],
  );
}

export async function markDelivered(orderId: string, briefJson: string, markdown: string): Promise<void> {
  await execute(
    `update orders
     set status = 'delivered', brief_json = ?, markdown = ?, generation_error = null, delivered_at = ?
     where id = ? and status != 'refunded'`,
    [briefJson, markdown, new Date().toISOString(), orderId],
  );
}

export async function markGenerationFailed(orderId: string, error: string): Promise<void> {
  await execute(
    "update orders set status = 'failed', generation_error = ? where id = ? and status != 'refunded' and status != 'delivered'",
    [error.slice(0, 500), orderId],
  );
}

export async function markRefunded(orderId: string): Promise<void> {
  await execute(
    "update orders set status = 'refunded', markdown = null, brief_json = null where id = ?",
    [orderId],
  );
}

export async function rememberEvent(eventId: string): Promise<boolean> {
  const existing = await queryOne<{ id: string }>("select id from processed_events where id = ?", [
    eventId,
  ]);
  if (existing) return false;
  await execute("insert into processed_events (id, created_at) values (?, ?)", [
    eventId,
    new Date().toISOString(),
  ]);
  return true;
}

export function orderIntake(order: OrderRow): Intake {
  return parseIntake(JSON.parse(order.intake_json));
}
