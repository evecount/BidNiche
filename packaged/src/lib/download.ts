import { briefToPdf } from "./pdf";
import { getOrder } from "./orders";
import { briefFromOrder } from "./fulfill";
import { orderIntake } from "./orders";
import { verifyDownloadToken } from "./tokens";
import { getStripeGateway, assertPaidSession } from "./stripe";

export async function loadPaidDownload(token: string, format: "pdf" | "md") {
  const parsed = await verifyDownloadToken(token);
  if (!parsed) {
    throw Object.assign(new Error("Invalid download token."), { status: 403 });
  }
  const order = await getOrder(parsed.orderId);
  if (!order || order.status === "refunded") {
    throw Object.assign(new Error("Download is no longer available."), { status: 403 });
  }
  if (order.stripe_session_id !== parsed.sessionId) {
    throw Object.assign(new Error("Download token does not match this order."), { status: 403 });
  }
  const session = await getStripeGateway().retrieveCheckoutSession(parsed.sessionId);
  assertPaidSession(session, order.id);
  if (order.status !== "delivered" || !order.markdown) {
    throw Object.assign(new Error("The brief is not ready yet."), { status: 409 });
  }

  const intake = orderIntake(order);
  const filenameBase = intake.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "rfp-brief";

  if (format === "md") {
    return {
      body: Buffer.from(order.markdown, "utf8"),
      contentType: "text/markdown; charset=utf-8",
      filename: `${filenameBase}.md`,
    };
  }

  const brief = briefFromOrder(order);
  if (!brief) {
    throw Object.assign(new Error("The brief is not ready yet."), { status: 409 });
  }
  const pdf = await briefToPdf(intake, brief);
  return {
    body: pdf,
    contentType: "application/pdf",
    filename: `${filenameBase}.pdf`,
  };
}
