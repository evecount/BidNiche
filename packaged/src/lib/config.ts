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

export function aiBaseUrl(): string {
  return (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
}

export function aiModel(): string {
  return process.env.AI_MODEL?.trim() || "gpt-4o-mini";
}
