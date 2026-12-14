import { useEffect, useState } from 'react';
import {
  Activity,
  Calculator,
  Check,
  Copy,
  Layers,
  Pin,
  RefreshCw,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  NPC_CRON_PRICE,
  type OutfitDetailResponse,
  type OutfitMetrics,
  type RegionCode,
} from '@shared/types';
import { fetchOutfitDetail } from '../lib/api';
import {
  formatEta,
  formatPct,
  formatRelativeTime,
  formatSilver,
  gradeBadgeClasses,
  tierBadgeClasses,
  tierLabel,
} from '../lib/format';
import { OutfitIcon } from './OutfitIcon';

interface OutfitDrawerProps {
  region: RegionCode;
  initialOutfit: OutfitMetrics | null;
  onClose: () => void;
  onOutfitUpdated: (updated: OutfitMetrics) => void;
  onToggleWatch: (id: number) => void;
  onSetActivePo: (id: number | null) => void;
  isStarred: boolean;
  isActivePo: boolean;
  nowSec: number;
}

export function OutfitDrawer({
  region,
  initialOutfit,
  onClose,
  onOutfitUpdated,
  onToggleWatch,
  onSetActivePo,
  isStarred,
  isActivePo,
  nowSec,
}: OutfitDrawerProps) {
  const [detail, setDetail] = useState<OutfitDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [targetCrons, setTargetCrons] = useState(3000);
  const [chartTab, setChartTab] = useState<'tracked' | 'price'>('tracked');

  useEffect(() => {
    if (!initialOutfit) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchOutfitDetail(region, initialOutfit.id, false)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        onOutfitUpdated(res.outfit);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load details');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [region, initialOutfit?.id]);

  useEffect(() => {
    if (!initialOutfit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialOutfit, onClose]);

  if (!initialOutfit) return null;

  const outfit = detail?.outfit ?? initialOutfit;

  const handleLiveRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetchOutfitDetail(region, outfit.id, true);
      setDetail(res);
      onOutfitUpdated(res.outfit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live refresh failed');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopy = () => {
    void navigator.clipboard.writeText(outfit.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  // Fill probabilities for 1d, 3d, 7d, 14d
  const fillRate =
    outfit.maxPriceBuyers !== null
      ? outfit.estimatedSalesPerDay / (outfit.maxPriceBuyers + 1)
      : null;

  const horizons = [
    { label: '24 Hours', days: 1 },
    { label: '3 Days', days: 3 },
    { label: '7 Days', days: 7 },
    { label: '14 Days', days: 14 },
  ].map((h) => ({
    ...h,
    prob: outfit.inStock
      ? 1
      : fillRate !== null
        ? 1 - Math.exp(-fillRate * h.days)
        : null,
  }));

  // Cron calculator math
  const boxesNeeded = Math.max(
    1,
    Math.ceil(Math.max(1, targetCrons) / Math.max(1, outfit.cronStones)),
  );
  const totalExtractedCrons = boxesNeeded * outfit.cronStones;
  const totalMarketCost = boxesNeeded * outfit.effectiveBidPrice;
  const totalNpcCost = totalExtractedCrons * NPC_CRON_PRICE;
  const totalSavings = totalNpcCost - totalMarketCost;
  const estDaysForBoxes =
    outfit.expectedFillDays !== null ? boxesNeeded * outfit.expectedFillDays : null;

  // Order book ladder sorting
  const sortedOrders = [...outfit.orders].sort((a, b) => b.price - a.price);
  const maxOrderCount = Math.max(
    1,
    ...sortedOrders.map((o) => Math.max(o.buyers, o.sellers)),
  );
  const competitiveFloor = Math.min(
    outfit.priceMax || outfit.basePrice,
    Math.round(outfit.basePrice * 1.05),
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0d1018] shadow-2xl">
        {/* Sticky Drawer Header */}
        <div className="border-b border-white/[0.08] bg-[#10141f] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <OutfitIcon
                iconUrl={outfit.iconUrl}
                name={outfit.name}
                tier={outfit.outfitTier}
                size="lg"
              />
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-snug text-white">
                  {outfit.name}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded bg-white/[0.07] px-2 py-0.5 font-semibold text-zinc-200">
                    {outfit.className}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-semibold ${tierBadgeClasses(outfit.outfitTier)}`}
                  >
                    {tierLabel(outfit.outfitTier)} · {outfit.cronStones} Crons
                  </span>
                  <span className="font-mono text-zinc-500">ID #{outfit.id}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Quick Action Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                copied
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/[0.05] text-zinc-200 hover:border-amber-500/40 hover:text-amber-200'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied for Market!' : 'Copy Name'}
            </button>

            <button
              type="button"
              onClick={() => onSetActivePo(isActivePo ? null : outfit.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                isActivePo
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-amber-500/40'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              {isActivePo ? 'My Active PO' : 'Set as My Active PO'}
            </button>

            <button
              type="button"
              onClick={() => onToggleWatch(outfit.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                isStarred
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20'
              }`}
            >
              <Star className="h-3.5 w-3.5" fill={isStarred ? 'currentColor' : 'none'} />
              {isStarred ? 'Starred' : 'Watch'}
            </button>

            <button
              type="button"
              onClick={handleLiveRefresh}
              disabled={refreshing}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Checking...' : 'Live Check'}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* 1. Pre-Order Odds Simulator */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121622] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Pre-Order Fill Odds Simulator
                </h3>
              </div>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${gradeBadgeClasses(outfit.speedGrade)}`}
              >
                Grade {outfit.speedGrade}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
                <div className="text-[10px] uppercase text-zinc-500">
                  Expected Wait
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold text-white">
                  {formatEta(outfit.expectedFillDays, outfit.inStock)}
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-500">
                  Median: {formatEta(outfit.medianFillDays, outfit.inStock)}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
                <div className="text-[10px] uppercase text-zinc-500">
                  Your Odds / Sale
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold text-emerald-400">
                  {formatPct(outfit.oddsPerSale)}
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-500">
                  {outfit.maxPriceBuyers !== null
                    ? `1 in ${outfit.maxPriceBuyers + 1} lottery`
                    : 'No PO data'}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
                <div className="text-[10px] uppercase text-zinc-500">
                  Sales Velocity
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold text-amber-300">
                  {outfit.estimatedSalesPerDay.toFixed(1)}
                  <span className="text-xs font-normal text-zinc-500">/d</span>
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-500">
                  Last sold {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                </div>
              </div>
            </div>

            {/* Horizon Probability Bars */}
            <div className="mt-4 space-y-2">
              {horizons.map((h) => {
                const pct = h.prob !== null ? Math.round(h.prob * 100) : 0;
                return (
                  <div key={h.label} className="flex items-center gap-3 text-xs">
                    <span className="w-20 text-zinc-400">{h.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800/90">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          pct >= 60
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : pct >= 25
                              ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                              : 'bg-zinc-500'
                        }`}
                        style={{ width: `${Math.max(2, pct)}%` }}
                      />
                    </div>
                    <span className="w-14 text-right font-mono font-semibold text-zinc-200 tabular-nums">
                      {formatPct(h.prob)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Observed Rolling Counters */}
            <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/[0.06] pt-3 text-center text-[11px]">
              <div>
                <div className="text-zinc-500">1h Live</div>
                <div className="font-mono font-bold text-zinc-200">
                  {outfit.trades1h}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">6h Live</div>
                <div className="font-mono font-bold text-zinc-200">
                  {outfit.trades6h}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">24h Live</div>
                <div className="font-mono font-bold text-emerald-300">
                  {outfit.trades24h}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Lifetime</div>
                <div className="font-mono font-bold text-zinc-200">
                  {outfit.totalTrades.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Live Order Book Depth */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121622] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sky-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Live Central Market Order Book
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                {outfit.ordersSyncedAt
                  ? `Updated ${formatRelativeTime(outfit.ordersSyncedAt, nowSec)}`
                  : 'Not yet fetched'}
              </span>
            </div>

            {sortedOrders.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                {loading
                  ? 'Fetching live order book...'
                  : 'No active buy/sell tiers reported.'}
              </p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {sortedOrders.map((tier, idx) => {
                  const isCompetitive =
                    tier.price >= competitiveFloor && tier.buyers > 0;
                  const isTopCompetitive =
                    isCompetitive &&
                    sortedOrders.findIndex(
                      (t) => t.price >= competitiveFloor && t.buyers > 0,
                    ) === idx;
                  const widthPct = Math.max(
                    3,
                    Math.round(
                      (Math.max(tier.buyers, tier.sellers) / maxOrderCount) * 100,
                    ),
                  );

                  return (
                    <div
                      key={`${tier.price}-${idx}`}
                      className={`relative overflow-hidden rounded-lg border px-3 py-2 text-xs ${
                        isTopCompetitive
                          ? 'border-amber-500/40 bg-amber-500/[0.07]'
                          : 'border-white/[0.05] bg-[#0a0d14]'
                      }`}
                    >
                      <div
                        className={`pointer-events-none absolute inset-y-0 left-0 ${
                          tier.sellers > 0
                            ? 'bg-emerald-500/15'
                            : isTopCompetitive
                              ? 'bg-amber-500/15'
                              : 'bg-sky-500/10'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-zinc-100 tabular-nums">
                            {formatSilver(tier.price)}
                          </span>
                          {isTopCompetitive && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
                              Max Bid Tier
                            </span>
                          )}
                          {!isCompetitive && tier.buyers > 0 && (
                            <span className="rounded bg-zinc-700/60 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                              Lowball (Skipped)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums">
                          {tier.sellers > 0 && (
                            <span className="font-bold text-emerald-400">
                              {tier.sellers} selling
                            </span>
                          )}
                          <span
                            className={
                              tier.buyers > 0 ? 'font-bold text-zinc-100' : 'text-zinc-600'
                            }
                          >
                            {tier.buyers} PO{tier.buyers === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Cron Stone & Valks' Cry Calculator */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121622] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Cron Extraction Calculator
                </h3>
              </div>
              <span className="font-mono text-[11px] text-zinc-400">
                {outfit.cronStones} Crons · {outfit.valksCry} Valks / box
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0a0d14] px-3 py-2">
              <label
                htmlFor="cron-target-input"
                className="text-xs font-medium text-zinc-300"
              >
                Cron Stones Needed:
              </label>
              <div className="flex items-center gap-1.5">
                {[1000, 3000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetCrons(preset)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
                      targetCrons === preset
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
                <input
                  id="cron-target-input"
                  type="number"
                  min={100}
                  max={500000}
                  step={500}
                  value={targetCrons}
                  onChange={(e) =>
                    setTargetCrons(Math.max(1, Number(e.target.value) || 0))
                  }
                  className="w-24 rounded-lg border border-white/10 bg-[#121622] px-2 py-1 text-right font-mono text-xs font-bold text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
                <div className="text-[10px] uppercase text-zinc-500">
                  Boxes Needed
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-white">
                  {boxesNeeded} box{boxesNeeded === 1 ? '' : 'es'}{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    ({totalExtractedCrons.toLocaleString()} Crons)
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">
                  Est. time: {formatEta(estDaysForBoxes, outfit.inStock)}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
                <div className="text-[10px] uppercase text-zinc-500">
                  Market Cost vs NPC (3M)
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-white">
                  {formatSilver(totalMarketCost)}
                </div>
                <div
                  className={`mt-0.5 font-mono text-[11px] font-semibold ${
                    totalSavings >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {totalSavings >= 0
                    ? `Saves ${formatSilver(totalSavings)} vs Blacksmith`
                    : `Costs ${formatSilver(Math.abs(totalSavings))} MORE than NPC`}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Tracked Snapshots & 90-Day Price History Chart */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121622] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  History Charts
                </h3>
              </div>
              <div className="flex rounded-lg border border-white/[0.07] bg-[#0a0d14] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setChartTab('tracked')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    chartTab === 'tracked'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  PO Queue ({detail?.snapshots.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('price')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    chartTab === 'price'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  90d Price ({detail?.priceHistory.length ?? 0})
                </button>
              </div>
            </div>

            <div className="mt-3">
              {chartTab === 'tracked' ? (
                <MiniLineChart
                  points={(detail?.snapshots ?? [])
                    .filter((s) => s.maxPriceBuyers !== null)
                    .map((s) => ({
                      x: s.recordedAt,
                      y: s.maxPriceBuyers ?? 0,
                    }))}
                  color="#fbbf24"
                  valueFormatter={(v) => `${Math.round(v)} POs`}
                  emptyMessage="Snapshots are recorded every 5 minutes while BDOcRONS runs. Queue trends will appear automatically as snapshots accumulate."
                />
              ) : (
                <MiniLineChart
                  points={(detail?.priceHistory ?? []).map((p) => ({
                    x: p.timestamp,
                    y: p.price,
                  }))}
                  color="#38bdf8"
                  valueFormatter={(v) => formatSilver(v)}
                  emptyMessage={
                    loading
                      ? 'Loading 90-day price history...'
                      : 'No 90-day price history returned for this item.'
                  }
                />
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function MiniLineChart({
  points,
  color,
  valueFormatter,
  emptyMessage,
}: {
  points: Array<{ x: number; y: number }>;
  color: string;
  valueFormatter: (v: number) => string;
  emptyMessage: string;
}) {
  if (points.length < 2) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0a0d14] px-4 text-center text-xs text-zinc-500">
        {emptyMessage}
      </div>
    );
  }

  const W = 480;
  const H = 140;
  const PAD_X = 10;
  const PAD_Y = 16;

  const minX = points[0].x;
  const maxX = Math.max(minX + 1, points[points.length - 1].x);
  const ys = points.map((p) => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const rangeY = Math.max(1, maxY - minY);

  const coords = points.map((p) => {
    const px = PAD_X + ((p.x - minX) / (maxX - minX)) * (W - PAD_X * 2);
    const py =
      maxY === minY
        ? H / 2
        : H - PAD_Y - ((p.y - minY) / rangeY) * (H - PAD_Y * 2);
    return { px, py };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.px.toFixed(1)},${c.py.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].px.toFixed(1)},${H} L${coords[0].px.toFixed(1)},${H} Z`;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#0a0d14] p-3">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-zinc-400">
        <span>Min: {valueFormatter(minY)}</span>
        <span>Latest: {valueFormatter(points[points.length - 1].y)}</span>
        <span>Max: {valueFormatter(maxY)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full overflow-visible">
        <defs>
          <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#grad-${color})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={coords[coords.length - 1].px}
          cy={coords[coords.length - 1].py}
          r="3.5"
          fill={color}
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-500">
        <span>{new Date(minX * 1000).toLocaleDateString()}</span>
        <span>{new Date(maxX * 1000).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
