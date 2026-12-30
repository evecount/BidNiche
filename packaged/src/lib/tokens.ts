import { createHmac, timingSafeEqual } from "node:crypto";
import { getDownloadTokenSecret } from "./secrets";

export async function signDownloadToken(orderId: string, sessionId: string): Promise<string> {
  const secret = await getDownloadTokenSecret();
  const payload = `${orderId}.${sessionId}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export async function verifyDownloadToken(
  token: string,
): Promise<{ orderId: string; sessionId: string } | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [orderId, sessionId, sig] = parts;
  if (!orderId || !sessionId || !sig) return null;
  const secret = await getDownloadTokenSecret();
  const expected = createHmac("sha256", secret).update(`${orderId}.${sessionId}`).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { orderId, sessionId };
}
