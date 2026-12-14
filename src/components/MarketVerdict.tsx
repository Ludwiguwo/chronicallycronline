import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Pin,
  Search,
  Sparkles,
  X,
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

interface MarketVerdictProps {
  topPicks: OutfitMetrics[];
  allOutfits: OutfitMetrics[];
  inStockItems: OutfitMetrics[];
  activePoOutfit: OutfitMetrics | null;
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  onSetActivePo: (id: number | null) => void;
  onCopyName: (outfit: OutfitMetrics) => void;
  copiedId: number | null;
  nowSec: number;
  tierHeading: string;
  regionLabel: string;
}

export function MarketVerdict({
  topPicks,
  allOutfits,
  inStockItems,
  activePoOutfit,
  onSelectOutfit,
  onSetActivePo,
  onCopyName,
  copiedId,
  nowSec,
  tierHeading,
  regionLabel,
}: MarketVerdictProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  const bestPick = topPicks[0] ?? null;
  const runnersUp = topPicks.slice(1, 3);

  const pickerMatches = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const pool = allOutfits.filter((o) => o.maxPriceBuyers !== null);
    if (!q) {
      // Show popular crowded outfits first so users can quickly pick what they usually PO
      return [...pool]
        .sort((a, b) => (b.maxPriceBuyers ?? 0) - (a.maxPriceBuyers ?? 0))
        .slice(0, 8);
    }
    return pool
      .filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          o.className.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [allOutfits, pickerQuery]);

  if (!bestPick) return null;

  // Dynamic plain-English editorial summary for the #1 pick
  const verdictSentence = (() => {
    if (bestPick.inStock) {
      return `Currently listed in stock (${bestPick.currentStock || bestPick.totalSellers} available) for instant purchase at ${formatSilver(bestPick.effectiveBidPrice)} — skip the pre-order lottery entirely.`;
    }
    const soldClause =
      bestPick.trades24h > 0
        ? `actively moving with +${bestPick.trades24h} live sale${bestPick.trades24h === 1 ? '' : 's'} detected`
        : `last sold ${formatRelativeTime(bestPick.lastSoldTime, nowSec)}`;
    const queueClause =
      bestPick.maxPriceBuyers === 0
        ? 'zero competing max-price pre-orders (100% odds on the next listing)'
        : `${bestPick.maxPriceBuyers} competing max-price pre-order${bestPick.maxPriceBuyers === 1 ? '' : 's'} (${formatPct(bestPick.oddsPerSale)} odds per listing)`;
    const saveClause =
      bestPick.silverSavedVsNpc && bestPick.silverSavedVsNpc > 0
        ? `, saving ${formatSilver(bestPick.silverSavedVsNpc)} vs Blacksmith Crons`
        : '';
    return `Currently ${soldClause} against ${queueClause} — estimated ${formatEta(bestPick.expectedFillDays)} fill wait${saveClause}.`;
  })();

  const speedupRatio =
    activePoOutfit &&
    activePoOutfit.id !== bestPick.id &&
    activePoOutfit.expectedFillDays !== null &&
    bestPick.expectedFillDays !== null &&
    bestPick.expectedFillDays > 0
      ? activePoOutfit.expectedFillDays / bestPick.expectedFillDays
      : null;

  return (
    <div className="flex h-full flex-col gap-3.5">
      {/* Instant Buy Callout (only when stock > 0) */}
      {inStockItems.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3"
          style={{
            backgroundColor: 'var(--sage-soft)',
            borderColor: 'var(--sage-border)',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--sage)' }}>
            <Zap className="h-4 w-4" />
            <span>
              Instant Buy: {inStockItems.length} box
              {inStockItems.length > 1 ? 'es' : ''} in stock right now
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {inStockItems.slice(0, 2).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectOutfit(item)}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--sage-border)',
                  color: 'var(--ink-1)',
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main #1 Verdict Editorial Card */}
      <div
        className="anth-card relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6"
        style={{
          borderTopWidth: '3px',
          borderTopColor: 'var(--accent)',
        }}
      >
        <div>
          {/* Kicker & Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent)' }}
              >
                01 · {regionLabel} Live Verdict
              </span>
              <span style={{ color: 'var(--border-2)' }}>·</span>
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--ink-3)' }}
              >
                {tierHeading}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {bestPick.trades24h > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage-border)',
                    color: 'var(--sage)',
                  }}
                >
                  <Sparkles className="h-3 w-3" />+{bestPick.trades24h} live
                </span>
              )}
              <span
                className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold"
                style={gradeBadgeStyle(bestPick.speedGrade)}
              >
                Grade {bestPick.speedGrade}
              </span>
            </div>
          </div>

          {/* Oversized Editorial Headline + Icon */}
          <div className="mt-4 flex items-start gap-4">
            <OutfitIcon
              iconUrl={bestPick.iconUrl}
              name={bestPick.name}
              tier={bestPick.outfitTier}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h2
                onClick={() => onSelectOutfit(bestPick)}
                className="font-serif-display cursor-pointer text-2xl font-semibold leading-tight transition hover:text-[var(--accent-ink)] sm:text-[28px]"
                style={{ color: 'var(--ink-1)' }}
              >
                {bestPick.name}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="rounded-md px-2 py-0.5 font-medium"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--ink-2)',
                  }}
                >
                  {bestPick.className}
                </span>
                <span
                  className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                  style={tierBadgeStyle(bestPick.outfitTier)}
                >
                  {tierLabel(bestPick.outfitTier)} · {bestPick.cronStones} Crons
                </span>
                <span
                  className="font-mono text-[11px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {bestPick.totalTrades.toLocaleString()} lifetime trades
                </span>
              </div>
            </div>
          </div>

          {/* Editorial Verdict Sentence */}
          <p
            className="mt-4 text-sm leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            {verdictSentence}
          </p>

          {/* 4-Metric Hairline Strip */}
          <div
            className="mt-5 grid grid-cols-2 divide-y rounded-xl border sm:grid-cols-4 sm:divide-x sm:divide-y-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-1)',
            }}
          >
            <div
              className="px-3.5 py-3"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-3)' }}
              >
                Expected Wait
              </div>
              <div
                className="mt-0.5 font-mono text-xl font-bold tabular-nums"
                style={{ color: 'var(--ink-1)' }}
              >
                {formatEta(bestPick.expectedFillDays, bestPick.inStock)}
              </div>
            </div>

            <div
              className="px-3.5 py-3"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-3)' }}
              >
                24h Fill Chance
              </div>
              <div
                className="mt-0.5 font-mono text-xl font-bold tabular-nums"
                style={{ color: 'var(--sage)' }}
              >
                {formatPct(bestPick.fillProb24h)}
              </div>
            </div>

            <div
              className="px-3.5 py-3"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-3)' }}
              >
                Max-Price POs
              </div>
              <div
                className="mt-0.5 font-mono text-xl font-bold tabular-nums"
                style={{
                  color:
                    bestPick.maxPriceBuyers === 0
                      ? 'var(--sage)'
                      : 'var(--ink-1)',
                }}
              >
                {bestPick.maxPriceBuyers ?? '—'}
                <span
                  className="ml-1 text-[10px] font-normal"
                  style={{ color: 'var(--ink-3)' }}
                >
                  ({formatPct(bestPick.oddsPerSale)})
                </span>
              </div>
            </div>

            <div
              className="px-3.5 py-3"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-3)' }}
              >
                Silver / Cron
              </div>
              <div
                className="mt-0.5 font-mono text-xl font-bold tabular-nums"
                style={{ color: 'var(--ink-1)' }}
              >
                {formatSilver(bestPick.silverPerCron)}
              </div>
            </div>
          </div>

          {/* Primary Action Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyName(bestPick)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 active:scale-[0.99]"
              style={{
                backgroundColor:
                  copiedId === bestPick.id ? 'var(--sage)' : 'var(--accent)',
                color: '#FAF9F5',
              }}
            >
              {copiedId === bestPick.id ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied for Market
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Name for Market
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectOutfit(bestPick)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-2)',
                color: 'var(--ink-1)',
              }}
            >
              Inspect Order Book
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: activePoOutfit
                  ? 'var(--accent-soft)'
                  : 'var(--bg-canvas)',
                borderColor: activePoOutfit
                  ? 'var(--accent-border)'
                  : 'var(--border-2)',
                color: activePoOutfit ? 'var(--accent-ink)' : 'var(--ink-2)',
              }}
            >
              <Pin className="h-3.5 w-3.5" />
              {activePoOutfit ? 'Change My PO' : 'Compare My Current PO'}
            </button>
          </div>

          {/* Searchable Active PO Quick Picker */}
          {pickerOpen && (
            <div
              className="mt-3 rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-2)',
              }}
            >
              <div className="flex items-center gap-2">
                <Search
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--ink-3)' }}
                />
                <input
                  type="text"
                  autoFocus
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Which outfit do you currently have pre-ordered in BDO?"
                  className="w-full bg-transparent text-xs focus:outline-none"
                  style={{ color: 'var(--ink-1)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen(false);
                    setPickerQuery('');
                  }}
                  style={{ color: 'var(--ink-3)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div
                className="mt-2 max-h-44 divide-y overflow-y-auto border-t pt-1"
                style={{ borderColor: 'var(--border-1)' }}
              >
                {pickerMatches.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSetActivePo(item.id);
                      setPickerOpen(false);
                      setPickerQuery('');
                    }}
                    className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: 'var(--border-1)' }}
                  >
                    <span
                      className="truncate font-medium"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {item.name}
                    </span>
                    <span
                      className="shrink-0 font-mono text-[11px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {item.maxPriceBuyers} POs · {formatEta(item.expectedFillDays)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dual 14-Day Cumulative Fill Probability Curve (when user compares their Active PO) */}
          {activePoOutfit && (
            <ActivePoDuel
              activePo={activePoOutfit}
              bestPick={bestPick}
              speedupRatio={speedupRatio}
              onClear={() => onSetActivePo(null)}
            />
          )}
        </div>

        {/* Compact Runner-Up Editorial Shelf (#2 & #3) */}
        {runnersUp.length > 0 && (
          <div
            className="mt-5 border-t pt-3.5"
            style={{ borderColor: 'var(--border-1)' }}
          >
            <div
              className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--ink-3)' }}
            >
              Next Fastest Alternatives
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {runnersUp.map((outfit, idx) => (
                <div
                  key={outfit.id}
                  onClick={() => onSelectOutfit(outfit)}
                  className="group flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition hover:bg-[var(--bg-hover)]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-1)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="font-mono text-[11px] font-semibold"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      #{idx + 2}
                    </span>
                    <OutfitIcon
                      iconUrl={outfit.iconUrl}
                      name={outfit.name}
                      tier={outfit.outfitTier}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-semibold transition group-hover:text-[var(--accent-ink)]"
                        style={{ color: 'var(--ink-1)' }}
                      >
                        {outfit.name}
                      </div>
                      <div
                        className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px]"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        <span>{outfit.maxPriceBuyers ?? '—'} POs</span>
                        <span>·</span>
                        <span style={{ color: 'var(--sage)' }}>
                          {formatPct(outfit.fillProb24h)}/24h
                        </span>
                        {outfit.trades24h > 0 && (
                          <span
                            className="rounded px-1 font-semibold"
                            style={{
                              backgroundColor: 'var(--sage-soft)',
                              color: 'var(--sage)',
                            }}
                          >
                            +{outfit.trades24h}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className="font-mono text-xs font-bold tabular-nums"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {formatEta(outfit.expectedFillDays, outfit.inStock)}
                    </span>
                    <button
                      type="button"
                      title="Copy outfit name"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyName(outfit);
                      }}
                      className="rounded-md p-1 transition hover:bg-[var(--bg-subtle)]"
                      style={{
                        color:
                          copiedId === outfit.id
                            ? 'var(--sage)'
                            : 'var(--ink-3)',
                      }}
                    >
                      {copiedId === outfit.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 14-Day Cumulative Fill Probability Curve comparing user's current BDO PO vs #1 Pick
 */
function ActivePoDuel({
  activePo,
  bestPick,
  speedupRatio,
  onClear,
}: {
  activePo: OutfitMetrics;
  bestPick: OutfitMetrics;
  speedupRatio: number | null;
  onClear: () => void;
}) {
  const W = 440;
  const H = 84;
  const PAD_X = 6;
  const PAD_Y = 8;

  const rateA =
    activePo.inStock
      ? 100
      : activePo.maxPriceBuyers !== null
        ? activePo.estimatedSalesPerDay / (activePo.maxPriceBuyers + 1)
        : 0.01;
  const rateB =
    bestPick.inStock
      ? 100
      : bestPick.maxPriceBuyers !== null
        ? bestPick.estimatedSalesPerDay / (bestPick.maxPriceBuyers + 1)
        : 0.01;

  const buildCurve = (rate: number) => {
    const pts: string[] = [];
    for (let day = 0; day <= 14; day++) {
      const p = 1 - Math.exp(-rate * day);
      const x = PAD_X + (day / 14) * (W - PAD_X * 2);
      const y = H - PAD_Y - p * (H - PAD_Y * 2);
      pts.push(`${day === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const p7My = 1 - Math.exp(-rateA * 7);
  const p7Best = 1 - Math.exp(-rateB * 7);

  return (
    <div
      className="mt-4 rounded-xl border p-3.5"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--accent-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--accent-ink)' }}
          >
            Your PO vs #1 Pick
          </span>
          <span style={{ color: 'var(--border-2)' }}>·</span>
          <span className="font-semibold" style={{ color: 'var(--ink-1)' }}>
            {activePo.name}
          </span>
          {speedupRatio && speedupRatio > 1.15 ? (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
              }}
            >
              <ArrowRight className="h-3 w-3" />
              Switching is{' '}
              {speedupRatio >= 2
                ? `${speedupRatio.toFixed(1)}× faster`
                : `${Math.round((speedupRatio - 1) * 100)}% faster`}
            </span>
          ) : activePo.id === bestPick.id ? (
            <span
              className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
              }}
            >
              Already optimal
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] hover:underline"
          style={{ color: 'var(--ink-3)' }}
        >
          Clear
        </button>
      </div>

      {/* Dual Cumulative Fill Probability Curve (Day 0 -> Day 14) */}
      <div className="mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full overflow-visible">
          {/* 50% horizontal guide */}
          <line
            x1={PAD_X}
            y1={H / 2}
            x2={W - PAD_X}
            y2={H / 2}
            stroke="var(--border-1)"
            strokeDasharray="3 3"
          />
          <path
            d={buildCurve(rateA)}
            fill="none"
            stroke="var(--ink-2)"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
          <path
            d={buildCurve(rateB)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <div
          className="mt-1 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]"
          style={{ color: 'var(--ink-3)' }}
        >
          <span>Day 0</span>
          <div className="flex items-center gap-3">
            <span>
              <strong style={{ color: 'var(--accent)' }}>━</strong> #1 Pick 7d:{' '}
              <strong style={{ color: 'var(--ink-1)' }}>
                {formatPct(p7Best)}
              </strong>
            </span>
            <span>
              <strong style={{ color: 'var(--ink-2)' }}>╌</strong> Your PO 7d:{' '}
              <strong style={{ color: 'var(--ink-1)' }}>
                {formatPct(p7My)}
              </strong>
            </span>
          </div>
          <span>Day 14</span>
        </div>
      </div>
    </div>
  );
}
