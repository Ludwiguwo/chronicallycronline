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
  gradeBadgeStyle,
  tierBadgeStyle,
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
      {/* Warm Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
      />

      {/* Editorial Drawer Sheet */}
      <aside
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-1)',
          boxShadow: 'var(--shadow-elevated)',
        }}
      >
        {/* Sticky Drawer Header */}
        <div
          className="border-b p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-1)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <OutfitIcon
                iconUrl={outfit.iconUrl}
                name={outfit.name}
                tier={outfit.outfitTier}
                size="lg"
              />
              <div className="min-w-0">
                <h2
                  className="font-serif-display text-lg font-semibold leading-snug"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {outfit.name}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className="rounded-md px-2 py-0.5 font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--ink-2)',
                    }}
                  >
                    {outfit.className}
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 font-medium"
                    style={tierBadgeStyle(outfit.outfitTier)}
                  >
                    {tierLabel(outfit.outfitTier)} · {outfit.cronStones} Crons
                  </span>
                  <span
                    className="font-mono text-[11px]"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    ID #{outfit.id}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 transition hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--ink-3)' }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Quick Actions */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
              style={
                copied
                  ? {
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage-border)',
                      color: 'var(--sage)',
                    }
                  : {
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-2)',
                      color: 'var(--ink-1)',
                    }
              }
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied for Market' : 'Copy Name'}
            </button>

            <button
              type="button"
              onClick={() => onSetActivePo(isActivePo ? null : outfit.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
              style={
                isActivePo
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent-ink)',
                    }
                  : {
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-2)',
                      color: 'var(--ink-2)',
                    }
              }
            >
              <Pin className="h-3.5 w-3.5" />
              {isActivePo ? 'My Active PO' : 'Set as Active PO'}
            </button>

            <button
              type="button"
              onClick={() => onToggleWatch(outfit.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition"
              style={
                isStarred
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent-ink)',
                    }
                  : {
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-2)',
                      color: 'var(--ink-2)',
                    }
              }
            >
              <Star
                className="h-3.5 w-3.5"
                fill={isStarred ? 'currentColor' : 'none'}
              />
              {isStarred ? 'Starred' : 'Watch'}
            </button>

            <button
              type="button"
              onClick={handleLiveRefresh}
              disabled={refreshing}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--ink-1)',
                color: 'var(--bg-canvas)',
              }}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              {refreshing ? 'Checking...' : 'Live Check'}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--crimson-soft)',
                borderColor: 'var(--crimson-border)',
                color: 'var(--crimson)',
              }}
            >
              {error}
            </div>
          )}

          {/* 1. Pre-Order Odds Simulator */}
          <div className="anth-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity
                  className="h-4 w-4"
                  style={{ color: 'var(--accent)' }}
                />
                <h3
                  className="text-xs font-semibold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Pre-Order Fill Odds Simulator
                </h3>
              </div>
              <span
                className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold"
                style={gradeBadgeStyle(outfit.speedGrade)}
              >
                Grade {outfit.speedGrade}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Expected Wait
                </div>
                <div
                  className="mt-1 font-mono text-xl font-bold tabular-nums"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {formatEta(outfit.expectedFillDays, outfit.inStock)}
                </div>
                <div
                  className="mt-0.5 text-[10px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Median: {formatEta(outfit.medianFillDays, outfit.inStock)}
                </div>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Odds / Sale
                </div>
                <div
                  className="mt-1 font-mono text-xl font-bold tabular-nums"
                  style={{ color: 'var(--sage)' }}
                >
                  {formatPct(outfit.oddsPerSale)}
                </div>
                <div
                  className="mt-0.5 text-[10px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {outfit.maxPriceBuyers !== null
                    ? `1 in ${outfit.maxPriceBuyers + 1} lottery`
                    : 'No PO data'}
                </div>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Sales Velocity
                </div>
                <div
                  className="mt-1 font-mono text-xl font-bold tabular-nums"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  {outfit.estimatedSalesPerDay.toFixed(1)}
                  <span
                    className="text-xs font-normal"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    /d
                  </span>
                </div>
                <div
                  className="mt-0.5 text-[10px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Last sold {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                </div>
              </div>
            </div>

            {/* Horizon Probability Bars */}
            <div className="mt-4 space-y-2.5">
              {horizons.map((h) => {
                const pct = h.prob !== null ? Math.round(h.prob * 100) : 0;
                return (
                  <div key={h.label} className="flex items-center gap-3 text-xs">
                    <span className="w-20" style={{ color: 'var(--ink-2)' }}>
                      {h.label}
                    </span>
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--bg-recessed)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor:
                            pct >= 60
                              ? 'var(--sage)'
                              : pct >= 25
                                ? 'var(--accent)'
                                : 'var(--ink-3)',
                        }}
                      />
                    </div>
                    <span
                      className="w-14 text-right font-mono font-semibold tabular-nums"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {formatPct(h.prob)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Observed Counters */}
            <div
              className="mt-4 grid grid-cols-4 gap-2 border-t pt-3 text-center text-[11px]"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div>
                <div style={{ color: 'var(--ink-3)' }}>1h Live</div>
                <div
                  className="font-mono font-semibold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {outfit.trades1h}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-3)' }}>6h Live</div>
                <div
                  className="font-mono font-semibold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {outfit.trades6h}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-3)' }}>24h Live</div>
                <div
                  className="font-mono font-semibold"
                  style={{ color: 'var(--sage)' }}
                >
                  {outfit.trades24h}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-3)' }}>Lifetime</div>
                <div
                  className="font-mono font-semibold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {outfit.totalTrades.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Live Order Book Depth */}
          <div className="anth-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4" style={{ color: 'var(--slate)' }} />
                <h3
                  className="text-xs font-semibold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Live Central Market Order Book
                </h3>
              </div>
              <span
                className="font-mono text-[10px]"
                style={{ color: 'var(--ink-3)' }}
              >
                {outfit.ordersSyncedAt
                  ? `Updated ${formatRelativeTime(outfit.ordersSyncedAt, nowSec)}`
                  : 'Not yet fetched'}
              </span>
            </div>

            {sortedOrders.length === 0 ? (
              <p className="mt-3 text-xs" style={{ color: 'var(--ink-3)' }}>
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
                      className="relative overflow-hidden rounded-xl border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: isTopCompetitive
                          ? 'var(--accent-border)'
                          : 'var(--border-1)',
                      }}
                    >
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 opacity-60"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor:
                            tier.sellers > 0
                              ? 'var(--sage-soft)'
                              : isTopCompetitive
                                ? 'var(--accent-soft)'
                                : 'var(--slate-soft)',
                        }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-mono font-semibold tabular-nums"
                            style={{ color: 'var(--ink-1)' }}
                          >
                            {formatSilver(tier.price)}
                          </span>
                          {isTopCompetitive && (
                            <span
                              className="rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase"
                              style={{
                                backgroundColor: 'var(--accent)',
                                color: '#FAF9F5',
                              }}
                            >
                              Max Bid Tier
                            </span>
                          )}
                          {!isCompetitive && tier.buyers > 0 && (
                            <span
                              className="rounded-full px-2 py-0.5 font-mono text-[9px]"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--ink-3)',
                              }}
                            >
                              Lowball (Skipped)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums">
                          {tier.sellers > 0 && (
                            <span
                              className="font-semibold"
                              style={{ color: 'var(--sage)' }}
                            >
                              {tier.sellers} selling
                            </span>
                          )}
                          <span
                            className={tier.buyers > 0 ? 'font-semibold' : ''}
                            style={{
                              color:
                                tier.buyers > 0 ? 'var(--ink-1)' : 'var(--ink-3)',
                            }}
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
          <div className="anth-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator
                  className="h-4 w-4"
                  style={{ color: 'var(--sage)' }}
                />
                <h3
                  className="text-xs font-semibold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Cron Extraction Calculator
                </h3>
              </div>
              <span
                className="font-mono text-[11px]"
                style={{ color: 'var(--ink-3)' }}
              >
                {outfit.cronStones} Crons · {outfit.valksCry} Valks / box
              </span>
            </div>

            <div
              className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-1)',
              }}
            >
              <label
                htmlFor="cron-target-input"
                className="text-xs font-medium"
                style={{ color: 'var(--ink-2)' }}
              >
                Cron Stones Needed
              </label>
              <div className="flex items-center gap-1.5">
                {[1000, 3000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetCrons(preset)}
                    className="rounded-lg px-2 py-0.5 font-mono text-[10px] font-medium transition"
                    style={
                      targetCrons === preset
                        ? {
                            backgroundColor: 'var(--accent)',
                            color: '#FAF9F5',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--ink-2)',
                          }
                    }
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
                  className="w-24 rounded-lg border px-2 py-1 text-right font-mono text-xs font-semibold focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-2)',
                    color: 'var(--ink-1)',
                  }}
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Boxes Needed
                </div>
                <div
                  className="mt-0.5 font-mono text-base font-bold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {boxesNeeded} box{boxesNeeded === 1 ? '' : 'es'}{' '}
                  <span
                    className="text-xs font-normal"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    ({totalExtractedCrons.toLocaleString()})
                  </span>
                </div>
                <div
                  className="mt-0.5 text-[11px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Est. wait: {formatEta(estDaysForBoxes, outfit.inStock)}
                </div>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-wider"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Market vs NPC (3M)
                </div>
                <div
                  className="mt-0.5 font-mono text-base font-bold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {formatSilver(totalMarketCost)}
                </div>
                <div
                  className="mt-0.5 font-mono text-[11px] font-semibold"
                  style={{
                    color:
                      totalSavings >= 0 ? 'var(--sage)' : 'var(--crimson)',
                  }}
                >
                  {totalSavings >= 0
                    ? `Saves ${formatSilver(totalSavings)} vs NPC`
                    : `${formatSilver(Math.abs(totalSavings))} over NPC`}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Tracked Snapshots & 90-Day Price History Charts */}
          <div className="anth-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp
                  className="h-4 w-4"
                  style={{ color: 'var(--accent)' }}
                />
                <h3
                  className="text-xs font-semibold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--ink-2)' }}
                >
                  History Charts
                </h3>
              </div>
              <div
                className="flex rounded-xl border p-0.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-1)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setChartTab('tracked')}
                  className="rounded-lg px-2.5 py-1 font-medium transition"
                  style={
                    chartTab === 'tracked'
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--ink-1)',
                          boxShadow: 'var(--shadow-card)',
                        }
                      : { color: 'var(--ink-2)' }
                  }
                >
                  PO Queue ({detail?.snapshots.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('price')}
                  className="rounded-lg px-2.5 py-1 font-medium transition"
                  style={
                    chartTab === 'price'
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--ink-1)',
                          boxShadow: 'var(--shadow-card)',
                        }
                      : { color: 'var(--ink-2)' }
                  }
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
                  color="#D97757"
                  valueFormatter={(v) => `${Math.round(v)} POs`}
                  emptyMessage="Snapshots are recorded automatically as queue depth changes. Trend lines appear once multiple snapshots accumulate."
                />
              ) : (
                <MiniLineChart
                  points={(detail?.priceHistory ?? []).map((p) => ({
                    x: p.timestamp,
                    y: p.price,
                  }))}
                  color="#3A5A7E"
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
      <div
        className="flex h-36 items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-2)',
          color: 'var(--ink-3)',
        }}
      >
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
    .map(
      (c, idx) =>
        `${idx === 0 ? 'M' : 'L'}${c.px.toFixed(1)},${c.py.toFixed(1)}`,
    )
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].px.toFixed(1)},${H} L${coords[0].px.toFixed(1)},${H} Z`;
  const gradId = `anth-grad-${color.replace('#', '')}`;

  return (
    <div
      className="rounded-xl border p-3"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-1)',
      }}
    >
      <div
        className="mb-1 flex items-center justify-between font-mono text-[10px]"
        style={{ color: 'var(--ink-3)' }}
      >
        <span>Min: {valueFormatter(minY)}</span>
        <span style={{ color: 'var(--ink-1)' }}>
          Latest: {valueFormatter(points[points.length - 1].y)}
        </span>
        <span>Max: {valueFormatter(maxY)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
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
      <div
        className="mt-1 flex justify-between font-mono text-[10px]"
        style={{ color: 'var(--ink-3)' }}
      >
        <span>{new Date(minX * 1000).toLocaleDateString()}</span>
        <span>{new Date(maxX * 1000).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
