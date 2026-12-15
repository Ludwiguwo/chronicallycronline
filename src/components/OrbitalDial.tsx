import { formatEta, formatPct } from '../lib/format';

interface OrbitalDialProps {
  waitDays: number | null;
  fillProb: number | null;
  horizonLabel: string;
  inStock: boolean;
  maxPriceBuyers: number | null;
  oddsPerSale: number | null;
  mode: 'long' | 'short';
}

/**
 * Bespoke BDO architectural fill-probability dial.
 * Minimal concentric brass hairlines + Cron Stone jade / Burnished Gold arc.
 */
export function OrbitalDial({
  waitDays,
  fillProb,
  horizonLabel,
  inStock,
  maxPriceBuyers,
  oddsPerSale,
  mode,
}: OrbitalDialProps) {
  const SIZE = 236;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R_OUTER = 104;
  const R_ARC = 90;
  const R_INNER = 72;

  const prob = inStock ? 1 : Math.min(1, Math.max(0.02, fillProb ?? 0));
  const circumference = 2 * Math.PI * R_ARC;
  const dashLength = circumference * prob;

  const endAngle = -Math.PI / 2 + prob * 2 * Math.PI;
  const dotX = CX + R_ARC * Math.cos(endAngle);
  const dotY = CY + R_ARC * Math.sin(endAngle);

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

  // Burnished BDO Gold for Long-Term steady picks, Cron Stone Jade for Short-Term / In Stock
  const strokeColor =
    inStock || mode === 'short' ? 'var(--cron)' : 'var(--accent)';

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="overflow-visible select-none"
          role="img"
          aria-label={`Estimated wait ${formatEta(waitDays, inStock)}, ${formatPct(fillProb)} chance ${horizonLabel}`}
        >
          {/* Outer antique brass hairline ring */}
          <circle
            cx={CX}
            cy={CY}
            r={R_OUTER}
            fill="none"
            stroke="var(--border-1)"
            strokeWidth="1"
          />

          {/* 24 subtle compass ticks */}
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

          {/* Inner dashed hairline */}
          <circle
            cx={CX}
            cy={CY}
            r={R_INNER}
            fill="none"
            stroke="var(--border-1)"
            strokeWidth="0.9"
            strokeDasharray="2 4"
          />

          {/* Active fill probability arc */}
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
            style={{
              transition: 'stroke-dasharray 550ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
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
            style={{ color: inStock ? 'var(--cron)' : 'var(--ink-1)' }}
          >
            {formatEta(waitDays, inStock)}
          </span>
          <span
            className="mt-2 font-mono text-[11px] font-medium tabular-nums"
            style={{ color: strokeColor }}
          >
            {inStock ? 'Instant buy' : `${formatPct(fillProb)} ${horizonLabel}`}
          </span>
        </div>
      </div>

      {/* Whisper caption */}
      <div
        className="mt-2 font-mono text-[11px] tabular-nums"
        style={{ color: 'var(--ink-3)' }}
      >
        {inStock
          ? 'Skip queue · buy directly'
          : maxPriceBuyers === 0
            ? '0 max-price POs · 100% next listing'
            : `${maxPriceBuyers ?? '—'} max-price POs · ${formatPct(oddsPerSale)} per listing`}
      </div>
    </div>
  );
}
