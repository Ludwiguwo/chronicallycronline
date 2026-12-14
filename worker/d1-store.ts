import type {
  RegionCode,
  SnapshotPoint,
  TradeEvent,
} from '../shared/types.js';
import { classifyOutfit } from '../server/classifier.js';
import type { StoredOutfitRow, TradeDeltas } from '../server/scoring.js';

export interface RegionLockRow {
  region: RegionCode;
  locked_until: number;
  stage: string | null;
  progress: number;
  last_error: string | null;
}

export interface NewTradeEventInput {
  itemId: number;
  itemName: string;
  subCategory: number;
  basePrice: number;
  deltaTrades: number;
  totalTrades: number;
  price: number;
  maxPriceBuyers: number | null;
  lastSoldTime: number | null;
  detectedAt: number;
}

export interface NewSnapshotInput {
  itemId: number;
  recordedAt: number;
  totalTrades: number;
  currentStock: number;
  maxPriceBuyers: number | null;
  totalBuyers: number | null;
  priceMax: number;
}

function chunkKeyForRow(row: StoredOutfitRow): 'premium' | 'classic_event' | 'other' {
  if (/premium/i.test(row.name)) return 'premium';
  if (row.sub_category === 5 || /classic|succession|awakening/i.test(row.name)) {
    return 'classic_event';
  }
  return 'other';
}

export async function getRegionOutfitsD1(
  db: D1Database,
  region: RegionCode,
): Promise<StoredOutfitRow[]> {
  const { results } = await db
    .prepare(
      'SELECT payload_json FROM region_chunks WHERE region = ?',
    )
    .bind(region)
    .all<{ payload_json: string }>();

  const rows: StoredOutfitRow[] = [];
  for (const r of results) {
    try {
      const parsed = JSON.parse(r.payload_json);
      if (Array.isArray(parsed)) {
        for (const item of parsed) rows.push(item as StoredOutfitRow);
      }
    } catch {
      // ignore corrupted chunk
    }
  }
  return rows;
}

export async function saveRegionOutfitsD1(
  db: D1Database,
  region: RegionCode,
  rows: StoredOutfitRow[],
  nowSec: number,
): Promise<void> {
  const buckets: Record<'premium' | 'classic_event' | 'other', StoredOutfitRow[]> = {
    premium: [],
    classic_event: [],
    other: [],
  };

  for (const row of rows) {
    buckets[chunkKeyForRow(row)].push(row);
  }

  const stmts = (Object.entries(buckets) as Array<
    ['premium' | 'classic_event' | 'other', StoredOutfitRow[]]
  >).map(([chunkKey, items]) =>
    db
      .prepare(
        `INSERT INTO region_chunks (region, chunk_key, payload_json, item_count, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (region, chunk_key) DO UPDATE SET
           payload_json = excluded.payload_json,
           item_count = excluded.item_count,
           updated_at = excluded.updated_at`,
      )
      .bind(region, chunkKey, JSON.stringify(items), items.length, nowSec),
  );

  await db.batch(stmts);
}

/**
 * Updates a single item inside its corresponding chunk without touching other chunks.
 */
export async function updateSingleOutfitInChunkD1(
  db: D1Database,
  region: RegionCode,
  updatedRow: StoredOutfitRow,
  nowSec: number,
): Promise<void> {
  const chunkKey = chunkKeyForRow(updatedRow);
  const existing = await db
    .prepare(
      'SELECT payload_json FROM region_chunks WHERE region = ? AND chunk_key = ?',
    )
    .bind(region, chunkKey)
    .first<{ payload_json: string }>();

  let list: StoredOutfitRow[] = [];
  if (existing?.payload_json) {
    try {
      const parsed = JSON.parse(existing.payload_json);
      if (Array.isArray(parsed)) list = parsed as StoredOutfitRow[];
    } catch {
      list = [];
    }
  }

  const idx = list.findIndex((r) => r.item_id === updatedRow.item_id);
  if (idx >= 0) {
    list[idx] = updatedRow;
  } else {
    list.push(updatedRow);
  }

  await db
    .prepare(
      `INSERT INTO region_chunks (region, chunk_key, payload_json, item_count, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (region, chunk_key) DO UPDATE SET
         payload_json = excluded.payload_json,
         item_count = excluded.item_count,
         updated_at = excluded.updated_at`,
    )
    .bind(region, chunkKey, JSON.stringify(list), list.length, nowSec)
    .run();
}

