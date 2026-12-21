import type { OutfitMetrics } from '../../shared/types';
import { extractionFor } from '../../shared/extraction';
import { outfitQuoteMeta } from '../../shared/outfits';
import { formatEta, formatSilver, formatPct } from '../lib/format';
import { FillChance } from './OrbitalDial';

export type BuyStrategy = 'long' | 'short';

export function Forecast({ outfit: o }: { outfit: OutfitMetrics }) {
  const stones = extractionFor(o.name, o.id)?.stones;
  const saved = stones === o.cronStones ? o.silverSavedVsNpc : null;
  return <div className="outfit-forecast stack">
    <div className="outfit-forecast-head between">
      <strong>{outfitQuoteMeta(o).priceLabel} {o.effectiveBidPrice.toLocaleString()}</strong>
      <span className="outfit-forecast-crons">{stones ? stones + ' Crons at ' + formatSilver(Math.round(o.effectiveBidPrice / stones)) + ' each'
        : 'Confirm the pieces in Crons to compare costs.'}</span>
      {saved !== null && <span className={saved < 0 ? 'negative' : 'positive'}>
        {formatSilver(Math.abs(saved))} {saved < 0 ? 'over' : 'below'} vendor
      </span>}
    </div>
    {!o.inStock && <>
      <div className="outfit-forecast-grid">
        <div className="outfit-forecast-row">
          <strong>Steady (3d)</strong>
          <span>{o.estimatedSalesPerDay.toFixed(1)}/day</span>
          <span>{formatEta(o.expectedFillDays)}</span>
          <FillChance probability={o.fillProb3d} horizon="3d"/>
        </div>
        <div className="outfit-forecast-row">
          <strong>Quick (24h)</strong>
          <span>{o.shortTermSalesPerDay.toFixed(1)}/day</span>
          <span>{formatEta(o.shortTermFillDays)}</span>
          <FillChance probability={o.shortTermFillProb24h} horizon="24h"/>
        </div>
      </div>
      <p className="note">{o.oddsPerSale === null ? 'No confirmed preorder count.' : formatPct(o.oddsPerSale) + ' per listing at maximum bid.'}
        {' '}Steady ranking adjusts for queue size and trade history. Waits use estimated sales pace.</p>
    </>}
  </div>;
}
