import { Flame, TrendingUp } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import { formatEta, formatRelativeTime } from '../lib/format';

interface SurgeRadarProps {
  outfits: OutfitMetrics[];
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  nowSec: number;
}

export function SurgeRadar({
  outfits,
  onSelectOutfit,
  nowSec,
}: SurgeRadarProps) {
  const enriched = outfits.filter((o) => o.maxPriceBuyers !== null);
  if (enriched.length === 0) return null;

  const sold24hCount = enriched.filter(
    (o) => o.hoursSinceLastSale !== null && o.hoursSinceLastSale <= 24,
  ).length;
  const totalPoWaiting = enriched.reduce(
    (sum, o) => sum + (o.maxPriceBuyers ?? 0),
    0,
  );

  const sortedEtas = enriched
    .map((o) => o.expectedFillDays)
    .filter((d): d is number => d !== null && Number.isFinite(d))
    .sort((a, b) => a - b);
  const medianEta =
    sortedEtas.length > 0
      ? sortedEtas[Math.floor(sortedEtas.length / 2)]
      : null;

  // Surging outfits: either live D1 trades detected in 24h OR sold < 3h ago with low POs
  const surges = [...enriched]
    .filter(
      (o) =>
        o.trades24h > 0 ||
        (o.hoursSinceLastSale !== null &&
          o.hoursSinceLastSale <= 3 &&
          (o.maxPriceBuyers ?? 999) <= 20),
    )
    .sort((a, b) => {
      if (a.trades24h !== b.trades24h) return b.trades24h - a.trades24h;
      return (a.expectedFillDays ?? 999) - (b.expectedFillDays ?? 999);
    })
    .slice(0, 6);

  return (
    <section
      className="anth-card flex flex-col gap-3 rounded-2xl px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Left: Market Pulse Telemetry */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: 'var(--ink-3)' }}
          >
            Market Pulse
          </span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span
            className="font-mono text-sm font-bold tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            {sold24hCount}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
            / {enriched.length} sold &lt;24h
          </span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span
            className="font-mono text-sm font-bold tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            {totalPoWaiting.toLocaleString()}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
            total POs waiting
          </span>
        </div>

        {medianEta !== null && (
          <div className="flex items-baseline gap-1.5">
            <span
              className="font-mono text-sm font-bold tabular-nums"
              style={{ color: 'var(--ink-1)' }}
            >
              {formatEta(medianEta)}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
              median box wait
            </span>
          </div>
        )}
      </div>

      {/* Right: Live Surge Radar Pills */}
      {surges.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 border-t pt-2.5 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0"
          style={{ borderColor: 'var(--border-1)' }}
        >
          <span
            className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]"
            style={{ color: 'var(--accent-ink)' }}
          >
            <Flame className="h-3 w-3" style={{ color: 'var(--accent)' }} />
            Surge Radar
          </span>

          {surges.slice(0, 4).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectOutfit(item)}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-1)',
                color: 'var(--ink-1)',
              }}
            >
              <span className="max-w-[140px] truncate">{item.name}</span>
              {item.trades24h > 0 ? (
                <span
                  className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold"
                  style={{ color: 'var(--sage)' }}
                >
                  <TrendingUp className="h-2.5 w-2.5" />+{item.trades24h}
                </span>
              ) : (
                <span
                  className="font-mono text-[10px]"
                  style={{ color: 'var(--sage)' }}
                >
                  {formatRelativeTime(item.lastSoldTime, nowSec)}
                </span>
              )}
              <span
                className="font-mono text-[10px]"
                style={{ color: 'var(--ink-3)' }}
              >
                · {item.maxPriceBuyers} PO
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