export async function insertTradeEventsD1(
  db: D1Database,
  region: RegionCode,
  events: NewTradeEventInput[],
): Promise<void> {
  if (events.length === 0) return;

  // 11 bound params per row -> max 8 rows per multi-row INSERT (< 100 D1 param limit)
  const MAX_ROWS_PER_STMT = 8;
  const stmts: D1PreparedStatement[] = [];

  for (let i = 0; i < events.length; i += MAX_ROWS_PER_STMT) {
    const slice = events.slice(i, i + MAX_ROWS_PER_STMT);
    const placeholders = slice
      .map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .join(', ');
    const bindings: unknown[] = [];
    for (const ev of slice) {
      bindings.push(
        region,
        ev.itemId,
        ev.itemName,
        ev.subCategory,
        ev.basePrice,
        ev.deltaTrades,
        ev.totalTrades,
        ev.price,
        ev.maxPriceBuyers,
        ev.lastSoldTime,
        ev.detectedAt,
      );
    }
    stmts.push(
      db
        .prepare(
          `INSERT INTO trade_events (
            region, item_id, item_name, sub_category, base_price,
            delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
          ) VALUES ${placeholders}`,
        )
        .bind(...bindings),
    );
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }
}

export async function insertSnapshotsD1(
  db: D1Database,
  region: RegionCode,
  snapshots: NewSnapshotInput[],
): Promise<void> {
  if (snapshots.length === 0) return;

  // 8 bound params per row -> max 11 rows per multi-row INSERT (< 100 D1 param limit)
  const MAX_ROWS_PER_STMT = 11;
  // Cap per invocation to stay safely under 50 D1 queries/invocation even on large bursts
  const capped = snapshots.slice(0, 110);
  const stmts: D1PreparedStatement[] = [];

  for (let i = 0; i < capped.length; i += MAX_ROWS_PER_STMT) {
    const slice = capped.slice(i, i + MAX_ROWS_PER_STMT);
    const placeholders = slice
      .map(() => '(?, ?, ?, ?, ?, ?, ?, ?)')
      .join(', ');
    const bindings: unknown[] = [];
    for (const s of slice) {
      bindings.push(
        region,
        s.itemId,
        s.recordedAt,
        s.totalTrades,
        s.currentStock,
        s.maxPriceBuyers,
        s.totalBuyers,
        s.priceMax,
      );
    }
    stmts.push(
      db
        .prepare(
          `INSERT INTO item_snapshots (
            region, item_id, recorded_at, total_trades, current_stock,
            max_price_buyers, total_buyers, price_max
          ) VALUES ${placeholders}`,
        )
        .bind(...bindings),
    );
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }
}

