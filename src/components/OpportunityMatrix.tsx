import { useMemo, useState } from 'react';
import { Compass, Sparkles } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import { formatEta, formatPct, formatRelativeTime } from '../lib/format';

interface OpportunityMatrixProps {
  outfits: OutfitMetrics[];
  bestPick: OutfitMetrics | null;
  activePoOutfit: OutfitMetrics | null;
  selectedClass: string;
  onSelectOutfit: (outfit: OutfitMetrics) => void;
  nowSec: number;
}

const CHART_W = 540;
const CHART_H = 350;
const PAD_L = 44;
const PAD_R = 18;
const PAD_T = 22;
const PAD_B = 38;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;

const X_TICKS = [0, 2, 10, 40, 150, 320];
const Y_TICKS = [0.2, 1, 4, 15, 60];
const ISO_ETAS = [
  { days: 1, label: '1d wait' },
  { days: 3, label: '3d' },
  { days: 10, label: '10d' },
  { days: 30, label: '30d' },
];

export function OpportunityMatrix({
  outfits,
  bestPick,
  activePoOutfit,
  selectedClass,
  onSelectOutfit,
  nowSec,
}: OpportunityMatrixProps) {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [onlySurges, setOnlySurges] = useState(false);

  const enriched = useMemo(
    () => outfits.filter((o) => o.maxPriceBuyers !== null),
    [outfits],
  );

  const surgeCount = useMemo(
    () => enriched.filter((o) => o.trades24h > 0).length,
    [enriched],
  );

  const maxPoVal = useMemo(() => {
    const rawMax = Math.max(200, ...enriched.map((o) => o.maxPriceBuyers ?? 0));
    return Math.ceil(rawMax * 1.1);
  }, [enriched]);

  const maxVelVal = useMemo(() => {
    const rawMax = Math.max(25, ...enriched.map((o) => o.estimatedSalesPerDay));
    return Math.ceil(rawMax * 1.15);
  }, [enriched]);

  const mapX = (po: number): number => {
    const norm = Math.log1p(Math.max(0, po)) / Math.log1p(maxPoVal);
    return PAD_L + Math.min(1, Math.max(0, norm)) * PLOT_W;
  };

  const mapY = (vel: number): number => {
    const norm = Math.log1p(Math.max(0, vel)) / Math.log1p(maxVelVal);
    return PAD_T + PLOT_H - Math.min(1, Math.max(0, norm)) * PLOT_H;
  };

  // Precompute iso-ETA contour curves: vel = (po + 1) / etaDays
  const contourPaths = useMemo(() => {
    return ISO_ETAS.map(({ days, label }) => {
      const pts: Array<{ x: number; y: number }> = [];
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const po = Math.expm1(t * Math.log1p(maxPoVal));
        const vel = (po + 1) / days;
        if (vel <= maxVelVal * 1.02) {
          pts.push({ x: mapX(po), y: mapY(vel) });
        }
      }
      if (pts.length < 2) return null;
      const d = pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
      const endPt = pts[pts.length - 1];
      return { days, label, d, labelX: endPt.x, labelY: endPt.y };
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [maxPoVal, maxVelVal]);

  // Sweet spot polygon: region above the 1.5-day contour line on the left side
  const sweetSpotPath = useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [];
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const po = Math.expm1(t * Math.log1p(maxPoVal));
      const vel = (po + 1) / 1.5;
      if (vel <= maxVelVal) {
        pts.push({ x: mapX(po), y: mapY(vel) });
      }
    }
    if (pts.length < 2) return '';
    const curve = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const last = pts[pts.length - 1];
    return `${curve} L${last.x.toFixed(1)},${PAD_T} L${PAD_L},${PAD_T} Z`;
  }, [maxPoVal, maxVelVal]);

  const plotted = useMemo(() => {
    return enriched
      .map((o) => {
        const po = o.maxPriceBuyers ?? 0;
        const vel = o.estimatedSalesPerDay;
        const isBest = bestPick?.id === o.id;
        const isActivePo = activePoOutfit?.id === o.id;
        const isSurging = o.trades24h > 0;
        const matchesClass =
          selectedClass === 'all' || o.className === selectedClass;
        const dimmed =
          (!matchesClass && !isBest && !isActivePo) ||
          (onlySurges && !isSurging && !isBest && !isActivePo);

        // Deterministic micro-jitter only for identical (0 PO, low vel) stacks so dots remain clickable
        const hash = ((o.id * 2654435761) >>> 0) % 100;
        const jitterX = po === 0 ? (hash / 100) * 6 : 0;

        return {
          outfit: o,
          cx: mapX(po) + jitterX,
          cy: mapY(vel),
          isBest,
          isActivePo,
          isSurging,
          dimmed,
        };
      })
      // Draw dimmed first, then normal, then surges, then active PO & #1 pick on top
      .sort((a, b) => {
        const score = (p: typeof a) =>
          p.isBest ? 4 : p.isActivePo ? 3 : p.isSurging ? 2 : p.dimmed ? 0 : 1;
        return score(a) - score(b);
      });
  }, [enriched, bestPick?.id, activePoOutfit?.id, selectedClass, onlySurges, maxPoVal, maxVelVal]);

  const hoveredPoint = useMemo(
    () => plotted.find((p) => p.outfit.id === hoveredId) ?? null,
    [plotted, hoveredId],
  );

  const bestPoint = useMemo(
    () => plotted.find((p) => p.isBest) ?? null,
    [plotted],
  );

  const activePoPoint = useMemo(
    () => plotted.find((p) => p.isActivePo) ?? null,
    [plotted],
  );

  // Curved switching vector from user's Active PO -> #1 Sweet Spot Pick
  const switchVectorPath = useMemo(() => {
    if (!bestPoint || !activePoPoint || bestPoint.outfit.id === activePoPoint.outfit.id) {
      return null;
    }
    const mx = (activePoPoint.cx + bestPoint.cx) / 2;
    const my = Math.min(activePoPoint.cy, bestPoint.cy) - 24;
    return `M${activePoPoint.cx.toFixed(1)},${activePoPoint.cy.toFixed(1)} Q${mx.toFixed(1)},${Math.max(PAD_T + 8, my).toFixed(1)} ${bestPoint.cx.toFixed(1)},${bestPoint.cy.toFixed(1)}`;
  }, [bestPoint, activePoPoint]);

  return (
    <div className="anth-card flex h-full flex-col justify-between rounded-2xl p-5">
      {/* Chart Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: 'var(--accent)' }}
            >
              02 · Market Topology
            </span>
          </div>
          <h3
            className="font-serif-display mt-0.5 text-lg font-medium leading-tight"
            style={{ color: 'var(--ink-1)' }}
          >
            Velocity vs. Queue Competition
          </h3>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-3)' }}>
            Top-left is gold: high daily sales, minimal max-price pre-orders. Click any dot to inspect.
          </p>
        </div>

        {surgeCount > 0 && (
          <button
            type="button"
            onClick={() => setOnlySurges((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition"
            style={
              onlySurges
                ? {
                    backgroundColor: 'var(--sage)',
                    borderColor: 'var(--sage)',
                    color: '#FAF9F5',
                  }
                : {
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage-border)',
                    color: 'var(--sage)',
                  }
            }
          >
            <Sparkles className="h-3 w-3" />
            Surges ({surgeCount})
          </button>
        )}
      </div>

      {/* Interactive SVG Topology Plot */}
      <div className="relative mt-3 w-full">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="h-auto w-full select-none overflow-visible"
          role="img"
          aria-label="Opportunity matrix scatter plot of outfit sales velocity versus active max-price pre-orders"
        >
          <defs>
            <marker
              id="switch-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
            </marker>
          </defs>

          {/* Plot Area Frame */}
          <rect
            x={PAD_L}
            y={PAD_T}
            width={PLOT_W}
            height={PLOT_H}
            rx={10}
            fill="var(--bg-canvas)"
            stroke="var(--border-1)"
            strokeWidth="1"
          />

          {/* Sweet Spot Zone Highlight (< 1.5d ETA) */}
          {sweetSpotPath && (
            <path
              d={sweetSpotPath}
              fill="var(--sage)"
              fillOpacity="0.09"
            />
          )}

          {/* Subtle Grid Lines */}
          {X_TICKS.filter((t) => t <= maxPoVal).map((tick) => {
            const x = mapX(tick);
            return (
              <g key={`x-${tick}`}>
                <line
                  x1={x}
                  y1={PAD_T}
                  x2={x}
                  y2={PAD_T + PLOT_H}
                  stroke="var(--border-1)"
                  strokeWidth="1"
                  strokeOpacity="0.7"
                />
                <text
                  x={x}
                  y={PAD_T + PLOT_H + 14}
                  textAnchor="middle"
                  fill="var(--ink-3)"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {Y_TICKS.filter((t) => t <= maxVelVal).map((tick) => {
            const y = mapY(tick);
            return (
              <g key={`y-${tick}`}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={PAD_L + PLOT_W}
                  y2={y}
                  stroke="var(--border-1)"
                  strokeWidth="1"
                  strokeOpacity="0.7"
                />
                <text
                  x={PAD_L - 7}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--ink-3)"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Iso-ETA Topographic Contour Lines */}
          {contourPaths.map((c) => (
            <g key={`iso-${c.days}`}>
              <path
                d={c.d}
                fill="none"
                stroke={c.days === 1 ? 'var(--sage)' : 'var(--border-2)'}
                strokeWidth={c.days === 1 ? '1.3' : '1'}
                strokeDasharray="4 4"
                strokeOpacity={c.days === 1 ? '0.65' : '0.85'}
              />
              <text
                x={Math.min(PAD_L + PLOT_W - 6, c.labelX - 4)}
                y={Math.max(PAD_T + 12, c.labelY - 5)}
                textAnchor="end"
                fill={c.days === 1 ? 'var(--sage)' : 'var(--ink-3)'}
                fontSize="8.5"
                fontFamily="var(--font-mono)"
                fontWeight={c.days === 1 ? '600' : '400'}
              >
                {c.label}
              </text>
            </g>
          ))}

          {/* Editorial Quadrant Labels */}
          <text
            x={PAD_L + 10}
            y={PAD_T + 16}
            fill="var(--sage)"
            fontSize="9"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            letterSpacing="0.08em"
          >
            SWEET SPOT · FAST &amp; OPEN
          </text>
          <text
            x={PAD_L + PLOT_W - 10}
            y={PAD_T + 16}
            textAnchor="end"
            fill="var(--ink-3)"
            fontSize="8.5"
            fontFamily="var(--font-mono)"
            letterSpacing="0.06em"
          >
            CROWDED GIANTS
          </text>
          <text
            x={PAD_L + PLOT_W - 10}
            y={PAD_T + PLOT_H - 8}
            textAnchor="end"
            fill="var(--crimson)"
            fillOpacity="0.7"
            fontSize="8.5"
            fontFamily="var(--font-mono)"
            letterSpacing="0.06em"
          >
            SLOW QUEUES
          </text>

          {/* Active PO -> #1 Pick Switching Vector */}
          {switchVectorPath && (
            <path
              d={switchVectorPath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              markerEnd="url(#switch-arrow)"
              opacity="0.85"
            />
          )}

          {/* Crosshair for Hovered Outfit */}
          {hoveredPoint && (
            <g pointerEvents="none">
              <line
                x1={hoveredPoint.cx}
                y1={PAD_T}
                x2={hoveredPoint.cx}
                y2={PAD_T + PLOT_H}
                stroke="var(--accent)"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.45"
              />
              <line
                x1={PAD_L}
                y1={hoveredPoint.cy}
                x2={PAD_L + PLOT_W}
                y2={hoveredPoint.cy}
                stroke="var(--accent)"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.45"
              />
            </g>
          )}

          {/* Data Points (All Enriched Outfits) */}
          {plotted.map((p) => {
            const isHovered = hoveredId === p.outfit.id;
            const r = p.isBest
              ? 6.5
              : p.isActivePo
                ? 6
                : p.isSurging
                  ? 4.8
                  : isHovered
                    ? 5.5
                    : 3.3;

            const fill = p.isBest
              ? 'var(--accent)'
              : p.isActivePo
                ? 'var(--ink-1)'
                : p.isSurging
                  ? 'var(--sage)'
                  : (p.outfit.expectedFillDays ?? 99) <= 2
                    ? 'var(--sage)'
                    : 'var(--slate)';

            return (
              <g
                key={p.outfit.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(p.outfit.id)}
                onMouseLeave={() =>
                  setHoveredId((cur) => (cur === p.outfit.id ? null : cur))
                }
                onClick={() => onSelectOutfit(p.outfit)}
              >
                {/* Target Halo for #1 Pick or Live Surge */}
                {p.isBest && (
                  <circle
                    cx={p.cx}
                    cy={p.cy}
                    r={12}
                    fill="var(--accent)"
                    fillOpacity="0.18"
                    stroke="var(--accent)"
                    strokeWidth="1.2"
                  />
                )}
                {p.isSurging && !p.isBest && !p.dimmed && (
                  <circle
                    cx={p.cx}
                    cy={p.cy}
                    r={8.5}
                    fill="var(--sage)"
                    fillOpacity="0.16"
                  />
                )}

                {p.isActivePo ? (
                  /* Diamond marker for user's Active PO */
                  <rect
                    x={p.cx - 5.5}
                    y={p.cy - 5.5}
                    width={11}
                    height={11}
                    rx={2}
                    transform={`rotate(45 ${p.cx} ${p.cy})`}
                    fill="var(--ink-1)"
                    stroke="var(--bg-surface)"
                    strokeWidth="1.8"
                  />
                ) : (
                  <circle
                    cx={p.cx}
                    cy={p.cy}
                    r={isHovered ? r + 1.5 : r}
                    fill={fill}
                    fillOpacity={p.dimmed ? 0.14 : p.isBest || p.isSurging ? 0.95 : 0.65}
                    stroke={
                      isHovered || p.isBest
                        ? 'var(--bg-surface)'
                        : 'transparent'
                    }
                    strokeWidth={isHovered || p.isBest ? '1.8' : '0'}
                  />
                )}

                {/* Larger invisible hit target for easy hovering */}
                <circle cx={p.cx} cy={p.cy} r={10} fill="transparent" />
              </g>
            );
          })}

          {/* Axis Titles */}
          <text
            x={PAD_L + PLOT_W / 2}
            y={CHART_H - 6}
            textAnchor="middle"
            fill="var(--ink-2)"
            fontSize="10"
            fontWeight="500"
          >
            Competing Max-Price Pre-Orders (log scale) →
          </text>
          <text
            x={13}
            y={PAD_T + PLOT_H / 2}
            textAnchor="middle"
            fill="var(--ink-2)"
            fontSize="10"
            fontWeight="500"
            transform={`rotate(-90 13 ${PAD_T + PLOT_H / 2})`}
          >
            Sales / Day (log) →
          </text>
        </svg>

        {/* Floating Editorial Tooltip on Hover */}
        {hoveredPoint && (
          <div
            className="pointer-events-none absolute right-3 top-3 z-20 w-60 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-2)',
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  className="truncate font-semibold"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {hoveredPoint.outfit.name}
                </div>
                <div
                  className="mt-0.5 text-[10px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {hoveredPoint.outfit.className} · Sold{' '}
                  {formatRelativeTime(hoveredPoint.outfit.lastSoldTime, nowSec)}
                </div>
              </div>
              {hoveredPoint.outfit.trades24h > 0 && (
                <span
                  className="shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                  }}
                >
                  +{hoveredPoint.outfit.trades24h} live
                </span>
              )}
            </div>

            <div
              className="mt-2 grid grid-cols-3 gap-1.5 border-t pt-2 font-mono text-[11px] tabular-nums"
              style={{ borderColor: 'var(--border-1)' }}
            >
              <div>
                <div className="text-[9px]" style={{ color: 'var(--ink-3)' }}>
                  ETA
                </div>
                <div className="font-bold" style={{ color: 'var(--ink-1)' }}>
                  {formatEta(
                    hoveredPoint.outfit.expectedFillDays,
                    hoveredPoint.outfit.inStock,
                  )}
                </div>
              </div>
              <div>
                <div className="text-[9px]" style={{ color: 'var(--ink-3)' }}>
                  Max POs
                </div>
                <div className="font-bold" style={{ color: 'var(--ink-1)' }}>
                  {hoveredPoint.outfit.maxPriceBuyers}
                </div>
              </div>
              <div>
                <div className="text-[9px]" style={{ color: 'var(--ink-3)' }}>
                  24h Odds
                </div>
                <div className="font-bold" style={{ color: 'var(--sage)' }}>
                  {formatPct(hoveredPoint.outfit.fillProb24h)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact Editorial Legend */}
      <div
        className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[10px]"
        style={{ borderColor: 'var(--border-1)', color: 'var(--ink-3)' }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            #1 Verdict
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--sage)' }}
            />
            Fast / Live Surge
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full opacity-65"
              style={{ backgroundColor: 'var(--slate)' }}
            />
            Other ({enriched.length})
          </span>
          {activePoOutfit && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rotate-45"
                style={{ backgroundColor: 'var(--ink-1)' }}
              />
              My Active PO
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 font-mono">
          <Compass className="h-3 w-3" />
          Iso-ETA contours
        </span>
      </div>
    </div>
  );
}
