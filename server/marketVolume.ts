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
const prune = 'DELETE FROM market_volume WHERE rowid IN (SELECT rowid FROM market_volume WHERE hour < ? ORDER BY hour LIMIT ?)';
const save = 'INSERT OR IGNORE INTO market_volume (region,item,sid,hour,observed,trades) VALUES ';
const read = 'SELECT observed,trades FROM market_volume WHERE region=? AND item=? AND sid=? AND hour>=? AND observed<? ORDER BY hour DESC LIMIT 336';
type Pair = Pick<Listing, 'id' | 'sid'>;
type Recent = Pair & { region: RegionCode; observed: number };
type Param = number | string;
type Sample = { observed: number; trades: number };
export type VolumeStore = (region: RegionCode, listing: Listing, now: number) => Promise<MarketVolume>;

function store(run: (sql: string, ...args: Param[]) => unknown,
  all: (sql: string, ...args: Param[]) => Promise<unknown[]>) {
  const observe: VolumeStore = async (region, listing, now) => {
    const key = [region, listing.id, listing.sid];
    const bucket = Math.floor(now / hour);
    const start = bucket - windowHours;
    await run(prune, start, 100);
    // Keep the first observation of each hour. Include today's fresh reading
    // directly so the current delta is available even inside the same hour.
    await run(save + '(?,?,?,?,?,?)', ...key, bucket, now, listing.totalTrades);
    const samples = await all(read, ...key, start, now) as Sample[];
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
    return { first, count, trades: listing.totalTrades - oldest };
  };

  // A single indexed pass across the newest observations bounds the read
  // even when a region has no recent visitors. No player data is stored.
  async function recent(region: RegionCode, now: number) {
    const rows = await all(`SELECT region,item AS id,sid,observed FROM market_volume
      WHERE hour>=? ORDER BY hour DESC, rowid DESC LIMIT 1024`, Math.floor(now / hour) - 24) as Recent[];
    const latest = new Map<string, Recent>();
    for (const row of rows) {
      const key = row.id + '/' + row.sid;
      if (row.region === region && !latest.has(key)) latest.set(key, row);
    }
    // Rotate away from the last batch. Repeated readings must never earn
    // extra positions or move an item to the head of the queue.
    return [...latest.values()].sort((a,b) => a.observed - b.observed || a.id - b.id || a.sid - b.sid);
  }

  async function recordBatch(region: RegionCode, listings: Listing[], now: number) {
    const bucket = Math.floor(now / hour);
    const rows = listings.slice(0, 16);
    if (!rows.length) return;
    const values = rows.map(() => '(?,?,?,?,?,?)').join(',');
    await run(save + values, ...rows.flatMap(row =>
      [region, row.id, row.sid, bucket, now, row.totalTrades]));
    await run(prune, bucket - windowHours, 16);
  }

  return Object.assign(observe, { recent, recordBatch });
}

export function sqliteVolume(db: {
  exec(sql: string): unknown;
  prepare(sql: string): { run(...params: Param[]): unknown; all(...params: Param[]): unknown[] };
}) {
  db.exec(schema);
  return store((sql, ...args) => db.prepare(sql).run(...args),
    async (sql, ...args) => db.prepare(sql).all(...args));
}

export function d1Volume(db: {
  prepare(sql: string): { bind(...params: Param[]): { run(): Promise<unknown>; all(): Promise<{ results: unknown[] }> } };
}) {
  return store((sql, ...args) => db.prepare(sql).bind(...args).run(),
    async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results);
}
