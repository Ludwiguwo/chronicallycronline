import { DatabaseSync } from 'node:sqlite';
import { sqliteVolume } from './marketVolume.js';
import { sqlitePool } from './pool.js';
import fs from 'node:fs';
import path from 'node:path';
import type {
  RegionCode,
  SnapshotPoint,
  TradeEvent,
} from '../shared/types.js';
import { classifyOutfit } from './classifier.js';
import type { StoredOutfitRow, TradeDeltas } from './scoring.js';

export interface CategoryUpsertInput {
  itemId: number;
  name: string;
  subCategory: number;
  basePrice: number;
  currentStock: number;
  totalTrades: number;
}

export interface ItemDetailUpdateInput {
  itemId: number;
  basePrice: number;
  priceMin: number;
  priceMax: number;
  lastSoldPrice: number;
  lastSoldTime: number | null;
  currentStock: number;
  totalTrades: number;
}

export interface OrderUpdateInput {
  itemId: number;
  maxPriceBuyers: number;
  totalBuyers: number;
  totalSellers: number;
  ordersJson: string;
}

export class MarketDatabase {
  private db: DatabaseSync;
  readonly marketVolume: ReturnType<typeof sqliteVolume>;
  readonly pool: ReturnType<typeof sqlitePool>;

  constructor(dbPath?: string) {
    const resolvedPath =
      dbPath ?? path.resolve(process.cwd(), 'data', 'bdocrons.sqlite');
    if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new DatabaseSync(resolvedPath);
    this.initSchema();
    this.marketVolume = sqliteVolume(this.db);
    // Both the source server and the built dist-server use the Worker migration.
    for (const schema of ['migrations/0002_pool.sql', 'migrations/0004_pool_withdrawals.sql']) {
      const local = new URL('../' + schema, import.meta.url);
      this.db.exec(fs.readFileSync(fs.existsSync(local) ? local : new URL('../../' + schema, import.meta.url), 'utf8'));
    }
    this.pool = sqlitePool(this.db);
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS outfits (
        region TEXT NOT NULL,
        item_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        sub_category INTEGER NOT NULL,
        base_price INTEGER NOT NULL DEFAULT 0,
        price_min INTEGER NOT NULL DEFAULT 0,
        price_max INTEGER NOT NULL DEFAULT 0,
        last_sold_price INTEGER NOT NULL DEFAULT 0,
        last_sold_time INTEGER,
        current_stock INTEGER NOT NULL DEFAULT 0,
        total_trades INTEGER NOT NULL DEFAULT 0,
        max_price_buyers INTEGER,
        total_buyers INTEGER,
        total_sellers INTEGER,
        orders_json TEXT,
        item_synced_at INTEGER,
        orders_synced_at INTEGER,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (region, item_id)
      );

      CREATE INDEX IF NOT EXISTS idx_outfits_region_trades
        ON outfits (region, total_trades DESC);

      CREATE TABLE IF NOT EXISTS item_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        region TEXT NOT NULL,
        item_id INTEGER NOT NULL,
        recorded_at INTEGER NOT NULL,
        total_trades INTEGER NOT NULL,
        current_stock INTEGER NOT NULL,
        max_price_buyers INTEGER,
        total_buyers INTEGER,
        price_max INTEGER NOT NULL DEFAULT 0,
        last_sold_time INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_snapshots_region_item_time
        ON item_snapshots (region, item_id, recorded_at DESC);

      CREATE INDEX IF NOT EXISTS idx_snapshots_region_time
        ON item_snapshots (region, recorded_at DESC);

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

      CREATE TABLE IF NOT EXISTS region_syncs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        region TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        completed_at INTEGER,
        items_total INTEGER NOT NULL DEFAULT 0,
        items_enriched INTEGER NOT NULL DEFAULT 0,
        trades_detected INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_region_syncs_region_time
        ON region_syncs (region, completed_at DESC);
    `);
  }

  close(): void {
    this.db.close();
  }

  /**
   * Upserts Tier 1 category listings and detects any trade count increases immediately.
   * Returns list of item IDs whose total_trades increased since the previous stored state.
   */
  upsertCategoryItems(
    region: RegionCode,
    items: CategoryUpsertInput[],
    nowSec: number,
  ): { changedItemIds: number[]; totalNewTrades: number } {
    const existingRows = this.db
      .prepare(
        `SELECT item_id, total_trades, last_sold_price, price_max, max_price_buyers, last_sold_time
         FROM outfits WHERE region = ?`,
      )
      .all(region) as Array<{
      item_id: number;
      total_trades: number;
      last_sold_price: number;
      price_max: number;
      max_price_buyers: number | null;
      last_sold_time: number | null;
    }>;

    const existingMap = new Map(existingRows.map((r) => [r.item_id, r]));

    const upsertStmt = this.db.prepare(`
      INSERT INTO outfits (
        region, item_id, name, sub_category, base_price, current_stock, total_trades, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (region, item_id) DO UPDATE SET
        name = excluded.name,
        sub_category = excluded.sub_category,
        base_price = excluded.base_price,
        current_stock = excluded.current_stock,
        total_trades = CASE
          WHEN excluded.total_trades >= outfits.total_trades THEN excluded.total_trades
          ELSE outfits.total_trades
        END,
        updated_at = excluded.updated_at
    `);

    const insertEventStmt = this.db.prepare(`
      INSERT INTO trade_events (
        region, item_id, item_name, sub_category, base_price,
        delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const changedItemIds: number[] = [];
    let totalNewTrades = 0;

    this.db.exec('BEGIN');
    try {
      for (const item of items) {
        const prev = existingMap.get(item.itemId);
        if (prev && item.totalTrades > prev.total_trades) {
          const delta = item.totalTrades - prev.total_trades;
          // Sanity cap against corrupted/reset counters
          if (delta > 0 && delta <= 500) {
            changedItemIds.push(item.itemId);
            totalNewTrades += delta;
            const estPrice =
              prev.last_sold_price || prev.price_max || item.basePrice;
            insertEventStmt.run(
              region,
              item.itemId,
              item.name,
              item.subCategory,
              item.basePrice,
              delta,
              item.totalTrades,
              estPrice,
              prev.max_price_buyers,
              prev.last_sold_time,
              nowSec,
            );
          }
        }

        upsertStmt.run(
          region,
          item.itemId,
          item.name,
          item.subCategory,
          item.basePrice,
          item.currentStock,
          item.totalTrades,
          nowSec,
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return { changedItemIds, totalNewTrades };
  }

  /**
   * Updates enriched /item details and records any trade increase not yet caught by /category.
   */
  updateItemDetails(
    region: RegionCode,
    details: ItemDetailUpdateInput[],
    nowSec: number,
  ): { extraTradesDetected: number } {
    const existingRows = this.db
      .prepare(
        `SELECT item_id, name, sub_category, total_trades, max_price_buyers
         FROM outfits WHERE region = ?`,
      )
      .all(region) as Array<{
      item_id: number;
      name: string;
      sub_category: number;
      total_trades: number;
      max_price_buyers: number | null;
    }>;
    const existingMap = new Map(existingRows.map((r) => [r.item_id, r]));

    const updateStmt = this.db.prepare(`
      UPDATE outfits
      SET
        base_price = CASE WHEN ? > 0 THEN ? ELSE base_price END,
        price_min = ?,
        price_max = ?,
        last_sold_price = ?,
        last_sold_time = CASE WHEN ? IS NOT NULL AND ? > 0 THEN ? ELSE last_sold_time END,
        current_stock = ?,
        total_trades = CASE WHEN ? >= total_trades THEN ? ELSE total_trades END,
        item_synced_at = ?,
        updated_at = ?
      WHERE region = ? AND item_id = ?
    `);

    const insertEventStmt = this.db.prepare(`
      INSERT INTO trade_events (
        region, item_id, item_name, sub_category, base_price,
        delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let extraTradesDetected = 0;

    this.db.exec('BEGIN');
    try {
      for (const d of details) {
        const prev = existingMap.get(d.itemId);
        if (prev && d.totalTrades > prev.total_trades) {
          const delta = d.totalTrades - prev.total_trades;
          if (delta > 0 && delta <= 500) {
            extraTradesDetected += delta;
            insertEventStmt.run(
              region,
              d.itemId,
              prev.name,
              prev.sub_category,
              d.basePrice,
              delta,
              d.totalTrades,
              d.lastSoldPrice || d.priceMax || d.basePrice,
              prev.max_price_buyers,
              d.lastSoldTime,
              nowSec,
            );
          }
        }

        updateStmt.run(
          d.basePrice,
          d.basePrice,
          d.priceMin,
          d.priceMax,
          d.lastSoldPrice,
          d.lastSoldTime,
          d.lastSoldTime,
          d.lastSoldTime,
          d.currentStock,
          d.totalTrades,
          d.totalTrades,
          nowSec,
          nowSec,
          region,
          d.itemId,
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return { extraTradesDetected };
  }

  /**
   * Updates enriched /orders order-book counts for a batch of items.
   */
  updateOrderBooks(
    region: RegionCode,
    updates: OrderUpdateInput[],
    nowSec: number,
  ): void {
    const stmt = this.db.prepare(`
      UPDATE outfits
      SET
        max_price_buyers = ?,
        total_buyers = ?,
        total_sellers = ?,
        orders_json = ?,
        orders_synced_at = ?,
        updated_at = ?
      WHERE region = ? AND item_id = ?
    `);

    this.db.exec('BEGIN');
    try {
      for (const u of updates) {
        stmt.run(
          u.maxPriceBuyers,
          u.totalBuyers,
          u.totalSellers,
          u.ordersJson,
          nowSec,
          nowSec,
          region,
          u.itemId,
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /**
   * Records point-in-time snapshots for tracked items so we can plot history & compute exact rolling deltas.
   * Deduplicates unchanged snapshots within 45 minutes to keep SQLite tiny and blazing fast.
   */
  recordSnapshots(region: RegionCode, itemIds: number[], nowSec: number): void {
    if (itemIds.length === 0) return;

    const latestSnapRows = this.db
      .prepare(
        `SELECT s.item_id, s.recorded_at, s.total_trades, s.max_price_buyers, s.current_stock
         FROM item_snapshots s
         INNER JOIN (
           SELECT item_id, MAX(recorded_at) AS max_ts
           FROM item_snapshots
           WHERE region = ?
           GROUP BY item_id
         ) latest ON s.item_id = latest.item_id AND s.recorded_at = latest.max_ts
         WHERE s.region = ?`,
      )
      .all(region, region) as Array<{
      item_id: number;
      recorded_at: number;
      total_trades: number;
      max_price_buyers: number | null;
      current_stock: number;
    }>;

    const latestMap = new Map(latestSnapRows.map((r) => [r.item_id, r]));

    const outfitRows = this.db
      .prepare(
        `SELECT item_id, total_trades, current_stock, max_price_buyers, total_buyers, price_max, last_sold_time
         FROM outfits WHERE region = ?`,
      )
      .all(region) as Array<{
      item_id: number;
      total_trades: number;
      current_stock: number;
      max_price_buyers: number | null;
      total_buyers: number | null;
      price_max: number;
      last_sold_time: number | null;
    }>;

    const targetSet = new Set(itemIds);
    const insertStmt = this.db.prepare(`
      INSERT INTO item_snapshots (
        region, item_id, recorded_at, total_trades, current_stock,
        max_price_buyers, total_buyers, price_max, last_sold_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const HEARTBEAT_INTERVAL_SEC = 45 * 60;

    this.db.exec('BEGIN');
    try {
      for (const row of outfitRows) {
        if (!targetSet.has(row.item_id)) continue;
        const prev = latestMap.get(row.item_id);
        const changed =
          !prev ||
          prev.total_trades !== row.total_trades ||
          prev.max_price_buyers !== row.max_price_buyers ||
          prev.current_stock !== row.current_stock ||
          nowSec - prev.recorded_at >= HEARTBEAT_INTERVAL_SEC;

        if (changed) {
          insertStmt.run(
            region,
            row.item_id,
            nowSec,
            row.total_trades,
            row.current_stock,
            row.max_price_buyers,
            row.total_buyers,
            row.price_max,
            row.last_sold_time,
          );
        }
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /**
   * Prunes snapshots and events older than 14 days so local storage stays small.
   */
  pruneOldHistory(nowSec: number): void {
    const cutoff = nowSec - 14 * 24 * 3600;
    this.db
      .prepare('DELETE FROM item_snapshots WHERE recorded_at < ?')
      .run(cutoff);
    this.db
      .prepare('DELETE FROM trade_events WHERE detected_at < ?')
      .run(cutoff);
  }

  recordSyncRun(
    region: RegionCode,
    startedAt: number,
    completedAt: number,
    itemsTotal: number,
    itemsEnriched: number,
    tradesDetected: number,
    status: 'ok' | 'partial' | 'error',
    error: string | null,
  ): void {
    this.db
      .prepare(
        `INSERT INTO region_syncs (
          region, started_at, completed_at, items_total, items_enriched, trades_detected, status, error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        region,
        startedAt,
        completedAt,
        itemsTotal,
        itemsEnriched,
        tradesDetected,
        status,
        error,
      );
  }

  getOutfitsByRegion(region: RegionCode): StoredOutfitRow[] {
    return this.db
      .prepare(
        `SELECT region, item_id, name, sub_category, base_price, price_min, price_max,
                last_sold_price, last_sold_time, current_stock, total_trades,
                max_price_buyers, total_buyers, total_sellers, orders_json,
                item_synced_at, orders_synced_at
         FROM outfits
         WHERE region = ?`,
      )
      .all(region) as unknown as StoredOutfitRow[];
  }

  getOutfitById(region: RegionCode, itemId: number): StoredOutfitRow | null {
    const row = this.db
      .prepare(
        `SELECT region, item_id, name, sub_category, base_price, price_min, price_max,
                last_sold_price, last_sold_time, current_stock, total_trades,
                max_price_buyers, total_buyers, total_sellers, orders_json,
                item_synced_at, orders_synced_at
         FROM outfits
         WHERE region = ? AND item_id = ?`,
      )
      .get(region, itemId) as unknown as StoredOutfitRow | undefined;
    return row ?? null;
  }

  /**
   * Computes exact rolling observed trade deltas (1h, 6h, 24h, 7d) per item using SQLite snapshots
   * and trade_events, plus the region's real tracking duration (observedHours).
   */
  getRegionTradeDeltas(
    region: RegionCode,
    nowSec: number,
  ): {
    observedHours: number;
    firstSyncedAt: number | null;
    lastSyncedAt: number | null;
    deltasByItem: Map<number, TradeDeltas>;
  } {
    const syncBounds = this.db
      .prepare(
        `SELECT MIN(completed_at) AS first_ts, MAX(completed_at) AS last_ts
         FROM region_syncs
         WHERE region = ? AND status IN ('ok', 'partial')`,
      )
      .get(region) as
      | { first_ts: number | null; last_ts: number | null }
      | undefined;

    const firstSyncedAt = syncBounds?.first_ts ?? null;
    const lastSyncedAt = syncBounds?.last_ts ?? null;
    const observedHours =
      firstSyncedAt !== null ? Math.max(0, (nowSec - firstSyncedAt) / 3600) : 0;

    // Aggregate trade_events in a single fast grouped query for 1h, 6h, 24h, 7d windows
    const t1h = nowSec - 3600;
    const t6h = nowSec - 6 * 3600;
    const t24h = nowSec - 24 * 3600;
    const t7d = nowSec - 7 * 24 * 3600;

    const eventAgg = this.db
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
      .all(t1h, t6h, t24h, t7d, region, t7d) as Array<{
      item_id: number;
      d1h: number;
      d6h: number;
      d24h: number;
      d7d: number;
    }>;

    const deltasByItem = new Map<number, TradeDeltas>();
    for (const row of eventAgg) {
      deltasByItem.set(row.item_id, {
        trades1h: row.d1h || 0,
        trades6h: row.d6h || 0,
        trades24h: row.d24h || 0,
        trades7d: row.d7d || 0,
        observedHours,
      });
    }

    return {
      observedHours,
      firstSyncedAt,
      lastSyncedAt,
      deltasByItem,
    };
  }

  getItemSnapshots(
    region: RegionCode,
    itemId: number,
    limit = 200,
  ): SnapshotPoint[] {
    const rows = this.db
      .prepare(
        `SELECT recorded_at, total_trades, max_price_buyers, total_buyers, current_stock, price_max
         FROM item_snapshots
         WHERE region = ? AND item_id = ?
         ORDER BY recorded_at DESC
         LIMIT ?`,
      )
      .all(region, itemId, limit) as Array<{
      recorded_at: number;
      total_trades: number;
      max_price_buyers: number | null;
      total_buyers: number | null;
      current_stock: number;
      price_max: number;
    }>;

    return rows.reverse().map((r) => ({
      recordedAt: r.recorded_at,
      totalTrades: r.total_trades,
      maxPriceBuyers: r.max_price_buyers,
      totalBuyers: r.total_buyers,
      currentStock: r.current_stock,
      priceMax: r.price_max,
    }));
  }

  getRecentTradeEvents(
    region: RegionCode,
    limit = 50,
    itemId?: number,
  ): TradeEvent[] {
    const rows = itemId
      ? (this.db
          .prepare(
            `SELECT id, region, item_id, item_name, sub_category, base_price,
                    delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
             FROM trade_events
             WHERE region = ? AND item_id = ?
             ORDER BY detected_at DESC, id DESC
             LIMIT ?`,
          )
          .all(region, itemId, limit) as Array<{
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
        }>)
      : (this.db
          .prepare(
            `SELECT id, region, item_id, item_name, sub_category, base_price,
                    delta_trades, total_trades, price, max_price_buyers, last_sold_time, detected_at
             FROM trade_events
             WHERE region = ?
             ORDER BY detected_at DESC, id DESC
             LIMIT ?`,
          )
          .all(region, limit) as Array<{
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
        }>);

    return rows.map((r) => {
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

  getLiveEventsCount(region: RegionCode): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM trade_events WHERE region = ?')
      .get(region) as { cnt: number } | undefined;
    return row?.cnt ?? 0;
  }

  getSyncedRegions(): RegionCode[] {
    const rows = this.db
      .prepare('SELECT DISTINCT region FROM outfits')
      .all() as Array<{ region: RegionCode }>;
    return rows.map((r) => r.region);
  }
}
