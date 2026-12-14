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
  gradeBadgeClasses,
  tierBadgeClasses,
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
}: OutfitTableProps) {
  const [visibleCount, setVisibleCount] = useState(60);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const visible = outfits.slice(0, visibleCount);

  const handleCopy = (e: React.MouseEvent, outfit: OutfitMetrics) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(outfit.name);
    setCopiedId(outfit.id);
    setTimeout(() => setCopiedId((prev) => (prev === outfit.id ? null : prev)), 1500);
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-amber-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-amber-400" />
    );
  };

  if (outfits.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-[#10131c] p-12 text-center">
        <p className="text-sm font-semibold text-zinc-200">
          No outfits match your current filters.
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Try widening the Max PO queue cap, recency window, or outfit tier filter.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10131c]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#0b0e15] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <th className="w-14 px-3 py-3 text-center">#</th>
              <th className="px-3 py-3">Outfit Box</th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('eta')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Fill ETA / 24h Odds
                  {renderSortIcon('eta')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('maxPo')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Max-Price POs
                  {renderSortIcon('maxPo')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('velocity')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Sales / Day
                  {renderSortIcon('velocity')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('lastSold')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Last Sold
                  {renderSortIcon('lastSold')}
                </button>
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={() => onSortChange('silverPerCron')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Bid &amp; Silver/Cron
                  {renderSortIcon('silverPerCron')}
                </button>
              </th>
              <th className="px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onSortChange('totalTrades')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Total Trades
                  {renderSortIcon('totalTrades')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-xs">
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
                  className={`group cursor-pointer transition-colors hover:bg-white/[0.035] ${
                    outfit.inStock
                      ? 'bg-emerald-500/[0.06]'
                      : isMyPo
                        ? 'bg-amber-500/[0.05]'
                        : ''
                  }`}
                >
                  {/* Rank & Star */}
                  <td className="px-3 py-2.5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatch(outfit.id);
                        }}
                        title={isStarred ? 'Unstar' : 'Star outfit'}
                        className={`transition ${
                          isStarred
                            ? 'text-amber-400'
                            : 'text-zinc-600 opacity-60 hover:text-zinc-300 group-hover:opacity-100'
                        }`}
                      >
                        <Star
                          className="h-3.5 w-3.5"
                          fill={isStarred ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span className="w-6 font-mono text-[11px] text-zinc-500">
                        {idx + 1}
                      </span>
                    </div>
                  </td>

                  {/* Outfit Info */}
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <OutfitIcon
                        iconUrl={outfit.iconUrl}
                        name={outfit.name}
                        tier={outfit.outfitTier}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-zinc-100 transition group-hover:text-amber-300">
                            {outfit.name}
                          </span>
                          {outfit.inStock && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              <Zap className="h-2.5 w-2.5" />
                              IN STOCK
                            </span>
                          )}
                          {isMyPo && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                              <Pin className="h-2.5 w-2.5" />
                              MY PO
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-300">
                            {outfit.className}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${tierBadgeClasses(outfit.outfitTier)}`}
                          >
                            {tierLabel(outfit.outfitTier)} · {outfit.cronStones} Crons
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, outfit)}
                            title="Copy exact Central Market search name"
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                              copiedId === outfit.id
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'text-zinc-500 opacity-0 hover:bg-white/[0.08] hover:text-zinc-100 group-hover:opacity-100'
                            }`}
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
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                              isMyPo
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'text-zinc-500 opacity-0 hover:bg-white/[0.08] hover:text-amber-300 group-hover:opacity-100'
                            }`}
                          >
                            <Pin className="h-2.5 w-2.5" />
                            {isMyPo ? 'Unset PO' : 'Set PO'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Fill ETA & 24h Odds */}
                  <td className="px-3 py-2.5">
                    {outfit.expectedFillDays !== null ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${gradeBadgeClasses(outfit.speedGrade)}`}
                          >
                            {outfit.speedGrade}
                          </span>
                          <span className="font-mono text-sm font-bold text-white tabular-nums">
                            {formatEta(outfit.expectedFillDays, outfit.inStock)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full rounded-full ${
                                probPct >= 40
                                  ? 'bg-emerald-400'
                                  : probPct >= 15
                                    ? 'bg-amber-400'
                                    : 'bg-zinc-500'
                              }`}
                              style={{ width: `${Math.max(4, probPct)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                            {formatPct(outfit.fillProb24h)} / 24h
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] text-zinc-500">
                        Click to load live PO
                      </span>
                    )}
                  </td>

                  {/* Max-Price POs */}
                  <td className="px-3 py-2.5">
                    {outfit.maxPriceBuyers !== null ? (
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`font-mono text-sm font-bold tabular-nums ${
                              outfit.maxPriceBuyers === 0
                                ? 'text-emerald-400'
                                : outfit.maxPriceBuyers <= 10
                                  ? 'text-amber-300'
                                  : outfit.maxPriceBuyers >= 100
                                    ? 'text-rose-300'
                                    : 'text-zinc-200'
                            }`}
                          >
                            {outfit.maxPriceBuyers}
                          </span>
                          {lowballCount > 0 && (
                            <span
                              className="font-mono text-[10px] text-zinc-500"
                              title={`${lowballCount} lower-priced pre-order(s) that a max-price PO automatically jumps ahead of`}
                            >
                              (+{lowballCount} low)
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {formatPct(outfit.oddsPerSale)} per sale
                        </div>
                      </div>
                    ) : (
                      <span className="font-mono text-zinc-600">—</span>
                    )}
                  </td>

                  {/* Sales Velocity */}
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                        {outfit.estimatedSalesPerDay.toFixed(1)}
                      </span>
                      <span className="text-[10px] text-zinc-500">/d</span>
                      {outfit.trades24h > 0 && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                          +{outfit.trades24h}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {outfit.velocitySource === 'live'
                        ? 'Live observed'
                        : outfit.velocitySource === 'blended'
                          ? 'Live + Est.'
                          : 'Recency est.'}
                    </div>
                  </td>

                  {/* Last Sold */}
                  <td className="px-3 py-2.5">
                    <span
                      className={`font-mono text-xs font-medium tabular-nums ${
                        outfit.hoursSinceLastSale !== null &&
                        outfit.hoursSinceLastSale <= 2
                          ? 'text-emerald-400'
                          : outfit.hoursSinceLastSale !== null &&
                              outfit.hoursSinceLastSale <= 12
                            ? 'text-amber-300'
                            : 'text-zinc-400'
                      }`}
                    >
                      {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                    </span>
                  </td>

                  {/* Price & Cron Efficiency */}
                  <td className="px-3 py-2.5">
                    <div className="font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                      {formatSilver(outfit.effectiveBidPrice)}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      {formatSilver(outfit.silverPerCron)}/cron
                      {outfit.savingsPctVsNpc !== null && (
                        <span
                          className={`ml-1 ${
                            outfit.savingsPctVsNpc > 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {outfit.savingsPctVsNpc > 0 ? '-' : '+'}
                          {Math.abs(outfit.savingsPctVsNpc)}%
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Lifetime Trades */}
                  <td className="px-3 py-2.5 text-right font-mono text-xs text-zinc-300 tabular-nums">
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
        <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#0b0e15] px-4 py-3 text-xs text-zinc-400">
          <span>
            Showing <strong className="text-zinc-200">{visible.length}</strong>{' '}
            of <strong className="text-zinc-200">{outfits.length}</strong>{' '}
            matching outfits
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 100)}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              Load +100
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(outfits.length)}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              Show All ({outfits.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
