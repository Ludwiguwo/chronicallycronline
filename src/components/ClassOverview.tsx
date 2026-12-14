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
    <section className="space-y-5">
      <div className="anth-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2
              className="font-serif-display text-xl font-medium"
              style={{ color: 'var(--ink-1)' }}
            >
              Class selling frequency &amp; queue competition
            </h2>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-2)' }}>
            Compare which BDO classes sell the most outfit boxes against how crowded their pre-order queues are.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-xl border p-0.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-1)',
            }}
          >
            <button
              type="button"
              onClick={() => setOnlyPremium(true)}
              className="rounded-lg px-2.5 py-1 font-medium transition"
              style={
                onlyPremium
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-1)',
                      boxShadow: 'var(--shadow-card)',
                    }
                  : { color: 'var(--ink-2)' }
              }
            >
              Premium Only (993)
            </button>
            <button
              type="button"
              onClick={() => setOnlyPremium(false)}
              className="rounded-lg px-2.5 py-1 font-medium transition"
              style={
                !onlyPremium
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-1)',
                      boxShadow: 'var(--shadow-card)',
                    }
                  : { color: 'var(--ink-2)' }
              }
            >
              All Cron Sets
            </button>
          </div>

          <select
            aria-label="Sort classes"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ClassSort)}
            className="rounded-xl border px-3 py-1.5 text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-2)',
              color: 'var(--ink-1)',
            }}
          >
            <option value="velocity">Sort: Highest Sales/Day</option>
            <option value="fastest">Sort: Fastest Best Pick</option>
            <option value="lowest_po">Sort: Lowest Avg PO Queue</option>
            <option value="trades">Sort: Most Lifetime Trades</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {classRows.map((row, idx) => {
          const barWidth = Math.max(
            4,
            Math.round((row.totalEstSalesPerDay / maxVelocity) * 100),
          );

          return (
            <div
              key={row.className}
              className="anth-card flex flex-col justify-between rounded-2xl p-4 transition-all hover:border-[var(--border-2)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFilterByClass(row.className)}
                        className="font-serif-display text-base font-semibold transition hover:text-[var(--accent-ink)]"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {row.className}
                      </button>
                    </div>
                    <p
                      className="mt-0.5 text-[11px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {row.count} outfit{row.count === 1 ? '' : 's'} ·{' '}
                      {row.totalLifetimeTrades.toLocaleString()} lifetime trades
                    </p>
                  </div>

                  <span
                    className="font-mono text-[11px]"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {formatRelativeTime(row.latestSale, nowSec)}
                  </span>
                </div>

                {/* Velocity Bar */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: 'var(--ink-2)' }}
                    >
                      <TrendingUp
                        className="h-3 w-3"
                        style={{ color: 'var(--accent)' }}
                      />
                      Combined Velocity
                    </span>
                    <span
                      className="font-mono font-semibold tabular-nums"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      {row.totalEstSalesPerDay.toFixed(1)} sales/day
                      {row.totalTrades24h > 0 && (
                        <span
                          className="ml-1"
                          style={{ color: 'var(--sage)' }}
                        >
                          (+{row.totalTrades24h} live)
                        </span>
                      )}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-recessed)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                {/* Stats Row */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-1)',
                    }}
                  >
                    <div
                      className="flex items-center gap-1 text-[10px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      <ShieldCheck
                        className="h-3 w-3"
                        style={{ color: 'var(--slate)' }}
                      />
                      Avg Max-Price POs
                    </div>
                    <div
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums"
                      style={{
                        color:
                          row.avgMaxBuyers <= 10
                            ? 'var(--sage)'
                            : row.avgMaxBuyers <= 35
                              ? 'var(--ochre)'
                              : 'var(--crimson)',
                      }}
                    >
                      {row.avgMaxBuyers.toFixed(1)}
                      <span
                        className="ml-1 text-[10px] font-normal"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        ({row.totalMaxBuyers} tot)
                      </span>
                    </div>
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-1)',
                    }}
                  >
                    <div
                      className="flex items-center gap-1 text-[10px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      <Flame
                        className="h-3 w-3"
                        style={{ color: 'var(--sage)' }}
                      />
                      Fastest Fill ETA
                    </div>
                    <div
                      className="mt-0.5 font-mono text-sm font-bold tabular-nums"
                      style={{ color: 'var(--ink-1)' }}
                    >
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
                  className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition hover:bg-[var(--bg-hover)]"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-1)',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      Best Pick
                    </div>
                    <div
                      className="truncate font-semibold"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {row.bestOutfit.name}
                    </div>
                  </div>
                  <div
                    className="flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold"
                    style={{ color: 'var(--sage)' }}
                  >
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
