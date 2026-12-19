CREATE TABLE IF NOT EXISTS market_volume (
  region TEXT NOT NULL, item INTEGER NOT NULL, sid INTEGER NOT NULL,
  hour INTEGER NOT NULL, observed INTEGER NOT NULL, trades INTEGER NOT NULL,
  PRIMARY KEY (region, item, sid, hour)
);
CREATE INDEX IF NOT EXISTS market_volume_age ON market_volume (hour);