export async function getRegionTradeDeltasD1(
  db: D1Database,
  region: RegionCode,
  nowSec: number,
): Promise<{
  observedHours: number;
  firstSyncedAt: number | null;
  lastSyncedAt: number | null;
  deltasByItem: Map<number, TradeDeltas>;
  liveEventsCount: number;
}> {
  const t1h = nowSec - 3600;
  const t6h = nowSec - 6 * 3600;
  const t24h = nowSec - 24 * 3600;
  const t7d = nowSec - 7 * 24 * 3600;

  const [boundsRes, aggRes, countRes] = await db.batch([
    db
      .prepare(
        `SELECT MIN(completed_at) AS first_ts, MAX(completed_at) AS last_ts
         FROM region_syncs
         WHERE region = ? AND status IN ('ok', 'partial')`,
      )
      .bind(region),
    db
      .prepare(
        `SELECT
           item_id,
           SUM(CASE WHEN detected_at >= ? THEN delta_trades ELSE 0 END) AS d1h,
           SUM(CASE WHEN detected_at >= ? THEN delta_trades ELSE 0 END) AS d6h,
           SUM(CASE WHEN detected_at >= ? THEN delta_trades ELSE 0 END) AS d24h,
           SUM(CASE WHEN detected_at >= ? THEN delta_trades ELSE 0 END) AS d7d
         FROM trade_events
         WHERE region = ? AND detected_at >= ?
         GROUP BY item_id`,
      )
      .bind(t1h, t6h, t24h, t7d, region, t7d),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM trade_events WHERE region = ?')
      .bind(region),
  ]);

  const bounds = (boundsRes.results?.[0] ?? null) as {
    first_ts: number | null;
    last_ts: number | null;
  } | null;

  const firstSyncedAt = bounds?.first_ts ?? null;
  const lastSyncedAt = bounds?.last_ts ?? null;
  const observedHours =
    firstSyncedAt !== null ? Math.max(0, (nowSec - firstSyncedAt) / 3600) : 0;

  const deltasByItem = new Map<number, TradeDeltas>();
  const aggRows = (aggRes.results ?? []) as Array<{
    item_id: number;
    d1h: number;
    d6h: number;
    d24h: number;
    d7d: number;
  }>;
  for (const row of aggRows) {
    deltasByItem.set(row.item_id, {
      trades1h: row.d1h || 0,
      trades6h: row.d6h || 0,
      trades24h: row.d24h || 0,
      trades7d: row.d7d || 0,
      observedHours,
    });
  }

  const cntRow = (countRes.results?.[0] ?? null) as { cnt: number } | null;

  return {
    observedHours,
    firstSyncedAt,
    lastSyncedAt,
    deltasByItem,
    liveEventsCount: cntRow?.cnt ?? 0,
  };
}

export async function getRecentTradeEventsD1(
  db: D1Database,
  region: RegionCode,
  limit = 40,
  itemId?: number,
): Promise<TradeEvent[]> {
  const stmt = itemId
    ? db
        .prepare(
          `SELECT id, region, item_id, item_name, sub_category, base_price,
                  delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
           FROM trade_events
           WHERE region = ? AND item_id = ?
           ORDER BY detected_at DESC, id DESC
           LIMIT ?`,
        )
        .bind(region, itemId, limit)
    : db
        .prepare(
          `SELECT id, region, item_id, item_name, sub_category, base_price,
                  delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
           FROM trade_events
           WHERE region = ?
           ORDER BY detected_at DESC, id DESC
           LIMIT ?`,
        )
        .bind(region, limit);

  const { results } = await stmt.all<{
    id: number;
    region: RegionCode;
    item_id: number;
    item_name: string;
    sub_category: number;
    base_price: number;
    delta_trades: number;
    total_trades: number;
    price: number;
    max_price_buyers: number | null;
    last_sold_time: number | null;
    detected_at: number;
  }>();

  return results.map((r) => {
    const cls = classifyOutfit(
      r.item_id,
      r.item_name,
      r.base_price,
      r.sub_category,
    );
    return {
      id: r.id,
      region: r.region,
      itemId: r.item_id,
      itemName: r.item_name,
      className: cls.className,
      outfitTier: cls.outfitTier,
      iconUrl: cls.iconUrl,
      deltaTrades: r.delta_trades,
      totalTrades: r.total_trades,
      price: r.price,
      maxPriceBuyers: r.max_price_buyers,
      lastSoldTime: r.last_sold_time,
      detectedAt: r.detected_at,
    };
  });
}

