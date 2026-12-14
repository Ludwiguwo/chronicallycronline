import { useMemo, useState } from 'react';
import { Check, Clock, Copy, Radio, Sparkles } from 'lucide-react';
import type { OutfitMetrics, TradeEvent } from '@shared/types';
import {
  formatEta,
  formatRelativeTime,
  formatSilver,
  tierBadgeStyle,
  tierLabel,
} from '../lib/format';
import { OutfitIcon } from './OutfitIcon';

interface LiveFeedProps {
  recentEvents: TradeEvent[];
  outfits: OutfitMetrics[];
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  nowSec: number;
}

export function LiveFeed({
  recentEvents,
  outfits,
  onSelectOutfit,
  nowSec,
}: LiveFeedProps) {
  const [onlyPremium, setOnlyPremium] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const outfitMap = useMemo(
    () => new Map(outfits.map((o) => [o.id, o])),
    [outfits],
  );

  const latestMarketSales = useMemo(() => {
    return outfits
      .filter((o) => {
        if (!o.lastSoldTime) return false;
        if (onlyPremium && o.outfitTier !== 'premium') return false;
        return nowSec - o.lastSoldTime <= 48 * 3600;
      })
      .sort((a, b) => (b.lastSoldTime ?? 0) - (a.lastSoldTime ?? 0))
      .slice(0, 60);
  }, [outfits, onlyPremium, nowSec]);

  const filteredEvents = useMemo(() => {
    return recentEvents.filter((ev) =>
      onlyPremium ? ev.outfitTier === 'premium' : true,
    );
  }, [recentEvents, onlyPremium]);

  const handleCopy = (e: React.MouseEvent, id: number, name: string) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(name);
    setCopiedId(id);
    setTimeout(
      () => setCopiedId((prev) => (prev === id ? null : prev)),
      1500,
    );
  };

  return (
    <section className="space-y-5">
      <div className="anth-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4" style={{ color: 'var(--sage)' }} />
            <h2
              className="font-serif-display text-xl font-medium"
              style={{ color: 'var(--ink-1)' }}
            >
              Live market sales &amp; activity ledger
            </h2>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-2)' }}>
            Spot which outfits are actively being listed right now—especially during Pearl Shop weekly discounts.
          </p>
        </div>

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
            Premium Only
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
            All Tiers
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Column 1: Live Detected Poller Events */}
        <div className="anth-card rounded-2xl p-4">
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: 'var(--border-1)' }}
          >
            <div className="flex items-center gap-2">
              <Sparkles
                className="h-4 w-4"
                style={{ color: 'var(--sage)' }}
              />
              <h3
                className="text-xs font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--ink-2)' }}
              >
                Real-Time Poller Trade Detections
              </h3>
            </div>
            <span
              className="font-mono text-[11px]"
              style={{ color: 'var(--ink-3)' }}
            >
              {filteredEvents.length} logged
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="py-12 text-center">
              <p
                className="font-serif-display text-sm font-medium"
                style={{ color: 'var(--ink-1)' }}
              >
                Listening for new outfit sales...
              </p>
              <p
                className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed"
                style={{ color: 'var(--ink-3)' }}
              >
                Every 5 minutes, BDOcRONS compares total trade counters across 1,660+ outfits and logs exact live sales here as they occur.
              </p>
            </div>
          ) : (
            <div className="mt-2">
              {filteredEvents.map((ev) => {
                const outfit = outfitMap.get(ev.itemId);
                return (
                  <div
                    key={ev.id}
                    onClick={() => outfit && onSelectOutfit(outfit)}
                    className="flex cursor-pointer items-center justify-between gap-3 border-b py-2.5 transition last:border-b-0 hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: 'var(--border-1)' }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <OutfitIcon
                        iconUrl={ev.iconUrl}
                        name={ev.itemName}
                        tier={ev.outfitTier}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--sage-soft)',
                              color: 'var(--sage)',
                            }}
                          >
                            +{ev.deltaTrades} SOLD
                          </span>
                          <span
                            className="truncate text-xs font-semibold"
                            style={{ color: 'var(--ink-1)' }}
                          >
                            {ev.itemName}
                          </span>
                        </div>
                        <div
                          className="mt-0.5 flex items-center gap-2 text-[11px]"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          <span>{ev.className}</span>
                          <span>·</span>
                          <span className="font-mono">
                            {formatSilver(ev.price)}
                          </span>
                          {ev.maxPriceBuyers !== null && (
                            <>
                              <span>·</span>
                              <span className="font-mono">
                                {ev.maxPriceBuyers} POs
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className="shrink-0 font-mono text-[11px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {formatRelativeTime(ev.detectedAt, nowSec)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Most Recently Sold on Central Market */}
        <div className="anth-card rounded-2xl p-4">
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: 'var(--border-1)' }}
          >
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <h3
                className="text-xs font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--ink-2)' }}
              >
                Most Recently Sold (Last 48h)
              </h3>
            </div>
            <span
              className="font-mono text-[11px]"
              style={{ color: 'var(--ink-3)' }}
            >
              {latestMarketSales.length} outfits
            </span>
          </div>

          <div className="mt-2 max-h-[600px] overflow-y-auto pr-1">
            {latestMarketSales.map((outfit) => (
              <div
                key={outfit.id}
                onClick={() => onSelectOutfit(outfit)}
                className="group flex cursor-pointer items-center justify-between gap-3 border-b py-2.5 transition last:border-b-0 hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-1)' }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <OutfitIcon
                    iconUrl={outfit.iconUrl}
                    name={outfit.name}
                    tier={outfit.outfitTier}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="truncate text-xs font-semibold transition group-hover:text-[var(--accent-ink)]"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {outfit.name}
                      </span>
                      <span
                        className="hidden shrink-0 rounded-full border px-1.5 py-0.2 text-[9px] font-medium sm:inline-block"
                        style={tierBadgeStyle(outfit.outfitTier)}
                      >
                        {tierLabel(outfit.outfitTier)}
                      </span>
                    </div>
                    <div
                      className="mt-0.5 flex items-center gap-2 text-[11px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      <span
                        className="font-mono font-semibold"
                        style={{
                          color:
                            outfit.maxPriceBuyers === 0
                              ? 'var(--sage)'
                              : (outfit.maxPriceBuyers ?? 999) <= 10
                                ? 'var(--ochre)'
                                : 'var(--ink-2)',
                        }}
                      >
                        {outfit.maxPriceBuyers ?? '—'} POs
                      </span>
                      <span>·</span>
                      <span className="font-mono">
                        ETA {formatEta(outfit.expectedFillDays, outfit.inStock)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopy(e, outfit.id, outfit.name)}
                        className="inline-flex items-center gap-0.5 transition hover:opacity-80"
                        style={{
                          color:
                            copiedId === outfit.id
                              ? 'var(--sage)'
                              : 'var(--ink-3)',
                        }}
                      >
                        {copiedId === outfit.id ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <span
                  className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
                  style={{
                    color:
                      outfit.hoursSinceLastSale !== null &&
                      outfit.hoursSinceLastSale <= 2
                        ? 'var(--sage)'
                        : 'var(--ink-3)',
                  }}
                >
                  {formatRelativeTime(outfit.lastSoldTime, nowSec)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
