import { useMemo, useState } from 'react';
import { Check, Clock, Copy, Radio, Sparkles } from 'lucide-react';
import type { OutfitMetrics, TradeEvent } from '@shared/types';
import {
  formatEta,
  formatRelativeTime,
  formatSilver,
  tierBadgeClasses,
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

  // Latest sales directly from lastSoldTime across the market (populated immediately at Minute 0!)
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
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#10131c] p-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">
              Live Market Sales &amp; Activity Timeline
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Spot which outfits are actively being listed right now — especially during Pearl Shop weekly discounts.
          </p>
        </div>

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
            Premium Only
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
            All Tiers
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Column 1: Live Detected Poller Events */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#10131c] p-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Real-Time Poller Trade Detections
              </h3>
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              {filteredEvents.length} logged
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-xs font-medium text-zinc-300">
                Listening for new outfit sales...
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[11px] text-zinc-500">
                Every 5 minutes, BDOcRONS compares total trade counters across all 1,660+ outfits and logs exact live sales here as they happen.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-white/[0.05]">
              {filteredEvents.map((ev) => {
                const outfit = outfitMap.get(ev.itemId);
                return (
                  <div
                    key={ev.id}
                    onClick={() => outfit && onSelectOutfit(outfit)}
                    className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition hover:bg-white/[0.03]"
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
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                            +{ev.deltaTrades} SOLD
                          </span>
                          <span className="truncate text-xs font-semibold text-zinc-100">
                            {ev.itemName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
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

                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {formatRelativeTime(ev.detectedAt, nowSec)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Most Recently Sold on Central Market (by lastSoldTime) */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#10131c] p-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Most Recently Sold (Last 48h)
              </h3>
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              {latestMarketSales.length} outfits
            </span>
          </div>

          <div className="mt-3 max-h-[600px] divide-y divide-white/[0.05] overflow-y-auto pr-1">
            {latestMarketSales.map((outfit) => (
              <div
                key={outfit.id}
                onClick={() => onSelectOutfit(outfit)}
                className="group flex cursor-pointer items-center justify-between gap-3 py-2.5 transition hover:bg-white/[0.03]"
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
                      <span className="truncate text-xs font-semibold text-zinc-100 group-hover:text-amber-300">
                        {outfit.name}
                      </span>
                      <span
                        className={`hidden shrink-0 rounded border px-1 py-0.2 text-[9px] font-medium sm:inline-block ${tierBadgeClasses(outfit.outfitTier)}`}
                      >
                        {tierLabel(outfit.outfitTier)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
                      <span
                        className={`font-mono font-semibold ${
                          outfit.maxPriceBuyers === 0
                            ? 'text-emerald-400'
                            : (outfit.maxPriceBuyers ?? 999) <= 10
                              ? 'text-amber-300'
                              : 'text-zinc-400'
                        }`}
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
                        className="inline-flex items-center gap-0.5 text-[10px] text-zinc-500 hover:text-zinc-200"
                      >
                        {copiedId === outfit.id ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <span
                  className={`shrink-0 font-mono text-[11px] font-semibold ${
                    outfit.hoursSinceLastSale !== null &&
                    outfit.hoursSinceLastSale <= 2
                      ? 'text-emerald-400'
                      : 'text-zinc-400'
                  }`}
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
