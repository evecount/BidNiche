import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { POST as previewPost } from "../src/app/api/preview/route";
import { POST as checkoutPost } from "../src/app/api/checkout/route";
import { GET as fulfillGet } from "../src/app/api/fulfill/route";
import { POST as retryPost } from "../src/app/api/retry/route";
import { GET as downloadGet } from "../src/app/api/download/route";
import { POST as stripeWebhook } from "../src/app/api/webhooks/stripe/route";
import { generateBrief, setAiCaller } from "../src/lib/ai";
import { briefToMarkdown } from "../src/lib/brief";
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_OPENAI_BASE_URL,
  REFUND_COPY,
  resolveAiConfig,
} from "../src/lib/config";
import { getOrder } from "../src/lib/orders";
import { briefToPdf } from "../src/lib/pdf";
import { setStripeGateway } from "../src/lib/stripe";
import { checkoutReturnUrls } from "../src/lib/urls";
import {
  installAiStub,
  installStripeStub,
  jsonRequest,
  prepareTestEnv,
  sampleBrief,
  sampleIntake,
  stubPaidSession,
} from "./helpers";

describe("BidNiche packaged app", () => {
  beforeEach(() => {
    prepareTestEnv();
  });

  afterEach(() => {
    setAiCaller(null);
    setStripeGateway(null);
  });

  it("builds a deterministic free preview without calling AI", async () => {
    const ai = installAiStub();
    const response = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    assert.equal(response.status, 200);
    const data = (await response.json()) as { orderId: string; preview: { markdown: string; overview: string } };
    assert.match(data.orderId, /^ord_[a-f0-9]{24}$/);
    assert.match(data.preview.markdown, /## Scope & Overview/);
    assert.match(data.preview.overview, /formatted restatement, not an AI analysis/);
    assert.equal(ai.calls, 0);
  });

  it("rejects intake that exceeds field caps", async () => {
    const response = await previewPost(
      jsonRequest("http://127.0.0.1:43123/api/preview", {
        ...sampleIntake,
        title: "x".repeat(200),
      }),
    );
    assert.equal(response.status, 400);
  });

  it("creates Checkout with a server-side price and orderId metadata only", async () => {
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    const created: { payload?: { mode?: string; price?: string; metadata?: Record<string, string> } } = {};
    installStripeStub(stubPaidSession(), created);

    const response = await checkoutPost(
      jsonRequest("http://127.0.0.1:43123/api/checkout", { orderId, price: "price_attacker" }),
    );
    assert.equal(response.status, 200);
    const data = (await response.json()) as { url: string };
    assert.equal(data.url, "https://checkout.stripe.test/pay");
    assert.equal(created.payload?.mode, "payment");
    assert.equal(created.payload?.price, "price_1UsHAdJX7P4FcFtYUPjt3oJP");
    assert.deepEqual(created.payload?.metadata, { orderId });
  });

  it("derives success and cancel URLs from forwarded request headers", () => {
    const request = new Request("http://internal:3000/api/checkout", {
      headers: {
        host: "internal:3000",
        "x-forwarded-proto": "https",
        "x-forwarded-host": "briefs.example.com",
      },
    });
    const urls = checkoutReturnUrls(request);
    assert.equal(urls.successUrl, "https://briefs.example.com/success?session_id={CHECKOUT_SESSION_ID}");
    assert.equal(urls.cancelUrl, "https://briefs.example.com/?canceled=1");
  });

  it("never generates a brief for an unpaid session", async () => {
    const ai = installAiStub();
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    installStripeStub(
      stubPaidSession({
        payment_status: "unpaid",
        metadata: { orderId },
      }),
    );
    const response = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    assert.equal(response.status, 402);
    assert.equal(ai.calls, 0);
  });

  it("rejects a paid session with the wrong amount or currency", async () => {
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    installStripeStub(stubPaidSession({ amount_total: 500, metadata: { orderId } }));
    const amount = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    assert.equal(amount.status, 402);

    installStripeStub(stubPaidSession({ currency: "eur", metadata: { orderId } }));
    const currency = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    assert.equal(currency.status, 402);
  });

  it("fulfills a verified payment once and serves PDF plus Markdown", async () => {
    const ai = installAiStub();
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    const session = stubPaidSession({ metadata: { orderId } });
    installStripeStub(session);
    await checkoutPost(jsonRequest("http://127.0.0.1:43123/api/checkout", { orderId }));

    const first = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    assert.equal(first.status, 200);
    const delivered = (await first.json()) as { status: string; markdown: string; downloadToken: string };
    assert.equal(delivered.status, "delivered");
    assert.match(delivered.markdown, /## Background/);
    assert.match(delivered.markdown, /## Questions for bidders/);
    assert.equal(ai.calls, 1);

    const second = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    const again = (await second.json()) as { status: string };
    assert.equal(again.status, "delivered");
    assert.equal(ai.calls, 1);

    const pdf = await downloadGet(
      new Request(
        `http://127.0.0.1:43123/api/download?format=pdf&token=${encodeURIComponent(delivered.downloadToken)}`,
      ),
    );
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    const pdfBytes = Buffer.from(await pdf.arrayBuffer());
    assert.equal(pdfBytes.subarray(0, 4).toString(), "%PDF");

    const md = await downloadGet(
      new Request(
        `http://127.0.0.1:43123/api/download?format=md&token=${encodeURIComponent(delivered.downloadToken)}`,
      ),
    );
    assert.equal(md.status, 200);
    assert.match(await md.text(), /Clinic intake portal/);
  });

  it("lets a paid buyer retry after generation failure without a new charge", async () => {
    let attempts = 0;
    installAiStub(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary AI outage");
      return sampleBrief;
    });
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    installStripeStub(stubPaidSession({ metadata: { orderId } }));
    await checkoutPost(jsonRequest("http://127.0.0.1:43123/api/checkout", { orderId }));

    const failed = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    const failedBody = (await failed.json()) as { status: string; retryable: boolean };
    assert.equal(failedBody.status, "failed");
    assert.equal(failedBody.retryable, true);

    const retried = await retryPost(
      jsonRequest("http://127.0.0.1:43123/api/retry", { sessionId: "cs_test_stub_paid" }),
    );
    const retriedBody = (await retried.json()) as { status: string; markdown: string };
    assert.equal(retriedBody.status, "delivered");
    assert.match(retriedBody.markdown, /## Scope/);
    assert.equal(attempts, 2);
  });

  it("revokes downloads after a refund webhook", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
    installAiStub();
    const preview = await previewPost(jsonRequest("http://127.0.0.1:43123/api/preview", sampleIntake));
    const { orderId } = (await preview.json()) as { orderId: string };
    installStripeStub(stubPaidSession({ metadata: { orderId } }));
    await checkoutPost(jsonRequest("http://127.0.0.1:43123/api/checkout", { orderId }));
    const fulfilled = await fulfillGet(
      new Request("http://127.0.0.1:43123/api/fulfill?session_id=cs_test_stub_paid"),
    );
    const delivered = (await fulfilled.json()) as { downloadToken: string };

    const refund = await stripeWebhook(
      new Request("http://127.0.0.1:43123/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify({
          id: "evt_refund_1",
          type: "charge.refunded",
          data: { object: { payment_intent: "pi_test_123" } },
        }),
      }),
    );
    assert.equal(refund.status, 200);
    const order = await getOrder(orderId);
    assert.equal(order?.status, "refunded");

    const download = await downloadGet(
      new Request(
        `http://127.0.0.1:43123/api/download?format=md&token=${encodeURIComponent(delivered.downloadToken)}`,
      ),
    );
    assert.equal(download.status, 403);
  });

  it("writes a PDF that contains the required brief sections", async () => {
    const pdf = await briefToPdf(sampleIntake, sampleBrief);
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    const markdown = briefToMarkdown(sampleIntake, sampleBrief);
    for (const heading of [
      "Background",
      "Scope",
      "Deliverables",
      "Timeline",
      "Budget guidance",
      "Evaluation criteria",
      "Risks",
      "Questions for bidders",
    ]) {
      assert.match(markdown, new RegExp(heading));
    }
  });

  it("prefers GEMINI_API_KEY and defaults to Gemini 2.5 Flash", () => {
    process.env.GEMINI_API_KEY = "gemini-test-key";
    process.env.AI_API_KEY = "openai-fallback-key";
    const config = resolveAiConfig();
    assert.equal(config.provider, "gemini");
    assert.equal(config.apiKey, "gemini-test-key");
    assert.equal(config.baseUrl, GEMINI_OPENAI_BASE_URL);
    assert.equal(config.model, DEFAULT_GEMINI_MODEL);
  });

  it("falls back to AI_API_KEY when GEMINI_API_KEY is unset", () => {
    process.env.AI_API_KEY = "openai-fallback-key";
    const config = resolveAiConfig();
    assert.equal(config.provider, "openai-compatible");
    assert.equal(config.apiKey, "openai-fallback-key");
    assert.equal(config.model, "gpt-4o-mini");
  });

  it("calls Gemini's OpenAI-compatible endpoint with a stubbed response", async () => {
    process.env.GEMINI_API_KEY = "gemini-test-key";
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; auth: string | null; body: { model?: string } }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        auth: headers.get("Authorization"),
        body: JSON.parse(String(init?.body || "{}")) as { model?: string },
      });
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(sampleBrief) } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;

    try {
      const brief = await generateBrief(sampleIntake);
      assert.equal(brief.background, sampleBrief.background);
      assert.equal(calls.length, 1);
      assert.equal(calls[0]?.url, `${GEMINI_OPENAI_BASE_URL}/chat/completions`);
      assert.equal(calls[0]?.auth, "Bearer gemini-test-key");
      assert.equal(calls[0]?.body.model, "gemini-2.5-flash");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("keeps refund copy and removes unsupported marketplace claims from the packaged app", () => {
    const root = join(process.cwd());
    const files = walk(root).filter(
      (file) => /\.(ts|tsx|md|css)$/.test(file) && !file.includes("node_modules") && !file.includes("/tests/"),
    );
    const blob = files.map((file) => readFileSync(file, "utf8")).join("\n");
    assert.match(blob, new RegExp(REFUND_COPY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    for (const banned of [
      "vetted roster",
      "vendor matching",
      "complexity score",
      "Firebase",
      "RFP auction",
      "mock data",
    ]) {
      assert.equal(blob.toLowerCase().includes(banned.toLowerCase()), false, banned);
    }
  });
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "data") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}
