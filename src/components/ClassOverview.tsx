import { useMemo, useState } from 'react';
import { ArrowRight, Flame, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import { formatEta, formatRelativeTime } from '../lib/format';

interface ClassOverviewProps {
  outfits: OutfitMetrics[];
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  onFilterByClass: (className: string) => void;
  nowSec: number;
}

type ClassSort = 'velocity' | 'fastest' | 'lowest_po' | 'trades';

export function ClassOverview({
  outfits,
  onSelectOutfit,
  onFilterByClass,
  nowSec,
}: ClassOverviewProps) {
  const [onlyPremium, setOnlyPremium] = useState(true);
  const [sortBy, setSortBy] = useState<ClassSort>('velocity');

  const classRows = useMemo(() => {
    const filtered = outfits.filter((o) =>
      onlyPremium ? o.outfitTier === 'premium' : o.outfitTier !== 'deluxe',
    );

    const byClass = new Map<string, OutfitMetrics[]>();
    for (const item of filtered) {
      const list = byClass.get(item.className) ?? [];
      list.push(item);
      byClass.set(item.className, list);
    }

    const rows = [...byClass.entries()].map(([className, list]) => {
      const withOrders = list.filter((o) => o.maxPriceBuyers !== null);
      const totalEstSalesPerDay = list.reduce(
        (s, o) => s + o.estimatedSalesPerDay,
        0,
      );
      const totalTrades24h = list.reduce((s, o) => s + o.trades24h, 0);
      const totalLifetimeTrades = list.reduce((s, o) => s + o.totalTrades, 0);
      const avgMaxBuyers =
        withOrders.length > 0
          ? withOrders.reduce((s, o) => s + (o.maxPriceBuyers ?? 0), 0) /
            withOrders.length
          : 0;
      const totalMaxBuyers = withOrders.reduce(
        (s, o) => s + (o.maxPriceBuyers ?? 0),
        0,
      );
      const bestOutfit =
        [...withOrders].sort(
          (a, b) =>
            (a.expectedFillDays ?? Number.POSITIVE_INFINITY) -
            (b.expectedFillDays ?? Number.POSITIVE_INFINITY),
        )[0] ?? null;

      let latestSale: number | null = null;
      for (const o of list) {
        if (o.lastSoldTime && (!latestSale || o.lastSoldTime > latestSale)) {
          latestSale = o.lastSoldTime;
        }
      }

      return {
        className,
        count: list.length,
        totalEstSalesPerDay,
        totalTrades24h,
        totalLifetimeTrades,
        avgMaxBuyers,
        totalMaxBuyers,
        bestOutfit,
        latestSale,
      };
    });

    rows.sort((a, b) => {
      switch (sortBy) {
        case 'fastest':
          return (
            (a.bestOutfit?.expectedFillDays ?? Number.POSITIVE_INFINITY) -
            (b.bestOutfit?.expectedFillDays ?? Number.POSITIVE_INFINITY)
          );
        case 'lowest_po':
          return a.avgMaxBuyers - b.avgMaxBuyers;
        case 'trades':
          return b.totalLifetimeTrades - a.totalLifetimeTrades;
        case 'velocity':
        default:
          return b.totalEstSalesPerDay - a.totalEstSalesPerDay;
      }
    });

    return rows;
  }, [outfits, onlyPremium, sortBy]);

  const maxVelocity = Math.max(
    1,
    ...classRows.map((r) => r.totalEstSalesPerDay),
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#10131c] p-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">
              Class Selling Frequency &amp; Competition
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Compare which BDO classes move the most outfit boxes vs how crowded their pre-order queues are.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] bg-[#0a0d14] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setOnlyPremium(true)}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                onlyPremium
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Premium Only (993)
            </button>
            <button
              type="button"
              onClick={() => setOnlyPremium(false)}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                !onlyPremium
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Cron Sets
            </button>
          </div>

          <select
            aria-label="Sort classes"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ClassSort)}
            className="rounded-lg border border-white/[0.08] bg-[#0a0d14] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-500/50 focus:outline-none"
          >
            <option value="velocity">Sort: Highest Sales/Day</option>
            <option value="fastest">Sort: Fastest Best Pick</option>
            <option value="lowest_po">Sort: Lowest Avg PO Queue</option>
            <option value="trades">Sort: Most Lifetime Trades</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {classRows.map((row, idx) => {
          const barWidth = Math.max(
            4,
            Math.round((row.totalEstSalesPerDay / maxVelocity) * 100),
          );

          return (
            <div
              key={row.className}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#11141d] p-4 transition hover:border-white/20"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-zinc-500">
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFilterByClass(row.className)}
                        className="text-sm font-bold text-white transition hover:text-amber-300"
                      >
                        {row.className}
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {row.count} outfit{row.count === 1 ? '' : 's'} ·{' '}
                      {row.totalLifetimeTrades.toLocaleString()} lifetime trades
                    </p>
                  </div>

                  <span className="font-mono text-xs text-zinc-400">
                    {formatRelativeTime(row.latestSale, nowSec)}
                  </span>
                </div>

                {/* Velocity Bar */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-zinc-400">
                      <TrendingUp className="h-3 w-3 text-amber-400" />
                      Combined Velocity
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      {row.totalEstSalesPerDay.toFixed(1)} sales/day
                      {row.totalTrades24h > 0 && (
                        <span className="ml-1 text-emerald-400">
                          (+{row.totalTrades24h} live)
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                {/* Stats Row */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-white/[0.05] bg-[#0b0e15] px-2.5 py-2">
                    <div className="flex items-center gap-1 text-[10px] text-zinc-500">
                      <ShieldCheck className="h-3 w-3 text-sky-400" />
                      Avg Max-Price POs
                    </div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-bold ${
                        row.avgMaxBuyers <= 10
                          ? 'text-emerald-400'
                          : row.avgMaxBuyers <= 35
                            ? 'text-amber-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {row.avgMaxBuyers.toFixed(1)}
                      <span className="ml-1 text-[10px] font-normal text-zinc-500">
                        ({row.totalMaxBuyers} total)
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/[0.05] bg-[#0b0e15] px-2.5 py-2">
                    <div className="flex items-center gap-1 text-[10px] text-zinc-500">
                      <Flame className="h-3 w-3 text-emerald-400" />
                      Fastest Fill ETA
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-white">
                      {formatEta(
                        row.bestOutfit?.expectedFillDays,
                        row.bestOutfit?.inStock,
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Best Pick Footer */}
              {row.bestOutfit && (
                <button
                  type="button"
                  onClick={() => onSelectOutfit(row.bestOutfit!)}
                  className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-left text-xs transition hover:border-amber-500/40 hover:bg-amber-500/10"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Best Pick
                    </div>
                    <div className="truncate font-semibold text-zinc-100">
                      {row.bestOutfit.name}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-emerald-400">
                    <span>{row.bestOutfit.maxPriceBuyers ?? '—'} POs</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
