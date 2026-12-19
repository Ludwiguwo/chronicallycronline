-- No identity, timestamps, prices or player text. The receipt is a one-way
-- digest of a random, per-contribution removal key kept by the browser.
CREATE TABLE IF NOT EXISTS grind_pool (
  receipt TEXT PRIMARY KEY NOT NULL,
  region TEXT NOT NULL, spot TEXT NOT NULL,
  minutes INTEGER NOT NULL, rate REAL NOT NULL, amount INTEGER NOT NULL,
  trash INTEGER NOT NULL, items TEXT NOT NULL,
  cohort TEXT, rules INTEGER NOT NULL,
  UNIQUE(rules, region, spot, minutes, rate, amount, trash, items)
);
CREATE INDEX IF NOT EXISTS grind_pool_groups ON grind_pool(region, spot, cohort);

-- A sealed group never acquires new members. After removal it will no
-- longer qualify, even as future groups fill. This avoids publishing two
-- aggregates differing by only one measurement.
CREATE TRIGGER IF NOT EXISTS grind_pool_seal
AFTER INSERT ON grind_pool
WHEN (SELECT COUNT(*) FROM grind_pool
      WHERE region=NEW.region AND spot=NEW.spot AND rules=NEW.rules AND cohort IS NULL) = 5
BEGIN
  UPDATE grind_pool SET cohort = (SELECT lower(hex(randomblob(16))))
  WHERE region=NEW.region AND spot=NEW.spot AND rules=NEW.rules AND cohort IS NULL;
END;

-- Retire whole old batches by insertion order, never by wall clock or
-- identity. An older ruleset is also excluded from every later estimate.
CREATE TRIGGER IF NOT EXISTS grind_pool_rotate
AFTER INSERT ON grind_pool
WHEN (SELECT COUNT(*) FROM grind_pool
      WHERE region=NEW.region AND spot=NEW.spot) > 1000
BEGIN
  DELETE FROM grind_pool WHERE region=NEW.region AND spot=NEW.spot
    AND (rules <> NEW.rules OR cohort = (
      SELECT cohort FROM grind_pool WHERE region=NEW.region AND spot=NEW.spot
        AND cohort IS NOT NULL ORDER BY rowid LIMIT 1
    ));
END;
