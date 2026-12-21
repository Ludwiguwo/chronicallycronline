import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { OutfitDetailResponse, OutfitMetrics, OutfitsResponse, RegionCode } from '../../shared/types';
import { fetchOutfitDetail } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { Forecast } from './HeroOutfit';
import { outfitQuote } from '../market/outfit';

function validBox(o: OutfitMetrics, region: RegionCode) {
  return o?.region === region && Number.isSafeInteger(o.id) && typeof o.name === 'string' &&
    typeof o.className === 'string' && Array.isArray(o.orders) &&
    o.orders.every(t => t && [t.price, t.buyers, t.sellers].every(Number.isSafeInteger)) &&
    [o.shortTermFillProb24h, o.fillProb3d, o.oddsPerSale].every(p => p === null || (Number.isFinite(p) && p >= 0 && p <= 1)) &&
    [o.totalTrades, o.estimatedSalesPerDay, o.shortTermSalesPerDay, o.effectiveBidPrice, o.observedHours].every(Number.isFinite);
}

export function validOutfitData(result: OutfitsResponse, region: RegionCode) {
  return result?.region === region && result.status?.region === region &&
    Array.isArray(result.outfits) && result.outfits.every(o => validBox(o, region)) && Array.isArray(result.recentSales) &&
    result.recentSales.every(s => s?.region === region && typeof s.itemName === 'string' &&
      [s.itemId, s.detectedAt, s.deltaTrades].every(Number.isSafeInteger));
}

export function OutfitDetail({ outfit, update, nowSec, stale }: {
  outfit: OutfitMetrics; update: (o: OutfitMetrics) => void; nowSec: number; stale: boolean;
}) {
  const [detail, setDetail] = useState<OutfitDetailResponse>();
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const { region, id } = outfit;
  const { stones, href } = outfitQuote(outfit, stale || !!error);

  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      setLoading(true);
      try {
        const response = await fetchOutfitDetail(region, id, true, controller.signal);
        if (controller.signal.aborted) return;
        if (response.outfit.id !== id || !validBox(response.outfit, region) ||
            !Array.isArray(response.snapshots) || !response.snapshots.every(r => Number.isSafeInteger(r?.recordedAt)) ||
            !Array.isArray(response.priceHistory) || !response.priceHistory.every(r => Number.isSafeInteger(r?.timestamp) &&
              r.timestamp > 0 && r.timestamp < 8.64e12 && Number.isSafeInteger(r.price))) throw Error();
        setDetail(response);
        setError('');
        update(response.outfit);
      } catch {
        if (!controller.signal.aborted) setError('Refresh failed. Showing saved observations.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void check();
    return () => controller.abort();
  }, [id, region, update, revision]);

  const history = detail?.priceHistory ?? [];
  const records = detail?.snapshots ?? [];
  const orders = [...outfit.orders].sort((a, b) => b.price - a.price);
  return <div className="stack outfit-detail">
    <div className="between">
      <div>
        <strong>{outfit.name}</strong>
        <p className="note">{outfit.ordersSyncedAt ? 'Book checked ' + formatRelativeTime(outfit.ordersSyncedAt, nowSec).toLowerCase() : 'Book not checked'} · {outfit.totalTrades.toLocaleString()} lifetime trades / Last sold {formatRelativeTime(outfit.lastSoldTime, nowSec)}</p>
      </div>
      <button className="btn small" disabled={loading} onClick={() => setRevision(n => n + 1)}>
        <RefreshCw size={14}/>{loading ? 'Checking orders...' : 'Refresh live book'}
      </button>
    </div>
    {error && <p className="negative" role="alert">{error}</p>}
    <Forecast outfit={outfit}/>
    <div className="split">
      <div>
        <h3>Order book</h3>
        {!orders.length ? <p className="note">{outfit.ordersSyncedAt === null ? 'Book unavailable' : 'No orders'}</p> :
          <table className="data-table outfit-book-table">
            <thead><tr><th>Price</th><th>Buyers</th><th>Sellers</th></tr></thead>
            <tbody>{orders.map(o => <tr key={o.price}><td>{o.price.toLocaleString()}</td><td>{o.buyers}</td><td>{o.sellers}</td></tr>)}</tbody>
          </table>}
      </div>
      <div className="stack">
        <div>
          <h3>Market activity</h3>
          <p>+{outfit.trades24h} in 24h · +{outfit.trades7d} in 7d</p>
          <p>{outfit.estimatedSalesPerDay.toFixed(1)} per day ({outfit.velocitySource})</p>
        </div>
        <div className="row">
          <a className="btn small" href={href}>{stones ? 'Compare Cron cost' : 'Check Cron yield'}</a>
          <a className="text-link" href={'#/market?id=' + id}>View on market</a>
        </div>
        {!!records.length && <details>
          <summary>Snapshots ({records.length})</summary>
          <div className="overflow-auto max-h-52">
            {records.map(r => <p key={r.recordedAt} className="note">{new Date(r.recordedAt * 1000).toLocaleString()} · {r.maxPriceBuyers ?? '?'} POs · {r.currentStock} in stock</p>)}
          </div>
        </details>}
        {history.length ? <details>
          <summary>Price history ({history.length} days)</summary>
          <div className="overflow-auto max-h-52">
            {[...history].reverse().map(p => <p key={p.timestamp} className="between note">
              {new Date(p.timestamp * 1000).toISOString().slice(0, 10)}<span>{p.price.toLocaleString()}</span>
            </p>)}
          </div>
        </details> : !loading && <span className="note">No price history available.</span>}
      </div>
    </div>
  </div>;
}