export async function getItemSnapshotsD1(
  db: D1Database,
  region: RegionCode,
  itemId: number,
  limit = 200,
): Promise<SnapshotPoint[]> {
  const { results } = await db
    .prepare(
      `SELECT recorded_at, total_trades, max_price_buyers, total_buyers, current_stock, price_max
       FROM item_snapshots
       WHERE region = ? AND item_id = ?
       ORDER BY recorded_at DESC
       LIMIT ?`,
    )
    .bind(region, itemId, limit)
    .all<{
      recorded_at: number;
      total_trades: number;
      max_price_buyers: number | null;
      total_buyers: number | null;
      current_stock: number;
      price_max: number;
    }>();

  return results.reverse().map((r) => ({
    recordedAt: r.recorded_at,
    totalTrades: r.total_trades,
    maxPriceBuyers: r.max_price_buyers,
    totalBuyers: r.total_buyers,
    currentStock: r.current_stock,
    priceMax: r.price_max,
  }));
}

export async function getRegionLockD1(
  db: D1Database,
  region: RegionCode,
): Promise<RegionLockRow | null> {
  const row = await db
    .prepare(
      'SELECT region, locked_until, stage, progress, last_error FROM region_locks WHERE region = ?',
    )
    .bind(region)
    .first<RegionLockRow>();
  return row ?? null;
}

export async function acquireRegionLockD1(
  db: D1Database,
  region: RegionCode,
  nowSec: number,
  ttlSec = 75,
): Promise<boolean> {
  const existing = await getRegionLockD1(db, region);
  if (existing && existing.locked_until > nowSec) {
    return false;
  }

  await db
    .prepare(
      `INSERT INTO region_locks (region, locked_until, stage, progress, last_error)
       VALUES (?, ?, ?, ?, NULL)
       ON CONFLICT (region) DO UPDATE SET
         locked_until = excluded.locked_until,
         stage = excluded.stage,
         progress = excluded.progress,
         last_error = NULL`,
    )
    .bind(
      region,
      nowSec + ttlSec,
      `Scanning ${region.toUpperCase()} Central Market...`,
      12,
    )
    .run();
  return true;
}

export async function releaseRegionLockD1(
  db: D1Database,
  region: RegionCode,
  lastError: string | null = null,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO region_locks (region, locked_until, stage, progress, last_error)
       VALUES (?, 0, NULL, 100, ?)
       ON CONFLICT (region) DO UPDATE SET
         locked_until = 0,
         stage = NULL,
         progress = 100,
         last_error = excluded.last_error`,
    )
    .bind(region, lastError)
    .run();
}

export async function recordSyncRunD1(
  db: D1Database,
  region: RegionCode,
  startedAt: number,
  completedAt: number,
  itemsTotal: number,
  itemsEnriched: number,
  tradesDetected: number,
  status: 'ok' | 'partial' | 'error',
  error: string | null,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO region_syncs (
        region, started_at, completed_at, items_total, items_enriched, trades_detected, status, error
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      region,
      startedAt,
      completedAt,
      itemsTotal,
      itemsEnriched,
      tradesDetected,
      status,
      error,
    )
    .run();
}

export async function pruneOldHistoryD1(
  db: D1Database,
  nowSec: number,
): Promise<void> {
  const cutoff = nowSec - 14 * 24 * 3600;
  await db.batch([
    db.prepare('DELETE FROM item_snapshots WHERE recorded_at < ?').bind(cutoff),
    db.prepare('DELETE FROM trade_events WHERE detected_at < ?').bind(cutoff),
    db.prepare('DELETE FROM region_syncs WHERE completed_at < ?').bind(cutoff),
  ]);
}

export async function getActiveRegionsWithLastSyncD1(
  db: D1Database,
): Promise<Array<{ region: RegionCode; lastSyncedAt: number }>> {
  const { results } = await db
    .prepare(
      `SELECT region, MAX(completed_at) AS last_ts
       FROM region_syncs
       WHERE status IN ('ok', 'partial')
       GROUP BY region`,
    )
    .all<{ region: RegionCode; last_ts: number }>();

  return results.map((r) => ({
    region: r.region,
    lastSyncedAt: r.last_ts || 0,
  }));
}
