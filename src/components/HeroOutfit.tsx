import { Check, Copy } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import {
  formatRelativeTime,
  formatSilver,
  tierLabel,
} from '../lib/format';
import { OrbitalDial } from './OrbitalDial';

interface HeroOutfitProps {
  outfit: OutfitMetrics;
  regionLabel: string;
  copied: boolean;
  onCopy: () => void;
  nowSec: number;
}

/**
 * Splits "[Maegu] Kibelius Divinus Premium Set" into structured editorial parts
 * so the headline renders with refined serif + italic terracotta cadence.
 */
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
  regionLabel,
  copied,
  onCopy,
  nowSec,
}: HeroOutfitProps) {
  const parts = splitOutfitName(outfit.name);

  return (
    <section className="relative pt-8 pb-10 sm:pt-12 sm:pb-14">
      {/* Monumental Architectural Watermark "01" */}
      <div
        aria-hidden="true"
        className="font-serif-display pointer-events-none absolute -top-2 right-0 hidden select-none text-[168px] font-light leading-none lg:block"
        style={{ color: 'var(--ink-ghost)' }}
      >
        01
      </div>

      {/* Main Asymmetric Editorial Composition */}
      <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        {/* Left: Sculptural Editorial Typography & Single Action */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: outfit.inStock
                  ? 'var(--sage)'
                  : 'var(--accent)',
              }}
            />
            <span
              className="font-mono text-[11px] font-medium uppercase tracking-[0.16em]"
              style={{
                color: outfit.inStock ? 'var(--sage)' : 'var(--accent-ink)',
              }}
            >
              {outfit.inStock
                ? `In Stock Now · ${regionLabel} Central Market`
                : `Most Reliable ${tierLabel(outfit.outfitTier)} Pick · ${regionLabel} Market`}
            </span>
          </div>

          {/* Class Kicker + Framed Museum Stamp Icon */}
          <div className="mt-6 flex items-start gap-4 sm:gap-5">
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
                className="font-serif-display mt-1 text-4xl font-normal leading-[1.04] sm:text-5xl lg:text-[54px]"
                style={{ color: 'var(--ink-1)' }}
              >
                {parts.coreTitle}
                {parts.suffix && (
                  <>
                    {' '}
                    <span
                      className="italic font-normal"
                      style={{ color: 'var(--accent)' }}
                    >
                      {parts.suffix}
                    </span>
                  </>
                )}
              </h1>
            </div>
          </div>

          {/* Primary Single CTA + Bid Whisper */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-full px-6 py-3 text-sm font-medium transition-all hover:opacity-90 active:scale-[0.98]"
              style={{
                backgroundColor: copied ? 'var(--sage)' : 'var(--ink-1)',
                color: 'var(--bg-canvas)',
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

        {/* Right: Bespoke Architectural Orbital Wait-Dial */}
        <div className="flex justify-center lg:col-span-5 lg:justify-end">
          <OrbitalDial
            expectedFillDays={outfit.expectedFillDays}
            fillProb3d={outfit.fillProb3d}
            inStock={outfit.inStock}
            maxPriceBuyers={outfit.maxPriceBuyers}
            oddsPerSale={outfit.oddsPerSale}
          />
        </div>
      </div>

      {/* Minimal Architectural Metric Rule (hairlines only, zero boxes) */}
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
                outfit.maxPriceBuyers === 0 ? 'var(--sage)' : 'var(--ink-1)',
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
            Last Sold
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            {formatRelativeTime(outfit.lastSoldTime, nowSec)}
          </div>
        </div>

        <div className="sm:px-6" style={{ borderColor: 'var(--border-1)' }}>
          <div
            className="font-mono text-[10px] uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            Pace ({outfit.velocitySource === 'live' ? '24h live' : 'est.'})
          </div>
          <div
            className="font-serif-display mt-1 text-2xl font-medium tabular-nums"
            style={{ color: 'var(--ink-1)' }}
          >
            {outfit.estimatedSalesPerDay.toFixed(1)}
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
            style={{ color: 'var(--sage)' }}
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
