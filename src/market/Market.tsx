import { useEffect, useState } from 'react';
import { Bell, BellOff, Calculator, ChevronLeft, ChevronRight, RefreshCw, Search, Undo2, X } from 'lucide-react';
import {
  MARKET_PAGE_SIZE, WATCH_LIMIT, type Listing, type MarketDetail,
  type MarketQuotes, type MarketResults,
} from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import type { ToolProps } from '../lib/tools';
import { formatRelativeTime, formatSilver } from '../lib/format';
import { ToolArt } from '../components/ToolArt';
import { ItemIcon } from '../components/ItemIcon';
import { useStored } from '../lib/storage';
import { initial } from '../gear/model';
import { validators as gearValidators } from '../gear/validation';
import { armorTier, gearContext, gearQuote } from '../gear/quote';
import { marketOutfitQuote } from './outfit';
import { validMarket } from './validation';
import { atTarget, refreshQuotes, useWatchlist, type Watch } from './watch';
import Tax from './TaxCalculator';
import './market.css';

const silver = (n: number) => n.toLocaleString('en-US');
const time = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
function focusWatchlist(targetId = 'market-watchlist') {
  const heading = document.getElementById(targetId);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'center' });
}
const listingName = (v: Listing) => armorTier(v) ?? (v.minEnhance === v.maxEnhance
  ? (v.sid === 0 ? 'Base' : '+' + v.sid) : `+${v.minEnhance} to +${v.maxEnhance}`);
const itemPath = (id: number, sid = 0) => `#/market?id=${id}&sid=${sid}`;
const searchPath = (q: string, page = 1) => '#/market?q=' + encodeURIComponent(q) + '&page=' + page;
const allItems = (suffix: string) => suffix ? '#/market?' + suffix.slice(1) : '#/market';

