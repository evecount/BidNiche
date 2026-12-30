import { verifyResendSignature } from "@/lib/email";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) return jsonError("Resend webhook secret is not configured.", 503);

  const payload = await request.text();
  const id = request.headers.get("svix-id") || "";
  const timestamp = request.headers.get("svix-timestamp") || "";
  const signature = request.headers.get("svix-signature") || "";
  if (!id || !timestamp || !signature) {
    return jsonError("Missing Resend signature headers.", 400);
  }
  const ok = verifyResendSignature({ payload, id, timestamp, signatureHeader: signature, secret });
  if (!ok) return jsonError("Invalid Resend signature.", 400);
  return Response.json({ received: true });
}
