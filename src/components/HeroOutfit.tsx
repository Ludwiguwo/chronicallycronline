import { Check, Copy } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import { formatRelativeTime, formatSilver, tierLabel } from '../lib/format';
import { OrbitalDial } from './OrbitalDial';

export type BuyStrategy = 'long' | 'short';

interface HeroOutfitProps {
  outfit: OutfitMetrics;
  strategy: BuyStrategy;
  onStrategyChange: (s: BuyStrategy) => void;
  regionLabel: string;
  copied: boolean;
  onCopy: () => void;
  nowSec: number;
}

function splitOutfitName(name: string): {
  classTag: string | null;
  coreTitle: string;
  suffix: string | null;
} {
  let rest = name.trim();
  let classTag: string | null = null;
  const prefixMatch = rest.match(/^\[([^\]]+)\]\s*/);
  if (prefixMatch) {
    classTag = prefixMatch[1];
    rest = rest.slice(prefixMatch[0].length);
  }

  const suffixMatch = rest.match(
    /\s+(Premium Set|Premium Outfit Box|Classic Set|Classic Outfit Box|Succession Classic Box|Awakening Set|Outfit Set [AB]|Outfit Set|Outfit Box)$/i,
  );
  if (suffixMatch) {
    const suffix = suffixMatch[1];
    const coreTitle = rest.slice(0, rest.length - suffixMatch[0].length).trim();
    return { classTag, coreTitle: coreTitle || rest, suffix };
  }

  return { classTag, coreTitle: rest, suffix: null };
}

