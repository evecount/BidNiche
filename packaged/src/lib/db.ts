import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient, type Client } from "@libsql/client";
import pg from "pg";

export type SqlValue = string | number | null;

type QueryResult<T> = T[];

type DbClient = {
  query: <T>(sql: string, params?: SqlValue[]) => Promise<QueryResult<T>>;
  exec: (sql: string) => Promise<void>;
};

const cache = globalThis as unknown as {
  bidnicheDb?: Promise<DbClient>;
};

function toPg(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
}

function sqlitePath(): string {
  return process.env.SQLITE_PATH?.trim() || join(process.cwd(), "data", "bidniche.db");
}

async function applyMigrations(client: DbClient): Promise<void> {
  await client.exec(
    "create table if not exists schema_migrations (name text primary key, applied_at text)",
  );
  const done = new Set(
    (await client.query<{ name: string }>("select name from schema_migrations")).map((row) => row.name),
  );
  const dir = join(process.cwd(), "migrations");
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(join(dir, file), "utf8");
    await client.exec(sql);
    await client.query("insert into schema_migrations (name, applied_at) values (?, ?)", [
      file,
      new Date().toISOString(),
    ]);
  }
}

function sqliteClient(path: string): DbClient {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new DatabaseSync(path);
  db.exec("pragma journal_mode = WAL");
  db.exec("pragma foreign_keys = ON");
  return {
    async query<T>(sql: string, params: SqlValue[] = []) {
      const stmt = db.prepare(sql);
      const rows = stmt.all(...params) as T[];
      return rows;
    },
    async exec(sql: string) {
      db.exec(sql);
    },
  };
}

function tursoClient(url: string): DbClient {
  const client: Client = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined,
  });
  return {
    async query<T>(sql: string, params: SqlValue[] = []) {
      const result = await client.execute({ sql, args: params });
      return result.rows as unknown as T[];
    },
    async exec(sql: string) {
      await client.executeMultiple(sql);
    },
  };
}

function postgresClient(url: string): DbClient {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  return {
    async query<T>(sql: string, params: SqlValue[] = []) {
      const result = await pool.query(toPg(sql), params);
      return result.rows as T[];
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
  };
}

async function startDb(): Promise<DbClient> {
  const turso = process.env.TURSO_DATABASE_URL?.trim() ?? "";
  const postgres = process.env.DATABASE_URL?.trim() ?? "";
  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";

  let client: DbClient;
  if (turso) {
    client = tursoClient(turso);
  } else if (postgres) {
    client = postgresClient(postgres);
  } else {
    if (published) {
      throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
    }
    client = sqliteClient(sqlitePath());
  }

  await applyMigrations(client);
  return client;
}

export async function getDb(): Promise<DbClient> {
  cache.bidnicheDb ??= startDb().catch((error: unknown) => {
    cache.bidnicheDb = undefined;
    throw error;
  });
  return cache.bidnicheDb;
}

export async function query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
  return (await getDb()).query<T>(sql, params);
}

export async function queryOne<T>(sql: string, params: SqlValue[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: SqlValue[] = []): Promise<void> {
  await query(sql, params);
}

export function resetDbCache(): void {
  cache.bidnicheDb = undefined;
}

export type OrderRow = {
  id: string;
  intake_json: string;
  preview_markdown: string;
  status: string;
  stripe_session_id: string | null;
  stripe_payment_intent: string | null;
  customer_email: string | null;
  brief_json: string | null;
  markdown: string | null;
  generation_error: string | null;
  generation_attempts: number;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
};
