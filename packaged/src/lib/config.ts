export const PRODUCT_NAME = "BidNiche";
export const PRICE_CENTS = 1200;
export const CURRENCY = "usd";
export const DEFAULT_STRIPE_PRICE_ID = "price_1UsHAdJX7P4FcFtYUPjt3oJP";
export const STRIPE_PRODUCT_ID = "prod_Vu5Lu6QmBxZxDH";
export const SUPPORT_EMAIL = "gwen@evecount.com";
export const REFUND_COPY =
  "Digital downloads are non-refundable once delivered, except in cases of technical error or duplicate charge—email gwen@evecount.com and we'll make it right.";

export const INTAKE_LIMITS = {
  title: 120,
  goal: 600,
  scope: 4000,
  budgetRange: 80,
  deadline: 80,
  constraints: 1200,
} as const;

export const AI_LIMITS = {
  maxInputChars: 7000,
  maxOutputTokens: 2200,
  timeoutMs: 45_000,
  maxFieldChars: 1800,
  maxListItems: 12,
  maxListItemChars: 400,
} as const;

export function stripePriceId(): string {
  return process.env.STRIPE_PRICE_ID?.trim() || DEFAULT_STRIPE_PRICE_ID;
}

export const GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export type AiRuntimeConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  provider: "gemini" | "openai-compatible";
};

export function resolveAiConfig(): AiRuntimeConfig {
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const fallbackKey = process.env.AI_API_KEY?.trim() || "";
  const apiKey = geminiKey || fallbackKey;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const usingGemini = geminiKey !== "";
  const baseUrl = (
    process.env.AI_BASE_URL?.trim() ||
    (usingGemini ? GEMINI_OPENAI_BASE_URL : DEFAULT_OPENAI_BASE_URL)
  ).replace(/\/$/, "");
  const model =
    process.env.AI_MODEL?.trim() || (usingGemini ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL);

  return {
    apiKey,
    baseUrl,
    model,
    provider: usingGemini ? "gemini" : "openai-compatible",
  };
}

export function aiBaseUrl(): string {
  return resolveAiConfig().baseUrl;
}

export function aiModel(): string {
  return resolveAiConfig().model;
}
