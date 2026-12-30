import Stripe from "stripe";
import { CURRENCY, PRICE_CENTS, stripePriceId } from "./config";
import { randomLetters } from "./ids";
import { checkoutReturnUrls } from "./urls";

export type CheckoutSessionLike = {
  id: string;
  payment_status: string | null;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
  customer_details?: { email?: string | null } | null;
  customer_email?: string | null;
  payment_intent?: string | { id: string } | null;
  url?: string | null;
};

export type StripeGateway = {
  createCheckoutSession: (input: {
    orderId: string;
    request: Request;
  }) => Promise<{ id: string; url: string }>;
  retrieveCheckoutSession: (sessionId: string) => Promise<CheckoutSessionLike>;
  constructEvent: (payload: string, signature: string, secret: string) => Stripe.Event;
};

let gatewayOverride: StripeGateway | null = null;

export function setStripeGateway(gateway: StripeGateway | null): void {
  gatewayOverride = gateway;
}

function stripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(key, { apiVersion: "2026-12-16.endive" });
}

export function getStripeGateway(): StripeGateway {
  if (gatewayOverride) return gatewayOverride;
  return {
    async createCheckoutSession({ orderId, request }) {
      const stripe = stripeClient();
      const { successUrl, cancelUrl } = checkoutReturnUrls(request);
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: stripePriceId(), quantity: 1 }],
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: { orderId },
        integration_identifier: `bidniche_checkout_${randomLetters(8)}`,
      });
      if (!session.url) throw new Error("Stripe did not return a Checkout URL");
      return { id: session.id, url: session.url };
    },
    async retrieveCheckoutSession(sessionId: string) {
      const stripe = stripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      return session as unknown as CheckoutSessionLike;
    },
    constructEvent(payload, signature, secret) {
      return stripeClient().webhooks.constructEvent(payload, signature, secret);
    },
  };
}

export function paymentIntentId(session: CheckoutSessionLike): string | null {
  if (!session.payment_intent) return null;
  return typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent.id;
}

export function sessionEmail(session: CheckoutSessionLike): string | null {
  return session.customer_details?.email || session.customer_email || null;
}

export function assertPaidSession(session: CheckoutSessionLike, orderId: string): void {
  if (session.payment_status !== "paid") {
    throw Object.assign(new Error("Payment is not complete."), { status: 402 });
  }
  if (session.amount_total !== PRICE_CENTS) {
    throw Object.assign(new Error("Payment amount does not match this product."), { status: 402 });
  }
  if ((session.currency || "").toLowerCase() !== CURRENCY) {
    throw Object.assign(new Error("Payment currency does not match this product."), { status: 402 });
  }
  if (session.metadata?.orderId !== orderId) {
    throw Object.assign(new Error("Checkout session does not match this order."), { status: 403 });
  }
}