function useMarket<T extends MarketDetail | MarketQuotes | MarketResults>(
  region: RegionCode, query: string | null, revision: number,
) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!query);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    setError('');
    setLoading(true);
    async function load() {
      try {
        const response = await fetch(`/api/market?region=${region}&${query}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok || result?.region !== region) {
          throw new Error(result?.error || 'No regional data returned.');
        }
        if (!validMarket(result, region, new URLSearchParams(query!))) {
          throw new Error('Regional response incomplete. Try refreshing.');
        }
        if (!controller.signal.aborted) setData(result);
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
            ? e.message : 'Market unreachable. Check your connection and retry.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [region, query, revision]);
  return { data, error, loading };
}

function Results({ data, page, q, suffix }: { data: MarketResults; page: number; q: string; suffix: string }) {
  const pages = Math.ceil(data.total / MARKET_PAGE_SIZE);
  return <section className="panel stack market-results">
    <div className="between">
      <h2>{q ? `${silver(data.total)} matches` : 'Most traded'}</h2>
      <span className="note">All tiers / base silver</span>
    </div>
    {!data.items.length && <p>No items here. Try a shorter name or an item ID. <a className="text-link" href={allItems(suffix)}>Clear search</a></p>}
    <div>
      {!!data.items.length && <div className="market-labels note" aria-hidden="true">
        <span>Item</span><span>In stock</span><span>Base price</span>
      </div>}
      {data.items.map(item => <a key={item.id} className="market-entry" href={itemPath(item.id) + suffix}>
        <ItemIcon id={item.id} />
        <span className="market-name">{item.name}<small>#{item.id}</small></span>
        <span className="market-stock" data-item-id={'#' + item.id}>{silver(item.currentStock)} <span>in stock</span></span>
        <strong title={silver(item.basePrice)}>{formatSilver(item.basePrice)}</strong><ChevronRight size={16} />
      </a>)}
    </div>
    {pages > 1 && <div className="between">
      {page > 1 && <a className="btn small" href={searchPath(q, page - 1) + suffix}><ChevronLeft size={16} /> Previous</a>}
      <span className="note">Page {page} of {pages}</span>
      {page < pages && <a className="btn small" href={searchPath(q, page + 1) + suffix}>Next <ChevronRight size={16} /></a>}
    </div>}
  </section>;
}

type Watches = ReturnType<typeof useWatchlist>;

function Target({ watch: w, setList }: { watch: Watch; setList: Watches[1] }) {
  const update = (patch: Partial<Watch>) => setList(prev => prev.map(item =>
    item.id === w.id && item.sid === w.sid ? { ...item, ...patch } : item));
  return <div className="market-target">
    <label className="field">Target rule
      <select value={w.direction} onChange={e => update({ direction: e.target.value as Watch['direction'] })}>
        <option value="below">At or below</option><option value="above">At or above</option>
      </select>
    </label>
    <label className="field">Target silver
      <input inputMode="numeric" type="number" min="0" placeholder="Off" value={w.target || ''}
        onChange={e => {
          const n = Number(e.target.value);
          if (Number.isSafeInteger(n) && n >= 0) update({ target: n });
        }} />
    </label>
    <span role="status" className={atTarget(w) ? 'positive' : 'note'}>
      {atTarget(w) ? 'Target met' : w.target ? 'Outside target' : 'Target off'}
    </span>
  </div>;
}

const paths: [number, string, string][] = [
  [721003, 'Caphras Stone', itemPath(721003)],
  [16001, 'Black Stone', itemPath(16001)],
  [719902, 'Blackstar', searchPath('Blackstar')],
  [9609, 'Meals', searchPath('Meal')],
  [672, 'Elixirs', searchPath('Elixir')],
  [4001, 'Ores', searchPath('Ore')],
];

function Browse({ suffix }: { suffix: string }) {
  return <nav className="market-browse" aria-label="Browse market">
    {paths.map(([id, label, href]) => <a key={id} href={href + suffix}><ItemIcon id={id} eager/>{label}</a>)}
  </nav>;
}

function Watchlist({ region, state: [list, setList], revision, suffix }: {
  region: RegionCode; state: Watches; revision: number; suffix: string;
}) {
  const ids = [...new Set(list.map(w => w.id))].join(',');
  const { data, error, loading } = useMarket<MarketQuotes>(region, ids ? 'ids=' + ids : null, revision);
  useEffect(() => {
    if (data && !data.stale) setList(prev => refreshQuotes(prev, data.variants, data.fetchedAt));
  }, [data, setList]);

  return <section className="panel stack">
    <div className="between">
        <h2 id="market-watchlist" tabIndex={-1}><Bell size={18}/>Watchlist</h2>
      <span className="note">{list.length} / {WATCH_LIMIT}</span>
    </div>
    <p className="note">{list.length
      ? 'Thresholds use base prices. Checked when you open or refresh the market.'
      : 'Open an item to watch its base price in this region and set a target.'}</p>
    {list.length > 0 && (error || data?.stale) && <p className="negative" role="status">Refresh unavailable. Showing saved prices.</p>}
    {list.map(w => {
      const match = data?.variants.some(v => v.id === w.id && v.sid === w.sid);
      return <div key={w.id + ':' + w.sid} className="market-watch">
        <div className="between">
          <a className="market-watch-link" href={itemPath(w.id, w.sid) + suffix}><ItemIcon id={w.id}/>{w.name}</a>
          <button type="button" className="btn small ghost" aria-label={'Remove ' + w.name}
            onClick={() => setList(prev => prev.filter(item => item.id !== w.id || item.sid !== w.sid))}><X size={15} /></button>
        </div>
        <div className="between">
          <strong>{silver(w.price)}</strong>

        </div>
        <p className="note">{!loading && !match ? 'Saved' : 'Checked'} {time(w.checkedAt)}</p>
        <Target watch={w} setList={setList}/>
      </div>;
    })}
    <a className="btn" href="#/tax"><Calculator size={16}/>Calculate market tax</a>
  </section>;
}

function PriceChart({ history: all }: Pick<MarketDetail, 'history'>) {
  const [range, setRange] = useState(30);
  const [selected, setSelected] = useState<number>();
  const end = all?.at(-1)?.timestamp;
  const history = all?.filter(p => !end || p.timestamp > end - range * 86400000);
  if (!history?.length) return <p className="note">{history ? 'No history recorded.' : 'Price history unavailable.'}</p>;
  const high = Math.max(...history.map(p => p.price));
  const low = Math.min(...history.map(p => p.price));
  const first = history[0].timestamp;
  const last = history.at(-1)!.timestamp;
  const index = Math.min(history.length - 1, selected ?? history.length - 1);
  const point = history[index];
  const points = history.map(p => {
    const x = 500 * (p.timestamp - first) / (last - first || 1);
    const y = high === low ? 60 : 115 - 110 * (p.price - low) / (high - low);
    return { x, y };
  });
  return <>
    <div className="between">
      <h2>Price history</h2>
      <div className="switcher" role="group" aria-label="Price history range">
        {[7, 30, 90].map(days => <button key={days} aria-pressed={days === range}
          onClick={() => { setRange(days); setSelected(undefined); }}>{days}d</button>)}
      </div>
    </div>
    <div className="between note"><span>Low {silver(low)}</span><span>High {silver(high)}</span></div>
    {history.length > 1 && <svg viewBox="0 0 500 120" className="market-chart" role="img"
      aria-label={`Daily prices from ${day(first)} to ${day(last)}, ranging from ${low} to ${high} silver`}>
      {[5,60,115].map(y => <line key={y} x1={0} x2={500} y1={y} y2={y} stroke="var(--border-1)"/>)}
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={points.map(p => p.x + ',' + p.y).join(' ')} />
      <line x1={points[index].x} x2={points[index].x} y1={0} y2={120} stroke="var(--ink-3)" strokeDasharray="4"/>
      <circle cx={points[index].x} cy={points[index].y} r={5} fill="var(--accent-ink)" />
    </svg>}
    <div className="between"><span>{day(point.timestamp)} UTC</span><strong className="gold">{silver(point.price)}</strong></div>
    {history.length > 1 && <>
      <input className="market-scrub" type="range" min={0} max={history.length-1} aria-label="Inspect daily price"
        aria-valuetext={day(point.timestamp) + ' / ' + silver(point.price)} value={index} onChange={e => setSelected(Number(e.target.value))}/>
      <div className="between note"><span>{day(first)}</span><span>{day(last)}</span></div>
    </>}
    <details><summary>All daily prices ({all?.length})</summary>
      <div className="scroll market-prices"><table className="data-table">
        <thead><tr><th>Date (UTC)</th><th>Silver</th></tr></thead>
        <tbody>{[...all!].reverse().map(p => <tr key={p.timestamp}>
          <td>{day(p.timestamp)}</td><td>{silver(p.price)}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </>;
}

function Detail({ data, sid, gear, gearLink, state: [list, setList] }: {
  data: MarketDetail; sid: number; gear: ReturnType<typeof gearContext>; gearLink: string | null; state: Watches;
}) {
  const item = data.variants.find(v => v.sid === sid);
  const sample = item ?? data.variants[0];
  const depth = Math.max(1, ...(data.orders ?? []).map(order => Math.max(order.buyers, order.sellers)));
  const key = [data.region, sample.id, sid].join('/');
  const [quantity, setQuantity] = useState<string>(() => {
    const last = window.history.state?.sell;
    return last?.key === key && typeof last.quantity === 'string' ? last.quantity : '1';
  });
  function changeQuantity(quantity: string) {
    setQuantity(quantity);
    // Keep unsold amounts on this entry when the player goes back from Tax.
    try {
      window.history.replaceState({ ...window.history.state, sell: { key, quantity } }, '');
    } catch { /* Restricted history access still permits editing the sale. */ }
  }
  const watched = list.find(w => w.id === sample.id && w.sid === sid);
  const name = sample.name + (data.variants.length > 1 && item ? ' (' + listingName(item) + ')' : '');
  const quote = (price: number) => new URLSearchParams({
    id: String(sample.id), sid: String(sid), price: String(price), name, region: data.region,
  }).toString();
  const proceeds = (price: number) => '#/tax?' + quote(price) + '&quantity=' + encodeURIComponent(quantity);
  const outfit = item && marketOutfitQuote(item, data);
  const offer = data.orders?.filter(o => o.sellers).sort((a,b) => a.price - b.price)[0];
  const bid = data.orders?.find(o => o.buyers);
  const quoteLabel = outfit?.stock === undefined ? 'Estimate' : outfit.stock ? 'Ask' : 'Est. bid';
  return <div className="stack">
    <section className="panel stack market-detail">
      <div className="between">
        <div className="tax-item"><ItemIcon id={sample.id} size={44} eager/><h2>{sample.name}</h2></div>
        {(data.variants.length > 1 || !item) && <select aria-label="Enhancement listing" value={item ? sid : ''}
          onChange={e => { location.hash = itemPath(sample.id, Number(e.target.value)) + (gear?.suffix ?? ''); }}>
          {!item && <option value="" disabled>Choose an available listing</option>}
          {data.variants.map(v => <option key={v.sid} value={v.sid}>{listingName(v)} / {silver(v.basePrice)}</option>)}
        </select>}
      </div>
      {!item ? <p>Listing unavailable for this enhancement.</p> : <>
        <div className="between">
          <div><p className="note">{gearLink ? 'Gear base price' : 'Base price'}</p><strong className="value gold">{silver(item.basePrice)}</strong></div>
          <div className="text-right">
            <strong className={item.currentStock ? 'positive' : ''}>{item.currentStock ? silver(item.currentStock) + ' in stock' : 'Out of stock'}</strong>
            <p className="note">{offer ? 'Ask from ' + silver(offer.price) : bid ? 'Top bid ' + silver(bid.price)
              : data.orders ? 'No active bids' : 'Order book unavailable'}</p>
          </div>
        </div>
        <div className="between note">
          <span>Last sale {item.lastSoldTime ? silver(item.lastSoldPrice) + ' / ' + formatRelativeTime(item.lastSoldTime) : 'unknown'}</span>
          <span>{silver(item.totalTrades)} trades</span>
        </div>
        <div className="row market-actions">
          {gear && gearLink && <a className="btn primary market-gear-action" href={gearLink}>
            <ToolArt id="gear" className="tool-art"/>{gear.manual ? 'Review manual price' : 'Price for ' + gear.label}
          </a>}
          {outfit && <a className="btn active market-outfit-action" href={outfit.href}>
            <ToolArt id="crons" className="tool-art"/>
            <span>{outfit.stones ? 'Cron cost · ' + outfit.stones + ' Crons' : 'Check yield'}
              <small>{quoteLabel} {silver(outfit.price)}</small></span><ChevronRight size={16}/>
          </a>}
          <button className={gearLink || outfit ? 'btn' : 'btn primary'} disabled={!watched && list.length >= WATCH_LIMIT}
            onClick={() => setList(prev => watched ? prev.filter(w => w.id !== item.id || w.sid !== sid)
              : [{ id: item.id, sid, name, checkedAt: data.fetchedAt, price: item.basePrice, target: 0, direction: 'below' }, ...prev])}>
            {watched ? <><BellOff size={16}/>Unwatch</> : <><Bell size={16}/>Watch price</>}
          </button>
          {item.id === 721003 && <a className="btn" href={'#/caphras?' + quote(item.basePrice)}>Caphras cost</a>}
          {!outfit && <a className="btn" href={'#/grind?drop=1&' + quote(item.basePrice) + '&quantity=' +
            encodeURIComponent(quantity)}>Add to grind loot</a>}
        </div>
        {!watched && list.length >= WATCH_LIMIT && <p className="note">Remove a watch to add another.</p>}
        {watched && <Target watch={watched} setList={setList}/>}
        <div className="market-sale">
          <label>Sell quantity<input inputMode="numeric" type="number" min={1} value={quantity}
            onFocus={e => e.currentTarget.select()} onChange={e => changeQuantity(e.target.value)}/></label>
          <a className="btn" href={proceeds(item.basePrice)}><Calculator size={16}/>Sale proceeds</a>
        </div>
        {outfit && <p className="note">The tax calculator excludes Pearl Shop exemptions.</p>}
      </>}
    </section>
    {item && <div className="market-analytics">
      <section className="panel stack">
        <PriceChart history={data.history} />
      </section>
      <section className="panel stack">
        <div className="between"><h2>Order book</h2><span className="note">{silver(item.priceMin)} - {silver(item.priceMax)}</span></div>
        <p className="note">Select a price to check proceeds for {quantity || '?'}.</p>
        {!data.orders?.length
          ? <p className="note">{data.orders ? 'No active orders.' : 'Order book unavailable.'}</p>
          : <div className="scroll"><table className="data-table market-depth">
            <thead><tr><th>Buyers</th><th>Price</th><th>Sellers</th></tr></thead>
            <tbody>{data.orders.map(order => <tr key={order.price}>
              <td className="positive"><i style={{width: order.buyers / depth * 100 + '%'}}/>{order.buyers ? silver(order.buyers) : '-'}</td>
              <td><a className="text-link" title="Calculate proceeds at this price"
                href={proceeds(order.price)}>{silver(order.price)}</a></td>
              <td className="gold"><i style={{width: order.sellers / depth * 100 + '%'}}/>{order.sellers ? silver(order.sellers) : '-'}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </div>}
  </div>;
}

function MarketPage({ region, params }: ToolProps) {
  const key = 'gear.' + region;
  const [{ draft }] = useStored(key, initial, gearValidators[key]);
  const gear = gearContext(params, region, draft);
  const suffix = gear?.suffix ?? '';
  const q = params.get('q')?.trim() ?? '';
  const page = Number(params.get('page') ?? '1');
  const id = params.get('id');
  const sid = Number(params.get('sid') ?? '0');
  const [revision, setRevision] = useState(0);
  const watches = useWatchlist(region);
  const query: Record<string, string> = id === null ? { q, page: String(page) } : { id, sid: String(sid) };
  const { data, loading, error } = useMarket<MarketResults | MarketDetail>(region,
    new URLSearchParams(query).toString(), revision);
  const item = data && 'variants' in data && data.variants.find(v => v.sid === sid);
  const gearLink = gear && item && data.region === region ? gearQuote(params, region, draft, item) : null;
  const returnToListing = gear?.requested && !gearLink && gear.requested !== '#/market?' + params
    ? gear.requested : null;

  return <div className="stack market">
    <form className="market-search" onSubmit={e => {
      e.preventDefault();
      const term = String(new FormData(e.currentTarget).get('query')).trim();
      const path = (/^[1-9]\d{0,8}$/.test(term) ? itemPath(Number(term)) : searchPath(term)) + suffix;
      if (location.hash === path) setRevision(v => v + 1);
      else location.hash = path;
    }}>
      <input type="search" name="query" defaultValue={q} maxLength={128}
        onFocus={e => e.currentTarget.select()}
        aria-label="Item name or ID" placeholder="Name or item ID" />
      <button className="btn primary" type="submit"><Search size={16} /> Search</button>
      <button className="btn" type="button" aria-label="Refresh market and watchlist" title="Refresh market and watchlist"
        disabled={loading} onClick={() => setRevision(v => v + 1)}><RefreshCw size={16} /></button>
    </form>
    {gear ? <div className="market-draft note">
      {returnToListing ? <a className="btn small active" href={returnToListing}><Undo2 size={15}/>Back to {gear.name}</a>
        : <span>{gear.manual ? 'Manual match' : gear.requested ? 'Pricing' : 'Check tier in Gear'} · <strong>{gear.name}</strong></span>}
      <a className="text-link" href={'#/gear?slot=' + gear.slot}>Return to draft</a>
    </div> : (params.has('piece') || params.has('slot')) && <p className="note" role="status">
      {params.get('region') !== region ? 'Different gear region.' : 'Gear request expired or changed.'}
      {' '}<a className="text-link" href="#/gear">Reopen Gear</a>
    </p>}
    {!q && !id && <Browse suffix={suffix}/>}
    {(q || id || watches[0].length > 0) && <div className="between market-shortcuts">
      {(q || id) && <a className="text-link" href={allItems(suffix)}>All items</a>}
      {watches[0].length > 0 && <button type="button" className="btn small" onClick={() => focusWatchlist()}>
        <Bell size={14} /> Watchlist ({watches[0].length})
      </button>}
    </div>}
    {loading && <p role="status">Checking regional prices...</p>}
    {error && <p role="alert" className="negative">{error} {data && 'Showing prior results.'}</p>}
    {gear?.requested && !returnToListing && !loading && (data?.stale || error || !gearLink) &&
      <p className="note">No verified gear price. Refresh this listing or enter a cost in Gear.</p>}
    {data && <p className={data.stale ? 'negative' : 'note'} role="status">
      {data.stale ? 'Cached fallback' : 'Checked'} {time(data.fetchedAt)} / Arsha prices can lag by 30 minutes.
    </p>}
    <div className={id || !watches[0].length ? 'stack' : 'market-columns'}>
      <div className="stack">
        {data && ('variants' in data ? <Detail data={error ? { ...data, stale: true } : data}
          sid={sid} state={watches} gear={gear} gearLink={data.stale || error || loading ? null : gearLink}/> :
          <Results data={data} q={q} page={page} suffix={suffix}/>)}
      </div>
      {!!watches[0].length && <Watchlist state={watches} region={region} revision={revision} suffix={suffix}/>}
    </div>
  </div>;
}

export default function Market(props: ToolProps) {
  if (props.tool === 'tax' && props.params.has('region') && props.params.get('region') !== props.region) {
    return <p className="panel">This price belongs to another region. <a className="text-link" href="#/market">Find a regional price</a> or <a className="text-link" href="#/tax">enter a price</a>.</p>;
  }
  return props.tool === 'tax' ? <Tax params={props.params} /> : <MarketPage {...props} />;
}
