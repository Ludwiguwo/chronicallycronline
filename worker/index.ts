import { marketHandler, sampleMarket } from '../server/market.js';
import { d1Volume } from '../server/marketVolume.js';
import { d1Pool, poolRequest } from '../server/pool.js';
import { eventHandler } from '../server/events.js';
import { outfitId } from '../shared/outfits.js';
import {
  REGIONS,
  VALID_REGIONS,
  type OutfitDetailResponse,
  type OutfitsResponse,
  type RegionCode,
  type RegionSyncStatus,
} from '../shared/types.js';
import {
  buildClassSummaries,
  buildOutfitMetrics,
  type StoredOutfitRow,
  type TradeDeltas,
} from '../server/scoring.js';
import {
  getActiveRegionsWithLastSyncD1,
  getItemSnapshotsD1,
  getRecentTradeEventsD1,
  getRegionLockD1,
  getRegionOutfitsD1,
  getRegionTradeDeltasD1,
} from './d1-store.js';
import {
  fetchPriceHistoryWorker,
  refreshSingleOutfitWorker,
  syncRegionWorker,
} from './sync.js';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const POLL_INTERVAL_SEC = 10 * 60; // Each active region auto-polls every ~10m via 5m cron
const MANUAL_COOLDOWN_SEC = 25;
const DEFAULT_CRON_REGIONS: RegionCode[] = ['eu', 'na'];

