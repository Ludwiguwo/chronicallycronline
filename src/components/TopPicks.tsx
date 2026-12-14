import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Crown,
  Flame,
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
  gradeBadgeClasses,
  tierBadgeClasses,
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
    setTimeout(() => setCopiedId((prev) => (prev === outfit.id ? null : prev)), 1600);
  };

  const bestPick = topPicks[0] ?? null;

  // Comparison between user's active BDO Pearl PO and the current #1 fastest pick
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
    <section className="space-y-4">
      {/* Instant Buy Alert Banner */}
      {inStockItems.length > 0 && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3.5 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                <Zap className="h-4 w-4 animate-pulse" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Instant Buy Alert — {inStockItems.length} Outfit
                  {inStockItems.length > 1 ? 's' : ''} Listed In Stock Right Now!
                </p>
                <p className="text-xs text-emerald-100/80">
                  Skip the pre-order queue and buy immediately on the Central Market.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {inStockItems.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectOutfit(item)}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-950/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/70"
                >
                  <span>{item.name}</span>
                  <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-mono text-[10px]">
                    {item.currentStock || item.totalSellers} avail
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Pre-Order Comparison Banner */}
      {activePoOutfit && (
        <div className="rounded-xl border border-amber-500/25 bg-gradient-to-r from-[#131722] via-[#151926] to-[#111520] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                <Pin className="h-3 w-3" />
                My Active PO
              </span>
              <button
                type="button"
                onClick={() => onSelectOutfit(activePoOutfit)}
                className="font-semibold text-white underline-offset-2 hover:text-amber-300 hover:underline"
              >
                {activePoOutfit.name}
              </button>
              <span className="font-mono text-zinc-400">
                ({activePoOutfit.maxPriceBuyers ?? '—'} POs ·{' '}
                {formatEta(activePoOutfit.expectedFillDays, activePoOutfit.inStock)}{' '}
                ETA)
              </span>

              {activePoSpeedup && bestPick && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                  <ArrowRight className="h-3 w-3" />
                  Switch to{' '}
                  <button
                    type="button"
                    onClick={() => onSelectOutfit(bestPick)}
                    className="font-bold underline decoration-emerald-400/60 underline-offset-2 hover:text-emerald-200"
                  >
                    {bestPick.name}
                  </button>{' '}
                  for{' '}
                  <strong className="font-mono">
                    {activePoSpeedup >= 2
                      ? `${activePoSpeedup.toFixed(1)}x faster`
                      : `${Math.round((activePoSpeedup - 1) * 100)}% faster`}
                  </strong>{' '}
                  fills
                </span>
              )}

              {bestPick && activePoOutfit.id === bestPick.id && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-300">
                  <Check className="h-3 w-3" />
                  You already have the #1 fastest PO!
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSetActivePo(null)}
              className="text-[11px] text-zinc-500 transition hover:text-zinc-300"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
              Fastest Pre-Order Picks Right Now — {tierHeading}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Ranked by expected wait time combining sales velocity against active max-price pre-order competition (BDO max-price POs fill via 1/(N+1) lottery).
          </p>
        </div>

        {zeroPoActiveItems.length > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <Sparkles className="h-3 w-3" />
            <span>
              {zeroPoActiveItems.length} active outfit
              {zeroPoActiveItems.length > 1 ? 's' : ''} with{' '}
              <strong>0 max-price POs</strong> (sold &lt;24h)
            </span>
          </div>
        )}
      </div>

      {/* Top 3 Spotlight Cards */}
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
                className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isFirst
                    ? 'border-amber-500/40 bg-gradient-to-b from-[#171923] to-[#10131b] shadow-[0_0_32px_rgba(245,158,11,0.10)] hover:border-amber-400/65'
                    : 'border-white/[0.08] bg-[#11141d] hover:border-white/20 hover:bg-[#141824]'
                }`}
              >
                {/* Top Rank Ribbon + Quick Actions */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                          isFirst
                            ? 'bg-amber-400 text-zinc-950'
                            : idx === 1
                              ? 'bg-zinc-200/15 text-zinc-200'
                              : 'bg-orange-400/15 text-orange-300'
                        }`}
                      >
                        {isFirst && <Flame className="h-3 w-3" />}
                        #{idx + 1} {isFirst ? 'Fastest Pick' : idx === 1 ? 'Runner Up' : 'Strong Pick'}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${tierBadgeClasses(outfit.outfitTier)}`}
                      >
                        {tierLabel(outfit.outfitTier)} · {outfit.cronStones}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title={isMyPo ? 'Unset active PO' : 'Track as my active BDO pre-order'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetActivePo(isMyPo ? null : outfit.id);
                        }}
                        className={`rounded-md p-1.5 transition ${
                          isMyPo
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={isStarred ? 'Remove from watchlist' : 'Add to watchlist'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatch(outfit.id);
                        }}
                        className={`rounded-md p-1.5 transition ${
                          isStarred
                            ? 'text-amber-400'
                            : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
                        }`}
                      >
                        <Star
                          className="h-3.5 w-3.5"
                          fill={isStarred ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Icon + Title */}
                  <div className="mt-3 flex items-start gap-3">
                    <OutfitIcon
                      iconUrl={outfit.iconUrl}
                      name={outfit.name}
                      tier={outfit.outfitTier}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-white transition group-hover:text-amber-300">
                        {outfit.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-medium text-zinc-200">
                          {outfit.className}
                        </span>
                        <span className="font-mono text-zinc-400">
                          {outfit.totalTrades.toLocaleString()} total trades
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Hero Metric Row: ETA + 24h Odds */}
                  <div className="mt-4 flex items-end justify-between rounded-xl border border-white/[0.06] bg-[#0b0e15] px-3.5 py-2.5">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Est. Fill Wait
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="font-mono text-2xl font-extrabold tracking-tight text-white">
                          {formatEta(outfit.expectedFillDays, outfit.inStock)}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${gradeBadgeClasses(outfit.speedGrade)}`}
                        >
                          {outfit.speedGrade}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        24h Fill Odds
                      </div>
                      <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
                        {formatPct(outfit.fillProb24h)}
                      </div>
                    </div>
                  </div>

                  {/* 3-Stat Strip */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1.5">
                      <div className="text-[10px] text-zinc-500">Max POs</div>
                      <div
                        className={`font-mono text-sm font-bold ${
                          outfit.maxPriceBuyers === 0
                            ? 'text-emerald-400'
                            : (outfit.maxPriceBuyers ?? 999) <= 10
                              ? 'text-amber-300'
                              : 'text-zinc-200'
                        }`}
                      >
                        {outfit.maxPriceBuyers ?? '—'}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {outfit.oddsPerSale !== null
                          ? `${formatPct(outfit.oddsPerSale)}/sale`
                          : lowballCount > 0
                            ? `${lowballCount} low`
                            : '—'}
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1.5">
                      <div className="text-[10px] text-zinc-500">Sales / Day</div>
                      <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-zinc-100">
                        <TrendingUp className="h-3 w-3 text-amber-400" />
                        {outfit.estimatedSalesPerDay.toFixed(1)}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {outfit.trades24h > 0
                          ? `+${outfit.trades24h} live`
                          : outfit.velocitySource === 'live'
                            ? 'Live 24h'
                            : 'Recency est.'}
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1.5">
                      <div className="text-[10px] text-zinc-500">Last Sold</div>
                      <div
                        className={`font-mono text-xs font-bold leading-5 ${
                          outfit.hoursSinceLastSale !== null &&
                          outfit.hoursSinceLastSale <= 2
                            ? 'text-emerald-400'
                            : 'text-zinc-200'
                        }`}
                      >
                        {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {formatSilver(outfit.effectiveBidPrice)} bid
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action Row */}
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <div className="text-[11px] text-zinc-400">
                    <span className="font-mono font-semibold text-zinc-200">
                      {formatSilver(outfit.silverPerCron)}
                    </span>
                    /Cron
                    {outfit.savingsPctVsNpc !== null && outfit.savingsPctVsNpc > 0 && (
                      <span className="ml-1.5 text-emerald-400">
                        (-{outfit.savingsPctVsNpc}% vs NPC)
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, outfit)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      copiedId === outfit.id
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-white/[0.04] text-zinc-200 hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-200'
                    }`}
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
