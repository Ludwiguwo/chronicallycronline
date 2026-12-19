import type { RegionCode, RegionSyncStatus } from '../shared/types.js';
import {
  fetchItemsBatched,
  fetchOrdersBatched,
  fetchPearlOutfitCategories,
  fetchSingleOutfitLive,
} from './arsha.js';
import { classifyOutfit } from './classifier.js';
import type { MarketDatabase } from './db.js';
import { parseOrderBook } from './scoring.js';

const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MANUAL_SYNC_COOLDOWN_SEC = 25;

interface RegionRuntimeState {
  syncing: boolean;
  stage: string | null;
  progress: number;
  lastError: string | null;
  lastSyncedAt: number | null;
  nextSyncAt: number | null;
  activePromise: Promise<void> | null;
}

export class MarketPoller {
  private states = new Map<RegionCode, RegionRuntimeState>();
  private activeRegions = new Set<RegionCode>(['eu']);
  private timer: NodeJS.Timeout | null = null;
  private db: MarketDatabase;

  constructor(db: MarketDatabase) {
    this.db = db;
    // Restore previously synced regions so polling continues seamlessly after restart
    for (const reg of this.db.getSyncedRegions()) {
      this.activeRegions.add(reg);
      const { lastSyncedAt } = this.db.getRegionTradeDeltas(
        reg,
        Math.floor(Date.now() / 1000),
      );
      this.getOrInitState(reg).lastSyncedAt = lastSyncedAt;
    }
  }

  private getOrInitState(region: RegionCode): RegionRuntimeState {
    let state = this.states.get(region);
    if (!state) {
      state = {
        syncing: false,
        stage: null,
        progress: 0,
        lastError: null,
        lastSyncedAt: null,
        nextSyncAt: null,
        activePromise: null,
      };
      this.states.set(region, state);
    }
    return state;
  }

