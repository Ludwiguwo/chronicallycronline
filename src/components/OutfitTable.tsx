import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Pin,
  Star,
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

export type SortColumn =
  | 'eta'
  | 'velocity'
  | 'maxPo'
  | 'lastSold'
  | 'silverPerCron'
  | 'totalTrades';

interface OutfitTableProps {
  outfits: OutfitMetrics[];
  sortColumn: SortColumn;
  sortDir: 'asc' | 'desc';
  onSortChange: (col: SortColumn) => void;
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  onToggleWatch: (id: number) => void;
  onSetActivePo: (id: number | null) => void;
  watchlist: Set<number>;
  activePoId: number | null;
  nowSec: number;
  onCopyName?: (outfit: OutfitMetrics) => void;
}

export function OutfitTable({
  outfits,
  sortColumn,
  sortDir,
  onSortChange,
  onSelectOutfit,
  onToggleWatch,
  onSetActivePo,
  watchlist,
  activePoId,
  nowSec,
  onCopyName,
}: OutfitTableProps) {
  const [visibleCount, setVisibleCount] = useState(60);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const visible = outfits.slice(0, visibleCount);

  const handleCopy = (e: React.MouseEvent, outfit: OutfitMetrics) => {
    e.stopPropagation();
    if (onCopyName) {
      onCopyName(outfit);
    } else {
      void navigator.clipboard.writeText(outfit.name);
    }
    setCopiedId(outfit.id);
    setTimeout(
      () => setCopiedId((prev) => (prev === outfit.id ? null : prev)),
      1500,
    );
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3" style={{ color: 'var(--accent)' }} />
    ) : (
      <ArrowDown className="h-3 w-3" style={{ color: 'var(--accent)' }} />
    );
  };

  if (outfits.length === 0) {
    return (
      <div className="anth-card rounded-2xl p-12 text-center">
        <p
          className="font-serif-display text-base font-medium"
          style={{ color: 'var(--ink-1)' }}
        >
          No outfits match your current filters.
        </p>
        <p className="mt-1 text-xs" style={{ color: 'var(--ink-3)' }}>
          Try widening the Max PO queue cap, recency window, or outfit tier filter.
        </p>
      </div>
    );
  }

  return (
    <div className="anth-card overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr
              className="border-b text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-1)',
                color: 'var(--ink-3)',
              }}
            >
              <th className="w-14 px-3 py-3 text-center">#</th>
              <th className="px-3 py-3">Outfit Box</th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('eta')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color: sortColumn === 'eta' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Fill ETA / 24h Odds
                  {renderSortIcon('eta')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('maxPo')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color: sortColumn === 'maxPo' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Max-Price POs
                  {renderSortIcon('maxPo')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('velocity')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color: sortColumn === 'velocity' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Sales / Day
                  {renderSortIcon('velocity')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('lastSold')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color: sortColumn === 'lastSold' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Last Sold
                  {renderSortIcon('lastSold')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('silverPerCron')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color:
                      sortColumn === 'silverPerCron' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Bid &amp; Silver/Cron
                  {renderSortIcon('silverPerCron')}
                </button>
              </th>
              <th className="px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onSortChange('totalTrades')}
                  className="inline-flex items-center gap-1 transition hover:opacity-80"
                  style={{
                    color:
                      sortColumn === 'totalTrades' ? 'var(--ink-1)' : undefined,
                  }}
                >
                  Total Trades
                  {renderSortIcon('totalTrades')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {visible.map((outfit, idx) => {
              const isStarred = watchlist.has(outfit.id);
              const isMyPo = activePoId === outfit.id;
              const lowballCount =
                outfit.totalBuyers !== null && outfit.maxPriceBuyers !== null
                  ? Math.max(0, outfit.totalBuyers - outfit.maxPriceBuyers)
                  : 0;
              const probPct =
                outfit.fillProb24h !== null
                  ? Math.min(100, Math.round(outfit.fillProb24h * 100))
                  : 0;

              return (
                <tr
                  key={outfit.id}
                  onClick={() => onSelectOutfit(outfit)}
                  className="group cursor-pointer border-b transition-colors hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-1)',
                    backgroundColor: outfit.inStock
                      ? 'var(--sage-soft)'
                      : isMyPo
                        ? 'var(--accent-soft)'
                        : undefined,
                  }}
                >
                  {/* Rank & Star */}
                  <td className="px-3 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatch(outfit.id);
                        }}
                        title={isStarred ? 'Unstar' : 'Star outfit'}
                        className="transition"
                        style={{
                          color: isStarred ? 'var(--accent)' : 'var(--ink-3)',
                          opacity: isStarred ? 1 : 0.6,
                        }}
                      >
                        <Star
                          className="h-3.5 w-3.5"
                          fill={isStarred ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span
                        className="w-6 font-mono text-[11px] tabular-nums"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {idx + 1}
                      </span>
                    </div>
                  </td>

                  {/* Outfit Info */}
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <OutfitIcon
                        iconUrl={outfit.iconUrl}
                        name={outfit.name}
                        tier={outfit.outfitTier}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="truncate font-semibold transition group-hover:text-[var(--accent-ink)]"
                            style={{ color: 'var(--ink-1)' }}
                          >
                            {outfit.name}
                          </span>
                          {outfit.inStock && (
                            <span
                              className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--sage)',
                                color: '#FAF9F5',
                              }}
                            >
                              <Zap className="h-2.5 w-2.5" />
                              IN STOCK
                            </span>
                          )}
                          {isMyPo && (
                            <span
                              className="inline-flex shrink-0 items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                borderColor: 'var(--accent-border)',
                                color: 'var(--accent-ink)',
                              }}
                            >
                              <Pin className="h-2.5 w-2.5" />
                              MY PO
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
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
                            className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                            style={tierBadgeStyle(outfit.outfitTier)}
                          >
                            {tierLabel(outfit.outfitTier)} · {outfit.cronStones} Crons
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, outfit)}
                            title="Copy exact Central Market search name"
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                              copiedId === outfit.id
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100'
                            }`}
                            style={
                              copiedId === outfit.id
                                ? {
                                    backgroundColor: 'var(--sage-soft)',
                                    color: 'var(--sage)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-subtle)',
                                    color: 'var(--ink-2)',
                                  }
                            }
                          >
                            {copiedId === outfit.id ? (
                              <>
                                <Check className="h-2.5 w-2.5" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-2.5 w-2.5" />
                                Copy
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSetActivePo(isMyPo ? null : outfit.id);
                            }}
                            title={
                              isMyPo
                                ? 'Unset active PO'
                                : 'Track as my active BDO pre-order'
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                              isMyPo
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100'
                            }`}
                            style={
                              isMyPo
                                ? {
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--accent-ink)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-subtle)',
                                    color: 'var(--ink-2)',
                                  }
                            }
                          >
                            <Pin className="h-2.5 w-2.5" />
                            {isMyPo ? 'Unset PO' : 'Set PO'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Fill ETA & 24h Odds */}
                  <td className="px-3 py-3">
                    {outfit.expectedFillDays !== null ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                            style={gradeBadgeStyle(outfit.speedGrade)}
                          >
                            {outfit.speedGrade}
                          </span>
                          <span
                            className="font-mono text-sm font-bold tabular-nums"
                            style={{ color: 'var(--ink-1)' }}
                          >
                            {formatEta(outfit.expectedFillDays, outfit.inStock)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div
                            className="h-1.5 w-16 overflow-hidden rounded-full"
                            style={{ backgroundColor: 'var(--bg-recessed)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, probPct)}%`,
                                backgroundColor:
                                  probPct >= 40
                                    ? 'var(--sage)'
                                    : probPct >= 15
                                      ? 'var(--accent)'
                                      : 'var(--ink-3)',
                              }}
                            />
                          </div>
                          <span
                            className="font-mono text-[10px] tabular-nums"
                            style={{ color: 'var(--ink-3)' }}
                          >
                            {formatPct(outfit.fillProb24h)} / 24h
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span
                        className="text-[11px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        Click to load live PO
                      </span>
                    )}
                  </td>

                  {/* Max-Price POs */}
                  <td className="px-3 py-3">
                    {outfit.maxPriceBuyers !== null ? (
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className="font-mono text-sm font-bold tabular-nums"
                            style={{
                              color:
                                outfit.maxPriceBuyers === 0
                                  ? 'var(--sage)'
                                  : outfit.maxPriceBuyers <= 10
                                    ? 'var(--ochre)'
                                    : outfit.maxPriceBuyers >= 100
                                      ? 'var(--crimson)'
                                      : 'var(--ink-1)',
                            }}
                          >
                            {outfit.maxPriceBuyers}
                          </span>
                          {lowballCount > 0 && (
                            <span
                              className="font-mono text-[10px]"
                              style={{ color: 'var(--ink-3)' }}
                              title={`${lowballCount} lower-priced pre-order(s) that a max-price PO automatically jumps ahead of`}
                            >
                              (+{lowballCount} low)
                            </span>
                          )}
                        </div>
                        <div
                          className="font-mono text-[10px] tabular-nums"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          {formatPct(outfit.oddsPerSale)} per sale
                        </div>
                      </div>
                    ) : (
                      <span
                        className="font-mono"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        —
                      </span>
                    )}
                  </td>

                  {/* Sales Velocity */}
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-mono text-sm font-semibold tabular-nums"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {outfit.estimatedSalesPerDay.toFixed(1)}
                      </span>
                      <span
                        className="text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        /d
                      </span>
                      {outfit.trades24h > 0 && (
                        <span
                          className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--sage-soft)',
                            color: 'var(--sage)',
                          }}
                        >
                          +{outfit.trades24h}
                        </span>
                      )}
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {outfit.velocitySource === 'live'
                        ? 'Live observed'
                        : outfit.velocitySource === 'blended'
                          ? 'Live + Est.'
                          : 'Recency est.'}
                    </div>
                  </td>

                  {/* Last Sold */}
                  <td className="px-3 py-3">
                    <span
                      className="font-mono text-xs font-medium tabular-nums"
                      style={{
                        color:
                          outfit.hoursSinceLastSale !== null &&
                          outfit.hoursSinceLastSale <= 2
                            ? 'var(--sage)'
                            : outfit.hoursSinceLastSale !== null &&
                                outfit.hoursSinceLastSale <= 12
                              ? 'var(--ochre)'
                              : 'var(--ink-2)',
                      }}
                    >
                      {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                    </span>
                  </td>

                  {/* Price & Cron Efficiency */}
                  <td className="px-3 py-3">
                    <div
                      className="font-mono text-xs font-semibold tabular-nums"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {formatSilver(outfit.effectiveBidPrice)}
                    </div>
                    <div
                      className="font-mono text-[10px] tabular-nums"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {formatSilver(outfit.silverPerCron)}/cron
                      {outfit.savingsPctVsNpc !== null && (
                        <span
                          className="ml-1 font-medium"
                          style={{
                            color:
                              outfit.savingsPctVsNpc > 0
                                ? 'var(--sage)'
                                : 'var(--crimson)',
                          }}
                        >
                          {outfit.savingsPctVsNpc > 0 ? '−' : '+'}
                          {Math.abs(outfit.savingsPctVsNpc)}%
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Lifetime Trades */}
                  <td
                    className="px-3 py-3 text-right font-mono text-xs tabular-nums"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    {outfit.totalTrades.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {outfits.length > visibleCount && (
        <div
          className="flex items-center justify-between border-t px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-1)',
            color: 'var(--ink-2)',
          }}
        >
          <span>
            Showing{' '}
            <strong style={{ color: 'var(--ink-1)' }}>{visible.length}</strong>{' '}
            of{' '}
            <strong style={{ color: 'var(--ink-1)' }}>{outfits.length}</strong>{' '}
            matching outfits
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 100)}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-2)',
                color: 'var(--ink-1)',
              }}
            >
              Load +100
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(outfits.length)}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-ink)',
              }}
            >
              Show All ({outfits.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
