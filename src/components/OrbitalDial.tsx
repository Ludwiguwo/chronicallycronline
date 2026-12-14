import { formatEta, formatPct } from '../lib/format';

interface OrbitalDialProps {
  expectedFillDays: number | null;
  fillProb3d: number | null;
  inStock: boolean;
  maxPriceBuyers: number | null;
  oddsPerSale: number | null;
}

/**
 * Bespoke architectural 3-day fill-probability dial.
 * Minimal Swiss/Anthropic line geometry: concentric hairlines, dial ticks,
 * and a single terracotta arc sweeping your 3-day fill odds for set-and-forget POs.
 */
export function OrbitalDial({
  expectedFillDays,
  fillProb3d,
  inStock,
  maxPriceBuyers,
  oddsPerSale,
}: OrbitalDialProps) {
  const SIZE = 236;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R_OUTER = 104;
  const R_ARC = 90;
  const R_INNER = 72;

  const prob = inStock ? 1 : Math.min(1, Math.max(0.02, fillProb3d ?? 0));
  const circumference = 2 * Math.PI * R_ARC;
  const dashLength = circumference * prob;

  // Endpoint dot coordinates (starts at 12 o'clock = -90 deg)
  const endAngle = -Math.PI / 2 + prob * 2 * Math.PI;
  const dotX = CX + R_ARC * Math.cos(endAngle);
  const dotY = CY + R_ARC * Math.sin(endAngle);

  // 24 subtle hour ticks around outer ring
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 24) * 2 * Math.PI;
    const isCardinal = i % 6 === 0;
    const r1 = R_OUTER - (isCardinal ? 7 : 3.5);
    const r2 = R_OUTER;
    return {
      i,
      isCardinal,
      x1: CX + r1 * Math.cos(angle),
      y1: CY + r1 * Math.sin(angle),
      x2: CX + r2 * Math.cos(angle),
      y2: CY + r2 * Math.sin(angle),
    };
  });

  const strokeColor = inStock ? 'var(--sage)' : 'var(--accent)';

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="overflow-visible select-none"
          role="img"
          aria-label={`Estimated wait ${formatEta(expectedFillDays, inStock)}, ${formatPct(fillProb3d)} chance within 3 days`}
        >
          {/* Outer hairline ring */}
          <circle
            cx={CX}
            cy={CY}
            r={R_OUTER}
            fill="none"
            stroke="var(--border-1)"
            strokeWidth="1"
          />

          {/* 24 subtle dial ticks */}
          {ticks.map((t) => (
            <line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.isCardinal ? 'var(--border-2)' : 'var(--border-1)'}
              strokeWidth={t.isCardinal ? '1.3' : '0.9'}
            />
          ))}

          {/* Base arc track */}
          <circle
            cx={CX}
            cy={CY}
            r={R_ARC}
            fill="none"
            stroke="var(--border-1)"
            strokeWidth="3.5"
          />

          {/* Inner architectural hairline */}
          <circle
            cx={CX}
            cy={CY}
            r={R_INNER}
            fill="none"
            stroke="var(--border-1)"
            strokeWidth="0.9"
            strokeDasharray="2 4"
          />

          {/* Active 24h fill probability arc */}
          <circle
            cx={CX}
            cy={CY}
            r={R_ARC}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={`${dashLength} ${circumference}`}
            transform={`rotate(-90 ${CX} ${CY})`}
            style={{ transition: 'stroke-dasharray 550ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Endpoint bead */}
          <circle
            cx={dotX}
            cy={dotY}
            r="4.5"
            fill={strokeColor}
            stroke="var(--bg-canvas)"
            strokeWidth="2"
          />
        </svg>

        {/* Sculptural Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em]"
            style={{ color: 'var(--ink-3)' }}
          >
            {inStock ? 'Available' : 'Est. Wait'}
          </span>
          <span
            className="font-serif-display mt-0.5 text-[42px] font-normal leading-none tabular-nums"
            style={{ color: inStock ? 'var(--sage)' : 'var(--ink-1)' }}
          >
            {formatEta(expectedFillDays, inStock)}
          </span>
          <span
            className="mt-2 font-mono text-[11px] font-medium tabular-nums"
            style={{ color: strokeColor }}
          >
            {inStock ? 'Instant buy' : `${formatPct(fillProb3d)} in 3 days`}
          </span>
        </div>
      </div>

      {/* Whisper caption underneath dial */}
      <div
        className="mt-2 font-mono text-[11px] tabular-nums"
        style={{ color: 'var(--ink-3)' }}
      >
        {inStock
          ? 'Skip queue · buy directly'
          : maxPriceBuyers === 0
            ? '0 competing max-price POs · 100% next sale'
            : `${maxPriceBuyers ?? '—'} max-price POs · ${formatPct(oddsPerSale)} per listing`}
      </div>
    </div>
  );
}
