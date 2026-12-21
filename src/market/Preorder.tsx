import { useState } from 'react';
import type { Listing, MarketDetail } from '../../shared/market';
import { formatEta } from '../lib/format';
import type { estimateOrder } from './preorderModel';

const units = (n: number) => n.toLocaleString('en-US');

export function Preorder({ item, data, order, quantity, bid, request }: {
  item: Listing;
  data: MarketDetail;
  order: ReturnType<typeof estimateOrder>;
  quantity: string;
  bid: (price: number) => void;
  request: (quantity: string) => void;
}) {
  const [manual, setManual] = useState('');
  const { bookReady, immediate, immediateCost, remaining, price, above, same, random,
    belowAsk, belowLast, topBid, ask, rate, days, reason, sparse,
    nextPrice, nextImmediate, nextCost, fullPrice, fullCost } = order;
  const prices = [...new Set([item.basePrice, ...(data.orders ?? []).map(o => o.price)])].sort((a,b) => b-a);
  const entered = Number(manual);
  const region = data.region.startsWith('console_') ? 'Console ' + data.region.slice(8).toUpperCase() : 'PC ' + data.region.toUpperCase();
  const obstacle = random ? 'Matching can be random at the cap' : above ? 'Outbid' :
    belowAsk ? 'Below the lowest ask' : belowLast ? 'Below the recent sale price' : '';
  return <section className="market-preorder" aria-label="Preorder wait">
    <div className="order-result" role="status" aria-atomic="true">
      <div className="between">
        <strong>{bookReady && !remaining ? 'Available now' : obstacle ? 'Demand turnover' : 'Estimated preorder wait'}</strong>
        <strong className={bookReady && !remaining ? 'positive' : undefined}>
          {bookReady && !remaining ? units(immediate) + ' of ' + units(order.quantity) :
            days == null ? 'Unknown' : formatEta(days)}
        </strong>
      </div>
      {bookReady && <>
        {!!remaining && <p>{units(immediate)} available now / {units(remaining)} to preorder</p>}
        {immediateCost !== undefined && <p>Cost for {units(immediate)} now / <strong>{units(immediateCost)}</strong> silver</p>}
        {!!remaining && <p>{units(above)} units bid higher / {units(same)} at your price</p>}
        {!!remaining && obstacle && <p className="negative">{obstacle}. Your wait is unknown.</p>}
      </>}
      {reason && <p className="note">{reason}</p>}
      {rate !== undefined && !reason && <p className="note">{region} / {order.sample} / {units(Number(rate.toPrecision(3)))}/day
        {sparse && ' / Thin sample'}</p>}
    </div>
    <div className="market-bid">
      <label className="field">Bid limit per item
        <select value={price} onChange={e => bid(Number(e.target.value))}>
          {!prices.includes(price) && <option disabled value={price}>{units(price)} / Previous</option>}
          {prices.map(p => <option value={p} key={p}>{units(p)}
            {p === item.basePrice ? ' / Base' : p === ask?.price ? ' / Ask' : p === topBid?.price ? ' / Bid' : ''}</option>)}
        </select>
      </label>
      <label className="field">Buy quantity
        <input type="text" inputMode="numeric" value={quantity} onFocus={e => e.currentTarget.select()}
          onChange={e => { if (/^\d*$/.test(e.target.value)) request(e.target.value); }}/>
      </label>
    </div>
    {above > 0 && topBid && <div className="row">
      <button className="btn small" onClick={() => bid(topBid.price)}>Match top bid / {units(topBid.price)}</button>
    </div>}
    {nextPrice && nextImmediate && <div className="market-fill">
      <button className="btn small" onClick={() => bid(nextPrice)}>
        {belowAsk ? 'Match lowest ask' : 'Raise limit'} / {units(nextPrice)}
      </button>
      <span>{units(nextImmediate)} of {units(order.quantity)}{nextCost !== undefined && ' for ' + units(nextCost) + ' silver'}</span>
    </div>}
    {remaining > 0 && fullPrice && fullPrice !== nextPrice && <div className="market-fill">
      <button className="btn small" onClick={() => bid(fullPrice)}>Fill all / {units(fullPrice)}</button>
      <span>All {units(order.quantity)}{fullCost !== undefined && ' for ' + units(fullCost) + ' silver'}</span>
    </div>}
    {bookReady && (!!remaining || !!order.sample) && <details>
      <summary>Supply and assumptions</summary>
      {!!data.volume && <p className="note">{data.volume.count} readings since {new Date(data.volume.first).toLocaleString()}
        {data.volume.outfits && ' including outfit observations'}.</p>}
      {!!remaining ? <>
        <p className="note">Higher and equal bids plus your remaining units, divided by this tier's daily sales across all prices.
          New bids and bulk listings can change the result. No guaranteed fill or queue position.</p>
        <label className="field">Try your own daily volume
          <input type="number" inputMode="decimal" min="0" step="any" value={manual} placeholder="Units per day"
            onChange={e => setManual(e.target.value)}/>
        </label>
        {entered > 0 && Number.isFinite(entered) && <p className="positive">
          Your demand scenario / {formatEta((above + same + remaining) / entered)}
        </p>}
      </> : <p className="note">The estimate uses the cheapest offers first. Listed quantities can change.</p>}
    </details>}
  </section>;
}
