import { randomBytes } from "node:crypto";
import { execute, queryOne } from "./db";

export async function getDownloadTokenSecret(): Promise<string> {
  const fromEnv = process.env.DOWNLOAD_TOKEN_SECRET?.trim();
  if (fromEnv) return fromEnv;

  const existing = await queryOne<{ value: string }>("select value from app_kv where key = ?", [
    "DOWNLOAD_TOKEN_SECRET",
  ]);
  if (existing?.value) return existing.value;

  const generated = randomBytes(32).toString("hex");
  await execute("insert into app_kv (key, value) values (?, ?) on conflict(key) do nothing", [
    "DOWNLOAD_TOKEN_SECRET",
    generated,
  ]);
  const stored = await queryOne<{ value: string }>("select value from app_kv where key = ?", [
    "DOWNLOAD_TOKEN_SECRET",
  ]);
  return stored?.value || generated;
}
