import { gross, profit, rate, unpriced, type Loot } from './model';
import { supplyTotals } from './supplies';
import { shortSilver } from './receipt';
import { grindDuration } from './grindDuration';

export function Receipt({ loot, durationMs }: { loot: Loot; durationMs: number }) {
  const supplies = supplyTotals(loot.supplies);
  const earned = gross(loot);
  const net = profit(loot);
  const partial = unpriced(loot);
  const hourly = rate(net, durationMs);
  return <div className="grind-earnings" aria-live="polite" aria-atomic="true">
    <span className="grind-metric-sub">Loot <strong title={earned.toLocaleString()}>{shortSilver(earned)}</strong></span>
    <span className="grind-metric-sub">Supplies <strong title={supplies.total.toLocaleString()}>{supplies.total ? '-' + shortSilver(supplies.total) : supplies.partial ? '?' : '0'}{supplies.partial && !!supplies.total && ' + ?'}</strong></span>
    {!!loot.costs && <span className="grind-metric-sub">Other <strong title={loot.costs.toLocaleString()}>-{shortSilver(loot.costs)}</strong></span>}
    <span className="grind-metric-main">{partial ? 'Partial' : 'Net'} <strong className={net < 0 ? 'negative' : 'positive'} title={net.toLocaleString()}>{shortSilver(net)}</strong></span>
    <span className="grind-metric-main">Silver/h <strong title={hourly?.toLocaleString()}>{shortSilver(hourly)}</strong></span>
  </div>;
}

export function ExactReceipt({ loot, durationMs }: { loot: Loot; durationMs: number }) {
  const net = profit(loot);
  const partial = unpriced(loot);
  return <div className="grind-exact">
    <div><span className="note">{grindDuration(durationMs)} / {partial ? 'Partial net' : 'Net silver'}</span>
      <strong className={net < 0 ? 'negative' : ''}>{net.toLocaleString()}</strong></div>
    <div><span className="note">{partial ? 'Partial silver/h' : 'Silver/h'}</span>
      <strong>{rate(net, durationMs)?.toLocaleString() ?? '-'}</strong></div>
  </div>;
}
