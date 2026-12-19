import type { Listing, MarketVolume } from '../shared/market.js';
import type { RegionCode } from '../shared/types.js';

const hour = 3600000;
const windowHours = 14 * 24;
// Mirrors migrations/0003_market.sql for local SQLite.
const schema = `
CREATE TABLE IF NOT EXISTS market_volume (
  region TEXT NOT NULL, item INTEGER NOT NULL, sid INTEGER NOT NULL,
  hour INTEGER NOT NULL, observed INTEGER NOT NULL, trades INTEGER NOT NULL,
  PRIMARY KEY (region, item, sid, hour)
);
CREATE INDEX IF NOT EXISTS market_volume_age ON market_volume (hour);
`;
const prune = 'DELETE FROM market_volume WHERE rowid IN (SELECT rowid FROM market_volume WHERE hour < ? ORDER BY hour LIMIT 100)';
const save = 'INSERT OR IGNORE INTO market_volume (region,item,sid,hour,observed,trades) VALUES (?,?,?,?,?,?)';
const read = 'SELECT observed,trades FROM market_volume WHERE region=? AND item=? AND sid=? AND hour>=? AND observed<? ORDER BY hour DESC LIMIT 336';
// The outfit tracker stores Unix seconds and tracks unenhanced sets only.
// A regional row here is itself evidence of tracker membership.
const tracked = `SELECT recorded_at * 1000 AS observed, total_trades AS trades
  FROM item_snapshots WHERE region=? AND item_id=? AND recorded_at>=? AND recorded_at<?
  ORDER BY recorded_at DESC LIMIT 336`;
type Param = number | string;
type Sample = { observed: number; trades: number };
export type VolumeStore = (region: RegionCode, listing: Listing, now: number, single?: boolean) => Promise<MarketVolume>;

function store(run: (sql: string, ...args: Param[]) => unknown,
  all: (sql: string, ...args: Param[]) => Promise<Sample[]>): VolumeStore {
  return async (region, listing, now, single) => {
    const key = [region, listing.id, listing.sid];
    const bucket = Math.floor(now / hour);
    const start = bucket - windowHours;
    await run(prune, start);
    // Keep the first observation of each hour. Include today's fresh reading
    // directly so the current delta is available even inside the same hour.
    await run(save, ...key, bucket, now, listing.totalTrades);
    const samples = await all(read, ...key, start, now);
    let first = now;
    let oldest = listing.totalTrades;
    let count = 1;
    for (const sample of samples) {
      // A falling counter breaks comparability with earlier observations.
      if (sample.trades > oldest || now - sample.observed > windowHours * hour) break;
      first = sample.observed;
      oldest = sample.trades;
      count++;
    }
    if (single && listing.sid === 0 && listing.minEnhance === 0 && listing.maxEnhance === 0 && now - first < 6 * hour) {
      // Only extend the baseline if every count remains comparable.
      const outfits = await all(tracked, region, listing.id, Math.ceil((now - windowHours * hour) / 1000),
        Math.floor(first / 1000)).catch(() => []);
      const before = first;
      for (const sample of outfits) {
        if (sample.trades > oldest || sample.trades < 0 || count >= 337) break;
        first = sample.observed;
        oldest = sample.trades;
        count++;
      }
      if (before !== first) return { first, count, trades: listing.totalTrades - oldest, outfits:true };
    }
    return { first, count, trades: listing.totalTrades - oldest };
  };
}

export function sqliteVolume(db: {
  exec(sql: string): unknown;
  prepare(sql: string): { run(...params: Param[]): unknown; all(...params: Param[]): unknown[] };
}) {
  db.exec(schema);
  return store((sql, ...args) => db.prepare(sql).run(...args),
    async (sql, ...args) => db.prepare(sql).all(...args) as Sample[]);
}

export function d1Volume(db: {
  prepare(sql: string): { bind(...params: Param[]): { run(): Promise<unknown>; all(): Promise<{ results: unknown[] }> } };
}) {
  return store((sql, ...args) => db.prepare(sql).bind(...args).run(),
    async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results as Sample[]);
}