  start(): void {
    // Immediate sync for default region (EU) if stale or empty
    void this.ensureRegionSynced('eu');

    this.timer = setInterval(() => {
      const nowSec = Math.floor(Date.now() / 1000);
      for (const reg of this.activeRegions) {
        const st = this.getOrInitState(reg);
        if (
          !st.syncing &&
          (!st.lastSyncedAt || nowSec - st.lastSyncedAt >= POLL_INTERVAL_MS / 1000 - 10)
        ) {
          void this.syncRegion(reg);
        }
      }
      this.db.pruneOldHistory(nowSec);
    }, 30_000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  markRegionActive(region: RegionCode): void {
    this.activeRegions.add(region);
  }

  async ensureRegionSynced(region: RegionCode): Promise<void> {
    this.markRegionActive(region);
    const state = this.getOrInitState(region);
    const existing = this.db.getOutfitsByRegion(region);
    const nowSec = Math.floor(Date.now() / 1000);

    // Let clients see the failure before another poll starts a new request.
    if (state.lastError && state.nextSyncAt && state.nextSyncAt > nowSec) return;
    if (existing.length === 0) {
      return this.syncRegion(region);
    }

    if (
      !state.syncing &&
      (!state.lastSyncedAt || nowSec - state.lastSyncedAt >= POLL_INTERVAL_MS / 1000)
    ) {
      // Trigger non-blocking refresh when cached data is stale
      void this.syncRegion(region);
    }
  }

  syncRegion(region: RegionCode, force = false): Promise<void> {
    this.markRegionActive(region);
    const state = this.getOrInitState(region);
    if (state.activePromise) {
      return state.activePromise;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      force &&
      state.lastSyncedAt &&
      nowSec - state.lastSyncedAt < MANUAL_SYNC_COOLDOWN_SEC
    ) {
      return Promise.resolve();
    }

    const promise = this.runSync(region).finally(() => {
      state.activePromise = null;
    });
    state.activePromise = promise;
    return promise;
  }

  private async runSync(region: RegionCode): Promise<void> {
    const state = this.getOrInitState(region);
    const startedAt = Math.floor(Date.now() / 1000);
    state.syncing = true;
    state.stage = `Fetching ${region.toUpperCase()} Pearl outfit catalog...`;
    state.progress = 8;
    state.lastError = null;

    try {
      // Tier 1: Fetch all Male Set, Female Set, and Event/Class Set listings (fast, always cached)
      const categories = await fetchPearlOutfitCategories(region);
      const nowCat = Math.floor(Date.now() / 1000);

      const { changedItemIds, totalNewTrades } = this.db.upsertCategoryItems(
        region,
        categories.map((c) => ({
          itemId: c.id,
          name: c.name,
          subCategory: c.subCategory,
          basePrice: c.basePrice,
          currentStock: c.currentStock,
          totalTrades: c.totalTrades,
        })),
        nowCat,
      );

      state.progress = 20;

      // Select Tier 2 enrichment targets (sorted by lifetime trades descending for maximum Arsha cache hit rate):
      // 1. ALL Premium Sets (100% coverage)
      // 2. ALL Event / Universal Boxes (subCategory 5) & Awakening Sets
      // 3. Top 70 Classic Sets by lifetime trades
      // 4. Top 25 Standard Outfit Sets by lifetime trades
      // 5. Any outfit that JUST traded or currently has stock > 0!
      const classified = categories.map((c) => ({
        raw: c,
        meta: classifyOutfit(c.id, c.name, c.basePrice, c.subCategory),
      }));

      const targetMap = new Map<number, (typeof classified)[number]>();
      const changedSet = new Set(changedItemIds);

      for (const entry of classified) {
        if (
          entry.meta.outfitTier === 'premium' ||
          entry.meta.outfitTier === 'event' ||
          entry.raw.subCategory === 5 ||
          entry.meta.outfitTier === 'awakening' ||
          entry.raw.currentStock > 0 ||
          changedSet.has(entry.raw.id)
        ) {
          targetMap.set(entry.raw.id, entry);
        }
      }

      const topClassic = classified
        .filter((e) => e.meta.outfitTier === 'classic' && !targetMap.has(e.raw.id))
        .sort((a, b) => b.raw.totalTrades - a.raw.totalTrades)
        .slice(0, 70);
      for (const e of topClassic) targetMap.set(e.raw.id, e);

      const topStandard = classified
        .filter((e) => e.meta.outfitTier === 'standard' && !targetMap.has(e.raw.id))
        .sort((a, b) => b.raw.totalTrades - a.raw.totalTrades)
        .slice(0, 25);
      for (const e of topStandard) targetMap.set(e.raw.id, e);

      // Sort targets so Premium & highest-volume items are fetched first
      const sortedTargets = [...targetMap.values()].sort((a, b) => {
        const tierOrder = (t: string) =>
          t === 'premium' ? 0 : t === 'event' ? 1 : t === 'classic' ? 2 : 3;
        const td = tierOrder(a.meta.outfitTier) - tierOrder(b.meta.outfitTier);
        if (td !== 0) return td;
        return b.raw.totalTrades - a.raw.totalTrades;
      });
      const targetIds = sortedTargets.map((t) => t.raw.id);

      state.stage = `Fetching last-sold times for ${targetIds.length} outfits...`;
      const itemDetails = await fetchItemsBatched(
        region,
        targetIds,
        (done, total) => {
          state.progress = 20 + Math.round((done / Math.max(1, total)) * 38);
          state.stage = `Checking sales & timestamps (${done}/${total})...`;
        },
      );

      const nowItems = Math.floor(Date.now() / 1000);
      const { extraTradesDetected } = this.db.updateItemDetails(
        region,
        itemDetails.map((d) => ({
          itemId: d.id,
          basePrice: d.basePrice,
          priceMin: d.priceMin,
          priceMax: d.priceMax,
          lastSoldPrice: d.lastSoldPrice,
          lastSoldTime: d.lastSoldTime > 0 ? d.lastSoldTime : null,
          currentStock: d.currentStock,
          totalTrades: d.totalTrades,
        })),
        nowItems,
      );

      state.stage = `Fetching live pre-order queues (${targetIds.length} outfits)...`;
      const orderResponses = await fetchOrdersBatched(
        region,
        targetIds,
        (done, total) => {
          state.progress = 58 + Math.round((done / Math.max(1, total)) * 37);
          state.stage = `Scanning live pre-order queues (${done}/${total})...`;
        },
      );

      const detailById = new Map(itemDetails.map((d) => [d.id, d]));
      const catById = new Map(categories.map((c) => [c.id, c]));
      const nowOrders = Math.floor(Date.now() / 1000);

      this.db.updateOrderBooks(
        region,
        orderResponses.map((ord) => {
          const det = detailById.get(ord.id);
          const cat = catById.get(ord.id);
          const basePrice = det?.basePrice || cat?.basePrice || 0;
          const priceMax = det?.priceMax || basePrice;
          const lastSoldPrice = det?.lastSoldPrice || 0;
          const parsed = parseOrderBook(
            ord.orders,
            basePrice,
            priceMax,
            lastSoldPrice,
          );
          return {
            itemId: ord.id,
            maxPriceBuyers: parsed.maxPriceBuyers,
            totalBuyers: parsed.totalBuyers,
            totalSellers: parsed.totalSellers,
            ordersJson: JSON.stringify(parsed.orders),
          };
        }),
        nowOrders,
      );

      // Record snapshots for all target items + any changed items
      const snapIds = [...new Set([...targetIds, ...changedItemIds])];
      this.db.recordSnapshots(region, snapIds, nowOrders);

      const completedAt = Math.floor(Date.now() / 1000);
      const totalTradesDetected = totalNewTrades + extraTradesDetected;
      const syncStatus =
        orderResponses.length >= targetIds.length * 0.7 ? 'ok' : 'partial';

      this.db.recordSyncRun(
        region,
        startedAt,
        completedAt,
        categories.length,
        orderResponses.length,
        totalTradesDetected,
        syncStatus,
        null,
      );

      state.lastSyncedAt = completedAt;
      state.nextSyncAt = completedAt + Math.floor(POLL_INTERVAL_MS / 1000);
      state.progress = 100;
      state.stage = null;
      state.lastError = null;
    } catch (err) {
      const completedAt = Math.floor(Date.now() / 1000);
      const message =
        err instanceof Error ? err.message : 'Unknown market sync error';
      state.lastError = message;
      state.nextSyncAt = completedAt + 30;
      state.stage = null;
      this.db.recordSyncRun(
        region,
        startedAt,
        completedAt,
        0,
        0,
        0,
        'error',
        message,
      );
    } finally {
      state.syncing = false;
    }
  }

  /**
   * Performs an immediate live refresh for a single outfit (used when opening the detail drawer).
   */
  async refreshSingleOutfit(
    region: RegionCode,
    itemId: number,
  ): Promise<{ priceHistory: Array<{ timestamp: number; price: number }> }> {
    const live = await fetchSingleOutfitLive(region, itemId);
    const nowSec = Math.floor(Date.now() / 1000);
    const existing = this.db.getOutfitById(region, itemId);

    if (live.item) {
      this.db.updateItemDetails(
        region,
        [
          {
            itemId: live.item.id,
            basePrice: live.item.basePrice,
            priceMin: live.item.priceMin,
            priceMax: live.item.priceMax,
            lastSoldPrice: live.item.lastSoldPrice,
            lastSoldTime:
              live.item.lastSoldTime > 0 ? live.item.lastSoldTime : null,
            currentStock: live.item.currentStock,
            totalTrades: live.item.totalTrades,
          },
        ],
        nowSec,
      );
    }

    if (live.orders) {
      const basePrice = live.item?.basePrice || existing?.base_price || 0;
      const priceMax = live.item?.priceMax || existing?.price_max || basePrice;
      const lastSoldPrice =
        live.item?.lastSoldPrice || existing?.last_sold_price || 0;
      const parsed = parseOrderBook(
        live.orders,
        basePrice,
        priceMax,
        lastSoldPrice,
      );
      this.db.updateOrderBooks(
        region,
        [
          {
            itemId,
            maxPriceBuyers: parsed.maxPriceBuyers,
            totalBuyers: parsed.totalBuyers,
            totalSellers: parsed.totalSellers,
            ordersJson: JSON.stringify(parsed.orders),
          },
        ],
        nowSec,
      );
    }

    if (live.item || live.orders) {
      this.db.recordSnapshots(region, [itemId], nowSec);
    }

    return { priceHistory: live.priceHistory };
  }

  getRegionStatus(region: RegionCode): RegionSyncStatus {
    const state = this.getOrInitState(region);
    const nowSec = Math.floor(Date.now() / 1000);
    const rows = this.db.getOutfitsByRegion(region);
    const { observedHours, firstSyncedAt, lastSyncedAt } =
      this.db.getRegionTradeDeltas(region, nowSec);

    let enrichedOutfits = 0;
    let premiumCount = 0;
    let premiumEnrichedCount = 0;

    for (const r of rows) {
      const isPrem = /premium/i.test(r.name);
      const isEnriched = r.orders_synced_at !== null && r.max_price_buyers !== null;
      if (isEnriched) enrichedOutfits++;
      if (isPrem) {
        premiumCount++;
        if (isEnriched) premiumEnrichedCount++;
      }
    }

    const effectiveLastSync = state.lastSyncedAt ?? lastSyncedAt;

    return {
      region,
      syncing: state.syncing,
      stage: state.stage,
      progress: state.progress,
      lastSyncedAt: effectiveLastSync,
      nextSyncAt:
        state.nextSyncAt ??
        (effectiveLastSync
          ? effectiveLastSync + Math.floor(POLL_INTERVAL_MS / 1000)
          : null),
      firstSyncedAt,
      observedHours: Math.round(observedHours * 100) / 100,
      totalOutfits: rows.length,
      enrichedOutfits,
      premiumCount,
      premiumEnrichedCount,
      liveEventsCount: this.db.getLiveEventsCount(region),
      lastError: state.lastError,
    };
  }
}