function parseRegion(raw: string | null): RegionCode | null {
  if (raw && VALID_REGIONS.has(raw.toLowerCase())) {
    return raw.toLowerCase() as RegionCode;
  }
  return raw === null ? 'eu' : null;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function buildRegionStatus(
  db: D1Database,
  region: RegionCode,
  rows: StoredOutfitRow[],
  nowSec: number,
  deltasMeta?: {
    observedHours: number;
    firstSyncedAt: number | null;
    lastSyncedAt: number | null;
    liveEventsCount: number;
  },
): Promise<RegionSyncStatus> {
  const lock = await getRegionLockD1(db, region);
  const meta = deltasMeta ?? (await getRegionTradeDeltasD1(db, region, nowSec));

  let enrichedOutfits = 0;
  let premiumCount = 0;
  let premiumEnrichedCount = 0;

  for (const r of rows) {
    const isPrem = /premium/i.test(r.name);
    const isEnriched =
      r.orders_synced_at !== null && r.max_price_buyers !== null;
    if (isEnriched) enrichedOutfits++;
    if (isPrem) {
      premiumCount++;
      if (isEnriched) premiumEnrichedCount++;
    }
  }

  const syncing = Boolean(lock && lock.locked_until > nowSec);

  return {
    region,
    syncing,
    stage: syncing ? lock?.stage ?? `Syncing ${region.toUpperCase()}...` : null,
    progress: syncing ? lock?.progress ?? 35 : 100,
    lastSyncedAt: meta.lastSyncedAt,
    nextSyncAt: meta.lastSyncedAt
      ? meta.lastSyncedAt + POLL_INTERVAL_SEC
      : null,
    firstSyncedAt: meta.firstSyncedAt,
    observedHours: Math.round(meta.observedHours * 100) / 100,
    totalOutfits: rows.length,
    enrichedOutfits,
    premiumCount,
    premiumEnrichedCount,
    liveEventsCount: meta.liveEventsCount,
    lastError: lock?.last_error ?? null,
  };
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/grind-pool') {
      const { status, body } = await poolRequest(d1Pool(env.DB), {
        method: request.method, query: url.searchParams, site: request.headers.get('sec-fetch-site'),
        type: request.headers.get('content-type'), length: request.headers.get('content-length'), body: request.body,
      });
      return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    }

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        runtime: 'cloudflare-workers',
        timestamp: Math.floor(Date.now() / 1000),
      });
    }

    if (url.pathname === '/api/regions' && request.method === 'GET') {
      const nowSec = Math.floor(Date.now() / 1000);
      const active = await getActiveRegionsWithLastSyncD1(env.DB);
      const activeMap = new Map(active.map((a) => [a.region, a.lastSyncedAt]));

      return jsonResponse({
        regions: REGIONS.map((r) => ({
          ...r,
          lastSyncedAt: activeMap.get(r.code) ?? null,
        })),
        timestamp: nowSec,
      });
    }

    if (url.pathname === '/api/events' && request.method === 'GET') {
      const { status, body } = await eventHandler(url.searchParams);
      return jsonResponse(body, status);
    }

    if (url.pathname === '/api/market' && request.method === 'GET') {
      const { status, body } = await marketHandler(url.searchParams, env?.DB && d1Volume(env.DB));
      return jsonResponse(body, status);
    }

    if (url.pathname === '/api/outfits' && request.method === 'GET') {
      const region = parseRegion(url.searchParams.get('region'));
      if (!region || url.searchParams.getAll('region').length > 1) return jsonResponse({ error: 'Invalid region' }, 400);
      const nowSec = Math.floor(Date.now() / 1000);

      const [rows, deltasMeta, recentSales] = await Promise.all([
        getRegionOutfitsD1(env.DB, region),
        getRegionTradeDeltasD1(env.DB, region, nowSec),
        getRecentTradeEventsD1(env.DB, region, 40),
      ]);

      const isStale =
        rows.length === 0 ||
        !deltasMeta.lastSyncedAt ||
        nowSec - deltasMeta.lastSyncedAt >= POLL_INTERVAL_SEC;

      // Kick off non-blocking background sync via ctx.waitUntil if cold or stale
      if (isStale) {
        ctx.waitUntil(syncRegionWorker(env.DB, region));
      }

      const status = await buildRegionStatus(
        env.DB,
        region,
        rows,
        nowSec,
        deltasMeta,
      );

      // Reflect immediate syncing state if we just launched a cold-start sync
      if (rows.length === 0 && !status.syncing) {
        status.syncing = true;
        status.stage = `Fetching ${region.toUpperCase()} Pearl outfit catalog...`;
        status.progress = 15;
      }

      const emptyDelta: TradeDeltas = {
        trades1h: 0,
        trades6h: 0,
        trades24h: 0,
        trades7d: 0,
        observedHours: deltasMeta.observedHours,
      };

      const outfits = rows.map((row) =>
        buildOutfitMetrics(
          row,
          deltasMeta.deltasByItem.get(row.item_id) ?? emptyDelta,
          nowSec,
        ),
      );

      const payload: OutfitsResponse = {
        region,
        status,
        outfits,
        classes: buildClassSummaries(outfits, 'premium'),
        recentSales,
        generatedAt: nowSec,
      };

      return jsonResponse(payload);
    }

    // Single outfit detail: GET /api/outfits/:id
    const detailMatch = url.pathname.match(/^\/api\/outfits\/([^/]+)\/?$/);
    if (detailMatch && request.method === 'GET') {
      const region = parseRegion(url.searchParams.get('region'));
      if (!region || url.searchParams.getAll('region').length > 1) return jsonResponse({ error: 'Invalid region' }, 400);
      const itemId = outfitId(detailMatch[1]);
      if (itemId === null) return jsonResponse({ error: 'Invalid item ID' }, 400);
      const forceLive =
        url.searchParams.get('refresh') === '1' ||
        url.searchParams.get('refresh') === 'true';

      const rows = await getRegionOutfitsD1(env.DB, region);
      let row = rows.find((r) => r.item_id === itemId) ?? null;
      if (!row) {
        return jsonResponse({ error: 'Outfit not found in this region' }, 404);
      }

      const nowSec = Math.floor(Date.now() / 1000);
      let priceHistory: Array<{ timestamp: number; price: number }> = [];
      const needsLive =
        forceLive ||
        row.orders_synced_at === null ||
        nowSec - row.orders_synced_at > 180;

      if (needsLive) {
        try {
          const live = await refreshSingleOutfitWorker(env.DB, region, row);
          row = live.updatedRow;
          priceHistory = live.priceHistory;
        } catch {
          // Serve cached data cleanly if upstream live check fails
        }
      } else {
        try {
          priceHistory = await fetchPriceHistoryWorker(region, itemId);
        } catch {
          priceHistory = [];
        }
      }

      const [deltasMeta, snapshots, recentEvents] = await Promise.all([
        getRegionTradeDeltasD1(env.DB, region, nowSec),
        getItemSnapshotsD1(env.DB, region, itemId, 200),
        getRecentTradeEventsD1(env.DB, region, 25, itemId),
      ]);

      const deltas = deltasMeta.deltasByItem.get(itemId) ?? {
        trades1h: 0,
        trades6h: 0,
        trades24h: 0,
        trades7d: 0,
        observedHours: deltasMeta.observedHours,
      };

      const payload: OutfitDetailResponse = {
        outfit: buildOutfitMetrics(row, deltas, nowSec),
        snapshots,
        priceHistory,
        recentEvents,
      };

      return jsonResponse(payload);
    }

    if (url.pathname === '/api/sync' && request.method === 'POST') {
      const region = parseRegion(url.searchParams.get('region'));
      if (!region || url.searchParams.getAll('region').length > 1) return jsonResponse({ error: 'Invalid region' }, 400);
      const wait = url.searchParams.get('wait') === '1';
      const nowSec = Math.floor(Date.now() / 1000);
      const deltasMeta = await getRegionTradeDeltasD1(env.DB, region, nowSec);

      const cooldownActive =
        deltasMeta.lastSyncedAt !== null &&
        nowSec - deltasMeta.lastSyncedAt < MANUAL_COOLDOWN_SEC;

      if (!cooldownActive) {
        if (wait) {
          await syncRegionWorker(env.DB, region);
        } else {
          ctx.waitUntil(syncRegionWorker(env.DB, region));
        }
      }

      const rows = await getRegionOutfitsD1(env.DB, region);
      const status = await buildRegionStatus(env.DB, region, rows, nowSec);
      if (!wait && !cooldownActive) {
        status.syncing = true;
        status.stage = `Refreshing ${region.toUpperCase()} Central Market...`;
      }
      return jsonResponse({ status });
    }

    if (url.pathname === '/api/feed' && request.method === 'GET') {
      const region = parseRegion(url.searchParams.get('region'));
      if (!region || url.searchParams.getAll('region').length > 1) return jsonResponse({ error: 'Invalid region' }, 400);
      const limit = Math.min(
        100,
        Math.max(1, Number(url.searchParams.get('limit')) || 50),
      );
      const events = await getRecentTradeEventsD1(env.DB, region, limit);
      return jsonResponse({ region, events });
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    // Serve Vite built static SPA assets
    return env.ASSETS.fetch(request);
  },

  /**
   * Cron Trigger (runs every 5 minutes in Cloudflare):
   * Picks the stalest active region (EU, NA, plus any other region visited by users)
   * and syncs it within a single Worker invocation to stay well inside Free Tier limits.
   */
  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(sampleMarket(d1Volume(env.DB)).catch(() => console.warn('Market sampling unavailable')));
    ctx.waitUntil(
      (async () => {
        const synced = await getActiveRegionsWithLastSyncD1(env.DB);
        const lastByRegion = new Map<RegionCode, number>(
          synced.map((s) => [s.region, s.lastSyncedAt]),
        );

        const candidates = new Set<RegionCode>(DEFAULT_CRON_REGIONS);
        for (const r of lastByRegion.keys()) {
          if (VALID_REGIONS.has(r)) candidates.add(r);
        }

        // Sync the stalest active region on this 5-minute tick
        let stalestRegion: RegionCode = 'eu';
        let oldestTs = Number.POSITIVE_INFINITY;
        for (const reg of candidates) {
          const ts = lastByRegion.get(reg) ?? 0;
          if (ts < oldestTs) {
            oldestTs = ts;
            stalestRegion = reg;
          }
        }

        await syncRegionWorker(env.DB, stalestRegion);
      })(),
    );
  },
};
