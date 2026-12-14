import { useState } from 'react';
import { Check, Copy, RefreshCw, Search, X } from 'lucide-react';
import type { OutfitMetrics, RegionCode } from '@shared/types';
import { fetchOutfitDetail } from '../lib/api';
import {
  formatEta,
  formatPct,
  formatRelativeTime,
  formatSilver,
} from '../lib/format';

export type SimpleTier = 'premium' | 'classic' | 'all';

interface OutfitLedgerProps {
  region: RegionCode;
  outfits: OutfitMetrics[];
  tier: SimpleTier;
  onTierChange: (tier: SimpleTier) => void;
  search: string;
  onSearchChange: (q: string) => void;
  copiedId: number | null;
  onCopy: (outfit: OutfitMetrics) => void;
  onOutfitUpdated: (updated: OutfitMetrics) => void;
  nowSec: number;
  startRank: number;
}

export function OutfitLedger({
  region,
  outfits,
  tier,
  onTierChange,
  search,
  onSearchChange,
  copiedId,
  onCopy,
  onOutfitUpdated,
  nowSec,
  startRank,
}: OutfitLedgerProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const visible = showAll ? outfits : outfits.slice(0, 24);

  const handleToggleRow = async (outfit: OutfitMetrics) => {
    if (expandedId === outfit.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(outfit.id);
    // If order book isn't loaded yet (e.g. lower-volume classic set), fetch it live inline
    if (outfit.ordersSyncedAt === null) {
      setCheckingId(outfit.id);
      try {
        const res = await fetchOutfitDetail(region, outfit.id, true);
        onOutfitUpdated(res.outfit);
      } catch {
        // ignore transient error
      } finally {
        setCheckingId((cur) => (cur === outfit.id ? null : cur));
      }
    }
  };

  const handleLiveCheck = async (
    e: React.MouseEvent,
    outfit: OutfitMetrics,
  ) => {
    e.stopPropagation();
    setCheckingId(outfit.id);
    try {
      const res = await fetchOutfitDetail(region, outfit.id, true);
      onOutfitUpdated(res.outfit);
    } catch {
      // ignore
    } finally {
      setCheckingId((cur) => (cur === outfit.id ? null : cur));
    }
  };

  return (
    <section className="pb-12">
      {/* Quiet Editorial Section Header — Only 2 Minimal Controls */}
      <div
        className="flex flex-wrap items-end justify-between gap-4 border-b pb-3.5"
        style={{ borderColor: 'var(--border-2)' }}
      >
        <div className="flex items-baseline gap-6">
          <h2
            className="font-serif-display text-2xl font-normal"
            style={{ color: 'var(--ink-1)' }}
          >
            {search.trim() ? 'Matching Boxes' : 'Next Fastest'}
          </h2>

          {/* Text-only Tier Underline Switcher */}
          <div className="flex items-center gap-4 text-xs">
            {(
              [
                { id: 'premium', label: 'Premium' },
                { id: 'classic', label: 'Classic' },
                { id: 'all', label: 'All Sets' },
              ] as const
            ).map((t) => {
              const active = tier === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onTierChange(t.id);
                    setShowAll(false);
                  }}
                  className="cursor-pointer pb-1 font-medium transition"
                  style={{
                    color: active ? 'var(--ink-1)' : 'var(--ink-3)',
                    borderBottom: active
                      ? '2px solid var(--accent)'
                      : '2px solid transparent',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Borderless Inline Search */}
        <div
          className="relative flex w-full items-center border-b pb-1 sm:w-64"
          style={{ borderColor: 'var(--border-2)' }}
        >
          <Search
            className="mr-2 h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--ink-3)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter by class or outfit..."
            className="w-full bg-transparent text-xs focus:outline-none"
            style={{ color: 'var(--ink-1)' }}
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="ml-1 cursor-pointer"
              style={{ color: 'var(--ink-3)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Column Micro-Labels */}
      <div
        className="hidden grid-cols-12 items-center border-b py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] sm:grid"
        style={{ borderColor: 'var(--border-1)', color: 'var(--ink-3)' }}
      >
        <div className="col-span-6 pl-9">Outfit Box</div>
        <div className="col-span-2 text-right">Est. Wait</div>
        <div className="col-span-1 text-right">POs</div>
        <div className="col-span-2 text-right">Last Sold</div>
        <div className="col-span-1" />
      </div>

      {/* Clean Hairline-Ruled Rows */}
      {visible.length === 0 ? (
        <div
          className="py-16 text-center text-sm"
          style={{ color: 'var(--ink-3)' }}
        >
          No outfit boxes match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div>
          {visible.map((outfit, idx) => {
            const rank = startRank + idx;
            const isExpanded = expandedId === outfit.id;
            const isCopied = copiedId === outfit.id;
            const isChecking = checkingId === outfit.id;
            const sortedOrders = [...outfit.orders].sort(
              (a, b) => b.price - a.price,
            );

            return (
              <div
                key={outfit.id}
                className="border-b transition-colors"
                style={{
                  borderColor: 'var(--border-1)',
                  backgroundColor: isExpanded ? 'var(--bg-subtle)' : undefined,
                }}
              >
                <div
                  onClick={() => void handleToggleRow(outfit)}
                  className="group grid cursor-pointer grid-cols-12 items-center gap-2 py-3.5 transition-colors hover:bg-[var(--bg-hover)] sm:px-1"
                >
                  {/* Rank + Icon + Name */}
                  <div className="col-span-8 flex min-w-0 items-center gap-3 sm:col-span-6">
                    <span
                      className="w-6 shrink-0 font-mono text-xs tabular-nums"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {String(rank).padStart(2, '0')}
                    </span>
                    <img
                      src={outfit.iconUrl}
                      alt=""
                      loading="lazy"
                      className="h-8 w-8 shrink-0 rounded-lg border object-cover"
                      style={{
                        borderColor: 'var(--border-1)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                    <div className="min-w-0">
                      <div
                        className="truncate text-sm font-medium transition group-hover:text-[var(--accent-ink)]"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {outfit.name}
                      </div>
                      <div
                        className="mt-0.5 flex items-center gap-2 font-mono text-[11px] sm:hidden"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        <span>
                          {outfit.maxPriceBuyers !== null
                            ? `${outfit.maxPriceBuyers} POs`
                            : '—'}
                        </span>
                        <span>·</span>
                        <span>
                          {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Est. Wait */}
                  <div className="col-span-3 text-right sm:col-span-2">
                    <div
                      className="font-serif-display text-lg font-medium leading-none tabular-nums"
                      style={{
                        color: outfit.inStock
                          ? 'var(--sage)'
                          : 'var(--ink-1)',
                      }}
                    >
                      {formatEta(outfit.expectedFillDays, outfit.inStock)}
                    </div>
                    {outfit.fillProb24h !== null && !outfit.inStock && (
                      <div
                        className="mt-0.5 font-mono text-[10px] tabular-nums"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {formatPct(outfit.fillProb24h)} / 24h
                      </div>
                    )}
                  </div>

                  {/* Max-Price POs */}
                  <div className="hidden text-right font-mono text-xs font-medium tabular-nums sm:col-span-1 sm:block">
                    <span
                      style={{
                        color:
                          outfit.maxPriceBuyers === 0
                            ? 'var(--sage)'
                            : 'var(--ink-1)',
                      }}
                    >
                      {outfit.maxPriceBuyers ?? '—'}
                    </span>
                  </div>

                  {/* Last Sold */}
                  <div
                    className="hidden text-right font-mono text-xs tabular-nums sm:col-span-2 sm:block"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                  </div>

                  {/* 1-Click Copy */}
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      title="Copy outfit name for Central Market"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopy(outfit);
                      }}
                      className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 transition hover:bg-[var(--bg-surface)]"
                      style={{
                        color: isCopied ? 'var(--sage)' : 'var(--ink-3)',
                      }}
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Quiet Inline Detail Accordion — Zero Modals or Drawers */}
                {isExpanded && (
                  <div
                    className="grid grid-cols-1 gap-4 border-t px-4 py-4 text-xs sm:grid-cols-3 sm:pl-12"
                    style={{ borderColor: 'var(--border-1)' }}
                  >
                    {/* Live Order Book Tiers */}
                    <div>
                      <div
                        className="font-mono text-[10px] uppercase tracking-[0.12em]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Live Order Book
                      </div>
                      {sortedOrders.length === 0 ? (
                        <p
                          className="mt-1.5"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          {isChecking ? 'Checking live orders...' : 'No orders'}
                        </p>
                      ) : (
                        <div className="mt-1.5 space-y-1 font-mono tabular-nums">
                          {sortedOrders.slice(0, 4).map((t, i) => (
                            <div
                              key={`${t.price}-${i}`}
                              className="flex justify-between gap-4"
                            >
                              <span style={{ color: 'var(--ink-2)' }}>
                                {formatSilver(t.price)}
                              </span>
                              <span style={{ color: 'var(--ink-1)' }}>
                                {t.sellers > 0
                                  ? `${t.sellers} listed`
                                  : `${t.buyers} PO${t.buyers === 1 ? '' : 's'}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Real Market Numbers */}
                    <div>
                      <div
                        className="font-mono text-[10px] uppercase tracking-[0.12em]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Market Activity
                      </div>
                      <div
                        className="mt-1.5 space-y-1 font-mono tabular-nums"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        <div>
                          Pace:{' '}
                          <strong style={{ color: 'var(--ink-1)' }}>
                            {outfit.estimatedSalesPerDay.toFixed(1)}/day
                          </strong>{' '}
                          ({outfit.velocitySource === 'live' ? '24h live' : 'est.'})
                        </div>
                        <div>
                          Tracked 24h:{' '}
                          <strong style={{ color: 'var(--ink-1)' }}>
                            +{outfit.trades24h}
                          </strong>{' '}
                          · Lifetime:{' '}
                          <strong style={{ color: 'var(--ink-1)' }}>
                            {outfit.totalTrades.toLocaleString()}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Cron Yield + Live Check */}
                    <div className="flex flex-col justify-between gap-2 sm:items-end">
                      <div className="sm:text-right">
                        <div
                          className="font-mono text-[10px] uppercase tracking-[0.12em]"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          Extraction Value
                        </div>
                        <div
                          className="mt-1.5 font-mono tabular-nums"
                          style={{ color: 'var(--ink-1)' }}
                        >
                          {outfit.cronStones} Crons ·{' '}
                          {formatSilver(outfit.silverPerCron)}/ea
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => void handleLiveCheck(e, outfit)}
                        disabled={isChecking}
                        className="inline-flex w-fit cursor-pointer items-center gap-1.5 font-mono text-[11px] font-medium transition hover:underline disabled:opacity-50"
                        style={{ color: 'var(--accent-ink)' }}
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${isChecking ? 'animate-spin' : ''}`}
                        />
                        {isChecking ? 'Refreshing...' : 'Refresh live book'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet Expand Link */}
      {outfits.length > 24 && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="cursor-pointer font-mono text-xs transition hover:underline"
            style={{ color: 'var(--ink-2)' }}
          >
            {showAll
              ? 'Show fewer'
              : `Show all ${outfits.length.toLocaleString()} boxes`}
          </button>
        </div>
      )}
    </section>
  );
}
