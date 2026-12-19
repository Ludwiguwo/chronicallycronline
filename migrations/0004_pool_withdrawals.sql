-- Withdrawal can arrive before an earlier upload, or its retry. Keep only
-- recent key digests, including for submissions that have not arrived.
CREATE TABLE IF NOT EXISTS grind_pool_withdrawn (
  receipt TEXT PRIMARY KEY NOT NULL
);

-- A single write retires the receipt and deletes any active observation.
-- Rowids are assigned in order. Only new digests advance this window.
CREATE TRIGGER IF NOT EXISTS grind_pool_remove
AFTER INSERT ON grind_pool_withdrawn
BEGIN
  DELETE FROM grind_pool WHERE receipt = NEW.receipt;
  DELETE FROM grind_pool_withdrawn WHERE rowid <= NEW.rowid - 4096;
END;

CREATE TRIGGER IF NOT EXISTS grind_pool_decline_withdrawn
BEFORE INSERT ON grind_pool
WHEN EXISTS (SELECT 1 FROM grind_pool_withdrawn WHERE receipt = NEW.receipt)
BEGIN
  SELECT RAISE(IGNORE);
END;
