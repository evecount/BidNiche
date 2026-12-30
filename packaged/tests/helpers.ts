import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDbCache } from "../src/lib/db";
import { setAiCaller } from "../src/lib/ai";
import { setStripeGateway, type CheckoutSessionLike, type StripeGateway } from "../src/lib/stripe";
import { resetRateLimits } from "../src/lib/rate-limit";
import type { Brief } from "../src/lib/brief";
import type { Intake } from "../src/lib/intake";

export const sampleIntake: Intake = {
  title: "Clinic intake portal",
  goal: "Replace email intake with a secure patient form",
  scope: "Build a web form, staff inbox, and export to the existing EHR. Include audit logs.",
  budgetRange: "US$18,000-24,000",
  deadline: "10 weeks from kickoff",
  constraints: "Must support English and Spanish. No patient data in third-party analytics.",
};

export const sampleBrief: Brief = {
  background: "The clinic currently collects intake by email and needs a structured replacement.",
  scope: "Deliver a bilingual intake form, staff inbox, EHR export, and audit logs.",
  deliverables: ["Patient intake form", "Staff inbox", "EHR export", "Audit log"],
  timeline: "Discovery in week 1, build through week 8, handoff by week 10.",
  budgetGuidance: "Keep the work inside the stated range and price optional analytics separately.",
  evaluationCriteria: [
    {
      criterion: "Security",
      weight: "30%",
      whatGoodLooksLike: "Clear data handling, access control, and audit logging.",
    },
  ],
  risks: [{ risk: "EHR export mismatch", mitigation: "Confirm the export format during discovery." }],
  questionsForBidders: ["Which EHR export formats have you implemented?"],
};

export function prepareTestEnv(): string {
  const dir = mkdtempSync(join(tmpdir(), "bidniche-"));
  process.env.SQLITE_PATH = join(dir, "test.db");
  process.env.DOWNLOAD_TOKEN_SECRET = "test-download-secret";
  delete process.env.DATABASE_URL;
  delete process.env.TURSO_DATABASE_URL;
  delete process.env.CURSOR_APP_ID;
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.AI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.AI_BASE_URL;
  delete process.env.AI_MODEL;
  delete process.env.RESEND_API_KEY;
  resetDbCache();
  resetRateLimits();
  return dir;
}

export function stubPaidSession(overrides: Partial<CheckoutSessionLike> = {}): CheckoutSessionLike {
  return {
    id: "cs_test_stub_paid",
    payment_status: "paid",
    amount_total: 1200,
    currency: "usd",
    metadata: { orderId: "pending" },
    customer_email: "buyer@example.com",
    payment_intent: "pi_test_123",
    url: "https://checkout.stripe.test/session",
    ...overrides,
  };
}

export function installStripeStub(session: CheckoutSessionLike, created: { payload?: unknown } = {}) {
  const gateway: StripeGateway = {
    async createCheckoutSession({ orderId, request }) {
      const { checkoutReturnUrls } = await import("../src/lib/urls");
      const urls = checkoutReturnUrls(request);
      created.payload = {
        mode: "payment",
        price: process.env.STRIPE_PRICE_ID || "price_1UsHAdJX7P4FcFtYUPjt3oJP",
        metadata: { orderId },
        success_url: urls.successUrl,
        cancel_url: urls.cancelUrl,
      };
      session.metadata = { orderId };
      session.id = session.id || "cs_test_stub_paid";
      return { id: session.id, url: "https://checkout.stripe.test/pay" };
    },
    async retrieveCheckoutSession(sessionId: string) {
      return { ...session, id: sessionId };
    },
    constructEvent(payload: string) {
      return JSON.parse(payload);
    },
  };
  setStripeGateway(gateway);
  return created;
}

export function installAiStub(impl?: (intake: Intake) => Promise<Brief>) {
  let calls = 0;
  setAiCaller(async (intake) => {
    calls += 1;
    if (impl) return impl(intake);
    return sampleBrief;
  });
  return {
    get calls() {
      return calls;
    },
  };
}

export function jsonRequest(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      host: "127.0.0.1:43123",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