export function HeroOutfit({
  outfit,
  strategy,
  onStrategyChange,
  regionLabel,
  copied,
  onCopy,
  nowSec,
}: HeroOutfitProps) {
  const parts = splitOutfitName(outfit.name);
  const isShort = strategy === 'short';

  const displayWait = isShort ? outfit.shortTermFillDays : outfit.expectedFillDays;
  const displayProb = isShort ? outfit.shortTermFillProb24h : outfit.fillProb3d;
  const displayPace = isShort
    ? outfit.shortTermSalesPerDay
    : outfit.estimatedSalesPerDay;

  return (
    <section className="pt-8 pb-10 sm:pt-10 sm:pb-12">
      {/* Minimal Strategy Switch: Long-Term vs Short-Term Buy */}
      <div
        className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4"
        style={{ borderColor: 'var(--border-1)' }}
      >
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onStrategyChange('long')}
            className="cursor-pointer pb-1.5 text-left transition"
            style={{
              borderBottom: !isShort
                ? '2px solid var(--accent)'
                : '2px solid transparent',
            }}
          >
            <span
              className="font-serif-display text-lg font-medium"
              style={{ color: !isShort ? 'var(--ink-1)' : 'var(--ink-3)' }}
            >
              Long-Term
            </span>
            <span
              className="ml-2 hidden font-mono text-[10px] uppercase tracking-[0.1em] sm:inline"
              style={{ color: !isShort ? 'var(--accent-ink)' : 'var(--ink-3)' }}
            >
              Set &amp; forget
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStrategyChange('short')}
            className="cursor-pointer pb-1.5 text-left transition"
            style={{
              borderBottom: isShort
                ? '2px solid var(--cron)'
                : '2px solid transparent',
            }}
          >
            <span
              className="font-serif-display text-lg font-medium"
              style={{ color: isShort ? 'var(--ink-1)' : 'var(--ink-3)' }}
            >
              Short-Term Buy
            </span>
            <span
              className="ml-2 hidden font-mono text-[10px] uppercase tracking-[0.1em] sm:inline"
              style={{ color: isShort ? 'var(--cron)' : 'var(--ink-3)' }}
            >
              Hot today
            </span>
          </button>
        </div>

        <p
          className="text-xs leading-relaxed"
          style={{ color: 'var(--ink-3)' }}
        >
          {isShort
            ? 'Boxes moving today with tiny PO queues — faster right now, more volatile.'
            : 'Steady multi-day sellers with resilient queues — ideal if you check every few days.'}
        </p>
      </div>

      {/* Main Asymmetric Editorial Composition (zero background watermark!) */}
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        {/* Left: Sculptural Typography & Single Copy CTA */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  outfit.inStock || isShort ? 'var(--cron)' : 'var(--accent)',
              }}
            />
            <span
              className="font-mono text-[11px] font-medium uppercase tracking-[0.16em]"
              style={{
                color:
                  outfit.inStock || isShort
                    ? 'var(--cron)'
                    : 'var(--accent-ink)',
              }}
            >
              {outfit.inStock
                ? `In Stock Now · ${regionLabel} Central Market`
                : isShort
                  ? `Top Short-Term ${tierLabel(outfit.outfitTier)} Buy · ${regionLabel}`
                  : `Top Long-Term ${tierLabel(outfit.outfitTier)} Pick · ${regionLabel}`}
            </span>
          </div>

          {/* Icon + Oversized Serif Title */}
          <div className="mt-5 flex items-start gap-4 sm:gap-5">
            <div
              className="mt-1.5 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border p-1 sm:h-16 sm:w-16"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-2)',
              }}
            >
              <img
                src={outfit.iconUrl}
                alt={outfit.name}
                className="h-full w-full rounded-lg object-cover"
              />
            </div>

            <div className="min-w-0">
              {parts.classTag && (
                <div
                  className="font-mono text-xs font-medium uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {parts.classTag}
                </div>
              )}

              <h1
                className="font-serif-display mt-1 text-4xl font-normal leading-[1.05] sm:text-5xl lg:text-[52px]"
                style={{ color: 'var(--ink-1)' }}
              >
                {parts.coreTitle}
                {parts.suffix && (
                  <>
                    {' '}
                    <span
                      className="italic font-normal"
                      style={{
                        color: isShort ? 'var(--cron)' : 'var(--accent)',
                      }}
                    >
                      {parts.suffix}
                    </span>
                  </>
                )}
              </h1>
            </div>
          </div>

          {/* Single Primary CTA + Bid Whisper */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-full px-6 py-3 text-sm font-medium transition-all hover:opacity-90 active:scale-[0.98]"
              style={{
                backgroundColor: copied
                  ? 'var(--cron)'
                  : isShort
                    ? 'var(--cron)'
                    : 'var(--accent)',
                color: '#11100E',
              }}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied — Paste in Central Market
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Name for Market
                </>
              )}
            </button>

            <div
              className="font-mono text-xs leading-relaxed"
              style={{ color: 'var(--ink-2)' }}
            >
              Bid{' '}
              <strong style={{ color: 'var(--ink-1)' }}>
                {formatSilver(outfit.effectiveBidPrice)}
              </strong>{' '}
              · {outfit.cronStones} Crons (
              {formatSilver(outfit.silverPerCron)}/ea)
            </div>
          </div>
        </div>

        {/* Right: Bespoke BDO Orbital Wait-Dial */}
        <div className="flex justify-center lg:col-span-5 lg:justify-end">
          <OrbitalDial
            waitDays={displayWait}
            fillProb={displayProb}
            horizonLabel={isShort ? 'in 24h' : 'in 3 days'}
            inStock={outfit.inStock}
            maxPriceBuyers={outfit.maxPriceBuyers}
            oddsPerSale={outfit.oddsPerSale}
            mode={strategy}
          />
        </div>
      </div>

      {/* Minimal Architectural Metric Rule */}
      <div
        className="mt-10 grid grid-cols-2 gap-y-5 border-y py-5 sm:grid-cols-4 sm:divide-x"
        style={{ borderColor: 'var(--border-1)' }}
      >
        <div className="sm:pr-6">
          <div
            className="font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            Max-Price POs
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{
              color:
                outfit.maxPriceBuyers === 0 ? 'var(--cron)' : 'var(--ink-1)',
            }}
          >
            {outfit.maxPriceBuyers ?? '—'}
          </div>
        </div>

        <div className="sm:px-6" style={{ borderColor: 'var(--border-1)' }}>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            {isShort ? 'Sold (Last 24h)' : 'Last Sold'}
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{ color: isShort && outfit.trades24h > 0 ? 'var(--cron)' : 'var(--ink-1)' }}
          >
            {isShort
              ? `+${outfit.trades24h}`
              : formatRelativeTime(outfit.lastSoldTime, nowSec)}
          </div>
        </div>

        <div className="sm:px-6" style={{ borderColor: 'var(--border-1)' }}>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            {isShort
              ? 'Today Pace'
              : `Pace (${outfit.velocitySource === 'live' ? 'live' : 'est.'})`}
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            {displayPace.toFixed(1)}
            <span
              className="ml-1 font-mono text-xs font-normal"
              style={{ color: 'var(--ink-3)' }}
            >
              /day
            </span>
          </div>
        </div>

        <div className="sm:pl-6" style={{ borderColor: 'var(--border-1)' }}>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            Savings vs NPC
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{ color: 'var(--cron)' }}
          >
            {outfit.silverSavedVsNpc && outfit.silverSavedVsNpc > 0
              ? formatSilver(outfit.silverSavedVsNpc)
              : '—'}
          </div>
        </div>
      </div>
    </section>
  );
}
