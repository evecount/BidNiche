import { randomBytes } from "node:crypto";

export function newOrderId(): string {
  return `ord_${randomBytes(12).toString("hex")}`;
}

export function randomLetters(length = 8): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}
