import { useState } from 'react';
import type { Listing, MarketDetail } from '../../shared/market';
import { computePriorSalesPerDay } from '../../shared/marketSupply';
import { formatEta, formatObservedDuration } from '../lib/format';

const silver = (n: number) => n.toLocaleString('en-US');

// A one-unit scenario at the best active price. Order depth counts units,
// not unique bidders. Supply includes every trade in the enhancement bucket.
export function estimateOrder(item: Listing, data: MarketDetail) {
  const { orders, volume, stale, fetchedAt } = data;
  if (stale) return { reason: 'Refresh for current orders.' };
  if (!orders) return { reason: 'Order book unavailable.' };
  const ask = orders.filter(o => o.sellers).sort((a,b) => a.price - b.price)[0];
  const bid = orders.filter(o => o.buyers).sort((a,b) => b.price - a.price)[0];
  const listed = orders.reduce((sum, order) => sum + order.sellers, 0);
  if (listed !== item.currentStock) {
    return { reason: 'Snapshots disagree. Listing shows ' + silver(item.currentStock) +
      ' in stock, order book shows ' + silver(listed) + '. They can update at different times. Refresh to check.' };
  }
  if (ask && bid && ask.price <= bid.price) {
    return { reason: 'Buy and sell prices overlap. Refresh to check.' };
  }
  if (ask) return { ask };
  const price = bid?.price || item.basePrice;
  const buyers = bid?.buyers ?? 0;
  const hours = volume ? (fetchedAt - volume.first) / 3600000 : 0;
  if (!volume || hours < 6 || volume.count < 2) {
    const ageHours = (fetchedAt - 1000 * item.lastSoldTime) / 3600000;
    if (volume && item.totalTrades >= 100 && item.lastSoldPrice > 0 && ageHours >= 0 && ageHours <= 168) {
      const rate = computePriorSalesPerDay(item.totalTrades, ageHours);
      const rough = (buyers + 1) / rate;
      return { price, buyers, rough, rate };
    }
    if (!volume) return { price, buyers, reason: 'Trade counts unavailable.' };
    return { price, buyers, reason: 'Collecting trades. Check again after ' + new Date(volume.first + 21600000).toLocaleString(undefined,
      { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }) + '.' };
  }
  const sample = (volume.outfits ? 'Outfit tracker / ' : '') + silver(volume.trades) + ' traded in ' + formatObservedDuration(hours);
  if (!volume.trades) return { price, buyers, reason: sample + '. No recent supply.' };
  return { price, buyers, sample, days: (buyers + 1) * hours / (24 * volume.trades),
    sparse: volume.trades < 10 || hours < 24 || volume.count < 3 };
}

// Half to twice the assumed daily pace. Round the endpoints outwards
// so ordinary bulk orders can show minutes without false precision.
export function scenarioRange(days: number) {
  if (days > 180) return '>90d';
  const low = days / 2;
  const high = days * 2;
  const endpoint = (n: number, round: (n: number) => number) => n >= 2 ? round(n) + 'd' :
    n >= 1 / 24 ? round(n * 24) + 'h' : round(n * 1440) + 'm';
  if (low * 1440 < 1) return '<' + endpoint(high, Math.ceil);
  return endpoint(low, Math.floor) + '-' + endpoint(high, Math.ceil);
}

export function Preorder({ item, data }: { item: Listing; data: MarketDetail }) {
  const { ask, price, buyers, reason, sample, days, sparse, rough, rate } = estimateOrder(item, data);
  const [manual, setManual] = useState('');
  const entered = Number(manual);
  const scenario = price && entered > 0 && Number.isFinite(entered) ? ((buyers ?? 0) + 1) / entered : undefined;
  const range = rough && scenarioRange(rough);
  return <div className="market-preorder">
    <div className="between">
      <strong>{rate ? 'Preorder scenario' : 'Preorder wait'}</strong>
      <strong className={ask ? 'positive' : 'gold'}>{ask ? 'Available now' : reason ? 'Unknown' : range || formatEta(days)}</strong>
    </div>
    {ask ? <p className="note">{silver(ask.sellers)} listed at {silver(ask.price)} each</p> : <>
      {price && <p>{buyers ? silver(buyers) + ' bid units at ' : 'No bids. Base '}<b>{silver(price)}</b></p>}
      {rate ? <p className="note">Low confidence / lifetime trades and last sale</p> :
        <p className="note">{reason ?? sample}{days && (sparse ? ' / Thin sample' : ' / Estimated')}</p>}
      {price && <details>
        <summary>One unit / random matching at cap</summary>
        {rate && <p className="note">About {silver(Number(rate.toPrecision(2)))} units per day.
          We divide lifetime trades by 4,500 and reduce the rate for older sales.
          This scenario tests half to twice that pace until we have six hours of readings.</p>}
        <label className="field">Your estimate of trades per day
          <input type="number" inputMode="decimal" min="0" step="any" value={manual} placeholder="Optional"
            onChange={e => setManual(e.target.value)}/>
        </label>
        {scenario !== undefined && <p className="gold">Your scenario at {silver(price)} / {formatEta(scenario)}</p>}
        <p className="note">Top bid units plus one, divided by this tier's daily sales across all prices.
          Higher bids can take priority. Orders at the cap can match randomly.
          Bulk trades can fill many units at once. No guaranteed position or fill.</p>
        {data.volume && <p className="note">{data.volume.count} observations since {new Date(data.volume.first).toLocaleString()}.
          Up to 14 days of listing visits{data.volume.outfits && ' and outfit tracker readings'}.</p>}
      </details>}
    </>}
  </div>;
}
