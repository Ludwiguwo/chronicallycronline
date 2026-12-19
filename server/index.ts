import { marketHandler, sampleMarket } from './market.js';
import { poolRequest } from './pool.js';
import { eventHandler } from './events.js';
import { outfitId } from '../shared/outfits.js';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import {
  REGIONS,
  VALID_REGIONS,
  type OutfitDetailResponse,
  type OutfitsResponse,
  type RegionCode,
} from '../shared/types.js';
import { MarketDatabase } from './db.js';
import { MarketPoller } from './poller.js';
import {
  buildClassSummaries,
  buildOutfitMetrics,
  type TradeDeltas,
} from './scoring.js';

const PORT = Number(process.env.PORT || 3001);

function parseRegion(raw: unknown): RegionCode | null {
  if (typeof raw === 'string' && VALID_REGIONS.has(raw.toLowerCase())) {
    return raw.toLowerCase() as RegionCode;
  }
  return raw == null ? 'eu' : null;
}

export function createApp(db: MarketDatabase, poller: MarketPoller) {
  const app = express();
  // Keep the new same-origin endpoint outside general CORS and body parsing.
  app.all('/api/grind-pool', async (req, res) => {
    const { status, body } = await poolRequest(db?.pool, {
      method: req.method, query: new URL(req.originalUrl, 'http://localhost').searchParams,
      site: req.get('sec-fetch-site'), type: req.get('content-type'), length: req.get('content-length'), body: req,
    });
    res.set('Cache-Control', 'no-store').status(status).json(body);
  });
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Math.floor(Date.now() / 1000) });
  });

  app.get('/api/regions', (_req, res) => {
    res.json({
      regions: REGIONS.map((r) => ({
        ...r,
        status: poller.getRegionStatus(r.code),
      })),
    });
  });

  app.get('/api/events', async (req, res) => {
    const { status, body } = await eventHandler(new URL(req.originalUrl, 'http://localhost').searchParams);
    res.set('Cache-Control', 'no-store').status(status).json(body);
  });

  app.get('/api/market', async (req, res) => {
    const { status, body } = await marketHandler(new URL(req.originalUrl, 'http://localhost').searchParams, db?.marketVolume);
    res.set('Cache-Control', 'no-store').status(status).json(body);
  });

  app.get('/api/outfits', (req, res) => {
    const region = parseRegion(req.query.region);
    if (!region) return void res.status(400).json({ error: 'Invalid region' });
    void poller.ensureRegionSynced(region);

    const nowSec = Math.floor(Date.now() / 1000);
    const rows = db.getOutfitsByRegion(region);
    const { observedHours, deltasByItem } = db.getRegionTradeDeltas(
      region,
      nowSec,
    );

    const emptyDelta: TradeDeltas = {
      trades1h: 0,
      trades6h: 0,
      trades24h: 0,
      trades7d: 0,
      observedHours,
    };

    const outfits = rows.map((row) =>
      buildOutfitMetrics(
        row,
        deltasByItem.get(row.item_id) ?? emptyDelta,
        nowSec,
      ),
    );

    const classes = buildClassSummaries(outfits, 'premium');
    const recentSales = db.getRecentTradeEvents(region, 40);
    const status = poller.getRegionStatus(region);

    const payload: OutfitsResponse = {
      region,
      status,
      outfits,
      classes,
      recentSales,
      generatedAt: nowSec,
    };

    res.json(payload);
  });

  app.get('/api/outfits/:id', async (req, res) => {
    const region = parseRegion(req.query.region);
    if (!region) return void res.status(400).json({ error: 'Invalid region' });
    const itemId = outfitId(req.params.id);
    if (itemId === null) {
      res.status(400).json({ error: 'Invalid item ID' });
      return;
    }

    const forceLive =
      req.query.refresh === '1' || req.query.refresh === 'true';
    let row = db.getOutfitById(region, itemId);
    if (!row) {
      res.status(404).json({ error: 'Outfit not found in this region' });
      return;
    }

    let priceHistory: Array<{ timestamp: number; price: number }> = [];
    const needsLive =
      forceLive ||
      row.orders_synced_at === null ||
      Math.floor(Date.now() / 1000) - row.orders_synced_at > 180;

    if (needsLive) {
      try {
        const live = await poller.refreshSingleOutfit(region, itemId);
        priceHistory = live.priceHistory;
        row = db.getOutfitById(region, itemId) ?? row;
      } catch {
        // Serve cached row cleanly if upstream live check fails
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const { observedHours, deltasByItem } = db.getRegionTradeDeltas(
      region,
      nowSec,
    );
    const deltas = deltasByItem.get(itemId) ?? {
      trades1h: 0,
      trades6h: 0,
      trades24h: 0,
      trades7d: 0,
      observedHours,
    };

    const payload: OutfitDetailResponse = {
      outfit: buildOutfitMetrics(row, deltas, nowSec),
      snapshots: db.getItemSnapshots(region, itemId, 200),
      priceHistory,
      recentEvents: db.getRecentTradeEvents(region, 25, itemId),
    };

    res.json(payload);
  });

  app.post('/api/sync', (req, res) => {
    const region = parseRegion(req.query.region ?? req.body?.region);
    if (!region) return void res.status(400).json({ error: 'Invalid region' });
    void poller.syncRegion(region, true);
    res.json({ status: poller.getRegionStatus(region) });
  });

  app.get('/api/feed', (req, res) => {
    const region = parseRegion(req.query.region);
    if (!region) return void res.status(400).json({ error: 'Invalid region' });
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    res.json({
      region,
      events: db.getRecentTradeEvents(region, limit),
    });
  });

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

// Only start listening when executed directly (not imported by tests)
const resolvedArg = process.argv[1]
  ? path.resolve(process.argv[1]).replace(/\\/g, '/')
  : '';
const isMain =
  resolvedArg.endsWith('server/index.ts') ||
  resolvedArg.endsWith('server/index.js');

if (isMain) {
  const db = new MarketDatabase();
  const poller = new MarketPoller(db);
  poller.start();
  const marketTimer = setInterval(() => {
    void sampleMarket(db.marketVolume).catch(() => console.warn('Market sampling unavailable'));
  }, 300000);

  const app = createApp(db, poller);
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`[ChronicallyCronline] API server listening on http://127.0.0.1:${PORT}`);
  });

  const shutdown = () => {
    clearInterval(marketTimer);
    poller.stop();
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
