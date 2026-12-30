import { createHmac, timingSafeEqual } from "node:crypto";
import { PRODUCT_NAME, SUPPORT_EMAIL } from "./config";

export async function sendDeliveryEmail(input: {
  to: string;
  title: string;
  downloadPageUrl: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return;

  const from = process.env.RESEND_FROM?.trim() || `${PRODUCT_NAME} <briefs@evecount.com>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: `Your ${PRODUCT_NAME} RFP brief: ${input.title}`,
      text: [
        `Your bidder-ready RFP brief for "${input.title}" is ready.`,
        "",
        `Open your downloads: ${input.downloadPageUrl}`,
        "",
        `Questions: ${SUPPORT_EMAIL}`,
      ].join("\n"),
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend delivery failed with status ${response.status}`);
  }
}

export function verifyResendSignature(input: {
  payload: string;
  id: string;
  timestamp: string;
  signatureHeader: string;
  secret: string;
}): boolean {
  const secret = input.secret.startsWith("whsec_")
    ? Buffer.from(input.secret.slice(6), "base64")
    : Buffer.from(input.secret);
  const signed = `${input.id}.${input.timestamp}.${input.payload}`;
  const expected = createHmac("sha256", secret).update(signed).digest("base64");
  const candidates = input.signatureHeader.split(" ").map((part) => part.replace(/^v1,/, ""));
  return candidates.some((candidate) => {
    const a = Buffer.from(candidate);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}
