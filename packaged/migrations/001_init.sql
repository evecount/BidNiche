CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  intake_json TEXT NOT NULL,
  preview_markdown TEXT NOT NULL,
  status TEXT NOT NULL,
  stripe_session_id TEXT,
  stripe_payment_intent TEXT,
  customer_email TEXT,
  brief_json TEXT,
  markdown TEXT,
  generation_error TEXT,
  generation_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  delivered_at TEXT
);

CREATE INDEX IF NOT EXISTS orders_session_idx ON orders (stripe_session_id);
CREATE INDEX IF NOT EXISTS orders_payment_intent_idx ON orders (stripe_payment_intent);

CREATE TABLE IF NOT EXISTS processed_events (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
