# BidNiche RFP Brief

Single-use web app that turns a project intake into a bidder-ready RFP brief.

## What it does

1. Collects project title, goal, scope and requirements, budget range, target deadline, and constraints.
2. Shows a free, deterministic **Scope & Overview** preview assembled from that intake. Unpaid visitors never trigger a paid AI call.
3. Charges **US$12** once through Stripe Checkout.
4. After server-side payment verification, runs one structured AI call and serves a PDF plus Markdown download.

There is no account system, vendor roster, or marketplace.

## Local run

```bash
cd packaged
npm install
npm test
npm run dev
```

The app listens on `http://127.0.0.1:43123`.

Without `DATABASE_URL` or `TURSO_DATABASE_URL`, orders are stored in local SQLite at `data/bidniche.db`.

## Environment

| Name | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Live or test Stripe secret used to create and verify Checkout Sessions |
| `STRIPE_PRICE_ID` | Optional. Defaults to `price_1UsHAdJX7P4FcFtYUPjt3oJP` |
| `STRIPE_WEBHOOK_SECRET` | Optional. Enables signed webhook fulfillment and refund revocation |
| `GEMINI_API_KEY` | Gemini API key used only after verified payment. Calls `gemini-2.5-flash` through Gemini's OpenAI-compatible endpoint |
| `AI_API_KEY` | Optional fallback OpenAI-compatible key, used only when `GEMINI_API_KEY` is unset |
| `AI_BASE_URL` | Optional. Defaults to Gemini's OpenAI-compatible URL when `GEMINI_API_KEY` is set, otherwise `https://api.openai.com/v1` |
| `AI_MODEL` | Optional. Defaults to `gemini-2.5-flash` when `GEMINI_API_KEY` is set, otherwise `gpt-4o-mini` |
| `DOWNLOAD_TOKEN_SECRET` | Optional. Generated and stored if unset |
| `APP_BASE_URL` | Optional. Success and cancel URLs otherwise use the incoming request host |
| `DATABASE_URL` | Postgres connection string |
| `TURSO_DATABASE_URL` | Turso database URL, used before Postgres when set |
| `TURSO_AUTH_TOKEN` | Turso auth token |
| `RESEND_API_KEY` | Optional. Emails the success-page link after delivery |
| `RESEND_WEBHOOK_SECRET` | Optional. Verifies Resend webhook HMAC signatures |

Digital downloads are non-refundable once delivered, except in cases of technical error or duplicate charge—email gwen@evecount.com and we'll make it right.
