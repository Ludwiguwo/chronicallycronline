/**
 * Minimal editorial guide explaining Long-Term vs Short-Term Buy and every metric on the page.
 * Styled as a clean BDO broadsheet colophon with hairline rules and zero card clutter.
 */
export function MethodGuide() {
  return (
    <section
      id="guide"
      className="border-t py-14"
      style={{ borderColor: 'var(--border-2)' }}
    >
      <div className="mb-8">
        <div
          className="font-mono text-[10px] font-medium uppercase tracking-[0.16em]"
          style={{ color: 'var(--accent-ink)' }}
        >
          How ChronicallyCronline Works
        </div>
        <h2
          className="font-serif-display mt-1.5 text-2xl font-normal sm:text-3xl"
          style={{ color: 'var(--ink-1)' }}
        >
          Choosing between{' '}
          <span className="italic" style={{ color: 'var(--accent)' }}>
            Long-Term
          </span>{' '}
          and{' '}
          <span className="italic" style={{ color: 'var(--cron)' }}>
            Short-Term Buy
          </span>
        </h2>
      </div>

      {/* Side-by-Side Strategy Definitions */}
      <div
        className="grid grid-cols-1 gap-8 border-b pb-10 md:grid-cols-2 md:divide-x"
        style={{ borderColor: 'var(--border-1)' }}
      >
        <div className="md:pr-8">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <h3
              className="font-serif-display text-xl font-medium"
              style={{ color: 'var(--ink-1)' }}
            >
              Long-Term — Set &amp; Forget
            </h3>
          </div>
          <p
            className="mt-3 text-sm leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            Built for checking the site{' '}
            <strong style={{ color: 'var(--ink-1)' }}>every few days</strong>.
            Long-Term uses a middle-way formula that avoids both traps: rare{' '}
            <span className="font-mono text-xs">0 PO</span> outfits that might
            not sell all week, and popular outfits trapped behind{' '}
            <span className="font-mono text-xs">300+</span> competing buyers.
          </p>
          <p
            className="mt-2.5 text-xs leading-relaxed"
            style={{ color: 'var(--ink-3)' }}
          >
            Ranks outfits by adding a{' '}
            <span className="font-mono">+12 PO</span> drift cushion (in case
            other players join your queue over the next few days) and weighting
            by long-term sales volume + rolling 7-day trades. The dial shows
            your chance of filling within <strong style={{ color: 'var(--ink-2)' }}>3 days</strong>.
          </p>
        </div>

        <div className="md:pl-8" style={{ borderColor: 'var(--border-1)' }}>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--cron)' }}
            />
            <h3
              className="font-serif-display text-xl font-medium"
              style={{ color: 'var(--ink-1)' }}
            >
              Short-Term Buy — Quick Snipe
            </h3>
          </div>
          <p
            className="mt-3 text-sm leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            Built for snagging a box{' '}
            <strong style={{ color: 'var(--ink-1)' }}>today</strong>. Short-Term
            Buy looks strictly at what is actively selling in the last 24 hours
            with tiny current pre-order queues (typically{' '}
            <span className="font-mono text-xs">0–10 POs</span>), or boxes
            listed directly in stock.
          </p>
          <p
            className="mt-2.5 text-xs leading-relaxed"
            style={{ color: 'var(--ink-3)' }}
          >
            Great for catching Pearl Shop weekly sales or sudden whale dumps
            before queues crowd up. Trade-off: short-term picks change faster
            and can dry up if the sale ends, so check again the next day. The
            dial shows your chance within <strong style={{ color: 'var(--ink-2)' }}>24 hours</strong>.
          </p>
        </div>
      </div>

      {/* 4-Column Compact Glossary of Every Metric */}
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent-ink)' }}
          >
            Max-Price POs &amp; Lottery
          </div>
          <p
            className="mt-2 text-xs leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            In BDO, Pearl pre-orders at max price do not fill first-come,
            first-served — every max-price buyer has equal{' '}
            <span className="font-mono">1/(N+1)</span> odds on each sale.
            Lowball bids below max price are ignored because a max bid jumps
            ahead of them.
          </p>
        </div>

        <div>
          <div
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent-ink)' }}
          >
            Est. Wait &amp; Orbital Dial
          </div>
          <p
            className="mt-2 text-xs leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            Estimated average wait is{' '}
            <span className="font-mono">(POs + 1) ÷ daily pace</span>. Because
            fills are random, the glowing arc shows your probability of getting
            filled within 3 days (Long-Term) or 24 hours (Short-Term).
          </p>
        </div>

        <div>
          <div
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent-ink)' }}
          >
            Pace &amp; Live Data
          </div>
          <p
            className="mt-2 text-xs leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            100% real Central Market data pulled from{' '}
            <span className="font-mono">api.arsha.io</span> every 5 minutes into
            Cloudflare D1. Long-Term blends rolling 24h/7d observed trades with
            lifetime liquidity so upstream cache flushes never break rankings.
          </p>
        </div>

        <div>
          <div
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent-ink)' }}
          >
            Cron Stones &amp; Savings
          </div>
          <p
            className="mt-2 text-xs leading-relaxed"
            style={{ color: 'var(--ink-2)' }}
          >
            Melting a <strong style={{ color: 'var(--ink-1)' }}>Premium</strong>{' '}
            box at a Blacksmith yields{' '}
            <span className="font-mono">993</span> Crons (Classic:{' '}
            <span className="font-mono">801</span>, Standard:{' '}
            <span className="font-mono">543</span>). Savings compare your max
            market bid against buying Crons at 3M silver each from an NPC.
          </p>
        </div>
      </div>
    </section>
  );
}
