import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Pin,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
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

interface TopPicksProps {
  topPicks: OutfitMetrics[];
  inStockItems: OutfitMetrics[];
  zeroPoActiveItems: OutfitMetrics[];
  activePoOutfit: OutfitMetrics | null;
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  onToggleWatch: (id: number) => void;
  onSetActivePo: (id: number | null) => void;
  watchlist: Set<number>;
  nowSec: number;
  tierHeading: string;
}

export function TopPicks({
  topPicks,
  inStockItems,
  zeroPoActiveItems,
  activePoOutfit,
  onSelectOutfit,
  onToggleWatch,
  onSetActivePo,
  watchlist,
  nowSec,
  tierHeading,
}: TopPicksProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const handleCopy = (e: React.MouseEvent, outfit: OutfitMetrics) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(outfit.name);
    setCopiedId(outfit.id);
    setTimeout(
      () => setCopiedId((prev) => (prev === outfit.id ? null : prev)),
      1600,
    );
  };

  const bestPick = topPicks[0] ?? null;

  const activePoSpeedup =
    activePoOutfit &&
    bestPick &&
    activePoOutfit.id !== bestPick.id &&
    activePoOutfit.expectedFillDays !== null &&
    bestPick.expectedFillDays !== null &&
    bestPick.expectedFillDays > 0 &&
    activePoOutfit.expectedFillDays > bestPick.expectedFillDays * 1.15
      ? activePoOutfit.expectedFillDays / bestPick.expectedFillDays
      : null;

  return (
    <section className="space-y-5">
      {/* Instant Buy Alert */}
      {inStockItems.length > 0 && (
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: 'var(--sage-soft)',
            borderColor: 'var(--sage-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--sage)', color: '#FAF9F5' }}
              >
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--sage)' }}
                >
                  Instant Buy Available — {inStockItems.length} Outfit
                  {inStockItems.length > 1 ? 's' : ''} In Stock
                </p>
                <p className="text-xs" style={{ color: 'var(--ink-2)' }}>
                  Listed directly on the Central Market right now with zero wait.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {inStockItems.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectOutfit(item)}
                  className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--sage-border)',
                    color: 'var(--ink-1)',
                  }}
                >
                  <span>{item.name}</span>
                  <span
                    className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                    }}
                  >
                    {item.currentStock || item.totalSellers} avail
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active PO Comparison Banner */}
      {activePoOutfit && (
        <div
          className="anth-card rounded-2xl px-4 py-3"
          style={{ borderColor: 'var(--accent-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Pin className="h-3 w-3" />
                Active PO
              </span>
              <button
                type="button"
                onClick={() => onSelectOutfit(activePoOutfit)}
                className="font-semibold underline-offset-2 hover:underline"
                style={{ color: 'var(--ink-1)' }}
              >
                {activePoOutfit.name}
              </button>
              <span className="font-mono" style={{ color: 'var(--ink-3)' }}>
                ({activePoOutfit.maxPriceBuyers ?? '—'} POs ·{' '}
                {formatEta(activePoOutfit.expectedFillDays, activePoOutfit.inStock)}{' '}
                ETA)
              </span>

              {activePoSpeedup && bestPick && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage-border)',
                    color: 'var(--sage)',
                  }}
                >
                  <ArrowRight className="h-3 w-3" />
                  Switch to{' '}
                  <button
                    type="button"
                    onClick={() => onSelectOutfit(bestPick)}
                    className="font-semibold underline underline-offset-2"
                  >
                    {bestPick.name}
                  </button>{' '}
                  for{' '}
                  <strong className="font-mono">
                    {activePoSpeedup >= 2
                      ? `${activePoSpeedup.toFixed(1)}× faster`
                      : `${Math.round((activePoSpeedup - 1) * 100)}% faster`}
                  </strong>{' '}
                  fills
                </span>
              )}

              {bestPick && activePoOutfit.id === bestPick.id && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage-border)',
                    color: 'var(--sage)',
                  }}
                >
                  <Check className="h-3 w-3" />
                  Already on the #1 fastest pick
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSetActivePo(null)}
              className="text-[11px] font-medium hover:underline"
              style={{ color: 'var(--ink-3)' }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Editorial Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: 'var(--accent)' }}
          >
            {tierHeading}
          </p>
          <h2
            className="font-serif-display mt-1 text-2xl font-medium sm:text-3xl"
            style={{ color: 'var(--ink-1)' }}
          >
            Fastest outfit boxes to pre-order right now
          </h2>
          <p
            className="mt-1 max-w-2xl text-sm"
            style={{ color: 'var(--ink-2)' }}
          >
            Ranked by expected wait time—balancing live selling frequency against active max-price pre-order queues under BDO&apos;s{' '}
            <span className="font-mono text-xs">1/(N+1)</span> lottery.
          </p>
        </div>

        {zeroPoActiveItems.length > 0 && (
          <div
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--sage-soft)',
              borderColor: 'var(--sage-border)',
              color: 'var(--sage)',
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {zeroPoActiveItems.length} active box
              {zeroPoActiveItems.length > 1 ? 'es' : ''} with{' '}
              <strong>0 max-price POs</strong> (sold &lt;24h)
            </span>
          </div>
        )}
      </div>

      {/* Top 3 Editorial Spotlight Cards */}
      {topPicks.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {topPicks.slice(0, 3).map((outfit, idx) => {
            const isFirst = idx === 0;
            const isStarred = watchlist.has(outfit.id);
            const isMyPo = activePoOutfit?.id === outfit.id;
            const lowballCount =
              outfit.totalBuyers !== null && outfit.maxPriceBuyers !== null
                ? Math.max(0, outfit.totalBuyers - outfit.maxPriceBuyers)
                : 0;

            return (
              <div
                key={outfit.id}
                onClick={() => onSelectOutfit(outfit)}
                className="anth-card group flex cursor-pointer flex-col justify-between rounded-2xl p-5 transition-all duration-150 hover:-translate-y-0.5"
                style={{
                  borderColor: isFirst ? 'var(--accent-border)' : 'var(--border-1)',
                  borderWidth: isFirst ? '1.5px' : '1px',
                }}
              >
                <div>
                  {/* Rank Tag & Quick Actions */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
                        style={
                          isFirst
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: '#FAF9F5',
                              }
                            : {
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--ink-2)',
                              }
                        }
                      >
                        #{idx + 1}{' '}
                        {isFirst
                          ? 'Fastest Pick'
                          : idx === 1
                            ? 'Runner Up'
                            : 'Strong Pick'}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={tierBadgeStyle(outfit.outfitTier)}
                      >
                        {tierLabel(outfit.outfitTier)} · {outfit.cronStones}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        title={
                          isMyPo
                            ? 'Unset active PO'
                            : 'Track as my active BDO pre-order'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetActivePo(isMyPo ? null : outfit.id);
                        }}
                        className="rounded-lg p-1.5 transition"
                        style={{
                          backgroundColor: isMyPo
                            ? 'var(--accent-soft)'
                            : 'transparent',
                          color: isMyPo ? 'var(--accent)' : 'var(--ink-3)',
                        }}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={
                          isStarred ? 'Remove from watchlist' : 'Add to watchlist'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatch(outfit.id);
                        }}
                        className="rounded-lg p-1.5 transition"
                        style={{
                          color: isStarred ? 'var(--accent)' : 'var(--ink-3)',
                        }}
                      >
                        <Star
                          className="h-3.5 w-3.5"
                          fill={isStarred ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Icon + Title */}
                  <div className="mt-4 flex items-start gap-3">
                    <OutfitIcon
                      iconUrl={outfit.iconUrl}
                      name={outfit.name}
                      tier={outfit.outfitTier}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <h3
                        className="truncate text-[15px] font-semibold leading-snug"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {outfit.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className="rounded-md px-1.5 py-0.5 font-medium"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--ink-2)',
                          }}
                        >
                          {outfit.className}
                        </span>
                        <span
                          className="font-mono text-[11px]"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          {outfit.totalTrades.toLocaleString()} trades
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Primary Metric Panel */}
                  <div
                    className="mt-4 flex items-end justify-between rounded-xl border px-3.5 py-3"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-1)',
                    }}
                  >
                    <div>
                      <div
                        className="text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Est. Fill Wait
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span
                          className="font-mono text-2xl font-bold tracking-tight tabular-nums"
                          style={{ color: 'var(--ink-1)' }}
                        >
                          {formatEta(outfit.expectedFillDays, outfit.inStock)}
                        </span>
                        <span
                          className="rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                          style={gradeBadgeStyle(outfit.speedGrade)}
                        >
                          {outfit.speedGrade}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className="text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        24h Fill Odds
                      </div>
                      <div
                        className="mt-0.5 font-mono text-lg font-bold tabular-nums"
                        style={{ color: 'var(--sage)' }}
                      >
                        {formatPct(outfit.fillProb24h)}
                      </div>
                    </div>
                  </div>

                  {/* 3-Column Sub-Metrics */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div
                      className="rounded-xl border px-2 py-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-1)',
                      }}
                    >
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Max POs
                      </div>
                      <div
                        className="font-mono text-sm font-bold tabular-nums"
                        style={{
                          color:
                            outfit.maxPriceBuyers === 0
                              ? 'var(--sage)'
                              : (outfit.maxPriceBuyers ?? 999) <= 10
                                ? 'var(--ochre)'
                                : 'var(--ink-1)',
                        }}
                      >
                        {outfit.maxPriceBuyers ?? '—'}
                      </div>
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {outfit.oddsPerSale !== null
                          ? `${formatPct(outfit.oddsPerSale)}/sale`
                          : lowballCount > 0
                            ? `${lowballCount} low`
                            : '—'}
                      </div>
                    </div>

                    <div
                      className="rounded-xl border px-2 py-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-1)',
                      }}
                    >
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Sales / Day
                      </div>
                      <div
                        className="flex items-center justify-center gap-1 font-mono text-sm font-bold tabular-nums"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        <TrendingUp
                          className="h-3 w-3"
                          style={{ color: 'var(--accent)' }}
                        />
                        {outfit.estimatedSalesPerDay.toFixed(1)}
                      </div>
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {outfit.trades24h > 0
                          ? `+${outfit.trades24h} live`
                          : outfit.velocitySource === 'live'
                            ? 'Live 24h'
                            : 'Recency est.'}
                      </div>
                    </div>

                    <div
                      className="rounded-xl border px-2 py-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-1)',
                      }}
                    >
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Last Sold
                      </div>
                      <div
                        className="font-mono text-xs font-semibold leading-5 tabular-nums"
                        style={{
                          color:
                            outfit.hoursSinceLastSale !== null &&
                            outfit.hoursSinceLastSale <= 2
                              ? 'var(--sage)'
                              : 'var(--ink-1)',
                        }}
                      >
                        {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                      </div>
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {formatSilver(outfit.effectiveBidPrice)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div
                  className="mt-4 flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: 'var(--border-1)' }}
                >
                  <div className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                    <span
                      className="font-mono font-semibold"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {formatSilver(outfit.silverPerCron)}
                    </span>
                    /Cron
                    {outfit.savingsPctVsNpc !== null &&
                      outfit.savingsPctVsNpc > 0 && (
                        <span
                          className="ml-1.5 font-medium"
                          style={{ color: 'var(--sage)' }}
                        >
                          −{outfit.savingsPctVsNpc}% vs NPC
                        </span>
                      )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, outfit)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition"
                    style={
                      copiedId === outfit.id
                        ? {
                            backgroundColor: 'var(--sage-soft)',
                            borderColor: 'var(--sage-border)',
                            color: 'var(--sage)',
                          }
                        : {
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-2)',
                            color: 'var(--ink-1)',
                          }
                    }
                  >
                    {copiedId === outfit.id ? (
                      <>
                        <Check className="h-3 w-3" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Name
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
