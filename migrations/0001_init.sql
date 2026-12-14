-- BDOcRONS Cloudflare D1 Schema (Serverless SQLite)
-- Designed for minimal D1 row reads/writes while tracking full 24h/7d live sales velocity.

CREATE TABLE IF NOT EXISTS region_chunks (
  region TEXT NOT NULL,
  chunk_key TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  item_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (region, chunk_key)
);

CREATE TABLE IF NOT EXISTS trade_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  region TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  sub_category INTEGER NOT NULL,
  base_price INTEGER NOT NULL,
  delta_trades INTEGER NOT NULL,
  total_trades INTEGER NOT NULL,
  price INTEGER NOT NULL,
  max_price_buyers INTEGER,
  last_sold_time INTEGER,
  detected_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trade_events_region_time
  ON trade_events (region, detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_trade_events_region_item_time
  ON trade_events (region, item_id, detected_at DESC);

CREATE TABLE IF NOT EXISTS item_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  region TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  recorded_at INTEGER NOT NULL,
  total_trades INTEGER NOT NULL,
  current_stock INTEGER NOT NULL,
  max_price_buyers INTEGER,
  total_buyers INTEGER,
  price_max INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_snapshots_region_item_time
  ON item_snapshots (region, item_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_snapshots_time
  ON item_snapshots (recorded_at);

CREATE TABLE IF NOT EXISTS region_syncs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  region TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  items_total INTEGER NOT NULL DEFAULT 0,
  items_enriched INTEGER NOT NULL DEFAULT 0,
  trades_detected INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  error TEXT
);

CREATE INDEX IF NOT EXISTS idx_region_syncs_region_time
  ON region_syncs (region, completed_at DESC);

CREATE TABLE IF NOT EXISTS region_locks (
  region TEXT PRIMARY KEY,
  locked_until INTEGER NOT NULL,
  stage TEXT,
  progress INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
