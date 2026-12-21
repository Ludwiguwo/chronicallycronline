import { useEffect, useLayoutEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Bell, BellOff, Calculator, ChevronLeft, ChevronRight, RefreshCw, Search, Undo2, X } from 'lucide-react';
import {
  MARKET_PAGE_SIZE, WATCH_LIMIT, type MarketDetail,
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
import { listingName } from './listingName';
import { gearContext, gearQuote } from '../gear/quote';
import { marketOutfitQuote } from './outfit';
import { useGrade } from './useGrade';
import { useMarket } from './useMarket';
import { Categories, Filters, categoryPath, filtersOf, marketSort } from './Categories';
import { Preorder } from './Preorder';
import { estimateOrder, weeklyMove } from './preorderModel';
import { atTarget, refreshQuotes, useWatchlist, type Watch } from './watch';
import Tax from './TaxCalculator';
import './market.css';

const silver = (n: number) => n.toLocaleString('en-US');
const time = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const itemPath = (id: number, sid = 0) => `#/market?id=${id}&sid=${sid}`;
const searchPath = (q: string, page = 1) => '#/market?q=' + encodeURIComponent(q) + '&page=' + page;
const allItems = (suffix: string) => suffix ? '#/market?' + suffix.slice(1) : '#/market';

function Results({ data, page, suffix, filters, back, href }: {
  data: MarketResults; page: number; suffix: string; filters: URLSearchParams; back: string;
  href: (changes: Record<string, string>) => string;
}) {
  const grade = useGrade(data.items.some(row => row.mainCategory <= 20));
  const pages = Math.ceil(data.total / MARKET_PAGE_SIZE);
  // A hash change resets the shell scroll. Return to the exact link if
  // it is still in the result page after refreshing the regional catalog.
  useLayoutEffect(() => {
    const saved = history.state?.marketRow;
    if (saved?.region !== data.region) return;
    const link = document.getElementById('market-row-' + saved.id);
    link?.focus({ preventScroll:true });
    link?.scrollIntoView({ block:'center' });
  }, [data.region]);
  const remember = (id: number) => {
    try { history.replaceState({ ...history.state, marketRow: { id, region: data.region } }, ''); }
    catch { /* The URL still restores filters and page. */ }
  };
  const pagination = (n: number) => searchPath(filters.get('q') || '', n) +
    (filtersOf(filters).size ? '&' + filtersOf(filters) : '') + suffix;
  const { sort, dir } = marketSort(filters);
  const column = (key: string, label: string) => {
    const active = sort === key;
    const next = active ? (dir === 'asc' ? 'desc' : 'asc') : key === 'name' ? 'asc' : 'desc';
    const Arrow = active ? (dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
    return <th scope="col" aria-sort={active ? dir === 'asc' ? 'ascending' : 'descending' : undefined}>
      <a href={href({ sort:key, dir:next })} title={'Sort ' + label.toLowerCase() + (next === 'desc' ? ' descending' : ' ascending')}>
        {label}<Arrow size={15} aria-hidden/>
      </a>
    </th>;
  };
  return <section className="panel stack market-results">
    <div className="between">
      <h2>{filters.has('main') ? categoryPath(Number(filters.get('main')), Number(filters.get('sub')), data.wraithGroup) : 'All categories'}</h2>
      <span className="note">{silver(data.total)} items / Stock and lifetime trades across all tiers</span>
    </div>
    {!data.items.length && <p>No items here. Try a shorter name or an item ID. <a className="text-link" href={allItems(suffix)}>Clear search</a></p>}
    {!!data.items.length && <table className="market-list" aria-label="Market listings">
      <thead><tr>{column('name','Item name')}{column('stock','In stock')}
        {column('trades','Trades')}{column('price','Base price')}</tr></thead>
      <tbody>{data.items.map(item => <tr key={item.id}>
        <td><a className="market-entry" id={'market-row-' + item.id}
          href={itemPath(item.id) + back + suffix} onClick={() => remember(item.id)}>
          <ItemIcon id={item.id} />
          <span className="market-name" data-grade={grade(item)}>{item.name}<small>#{item.id}{!filters.has('sub') && ' / ' + categoryPath(item.mainCategory, item.subCategory, data.wraithGroup)}</small></span>
        </a></td>
        <td>{silver(item.currentStock)}<span> in stock</span></td>
        <td>{silver(item.totalTrades)}<span> trades</span></td>
        <td><strong title={silver(item.basePrice)}>
          <span className="market-short-price">{formatSilver(item.basePrice)}</span>
          <span className="market-full-price">{silver(item.basePrice)}</span>
        </strong></td>
      </tr>)}</tbody>
    </table>}
    {pages > 1 && <div className="between">
      {page > 1 && <a className="btn small" href={pagination(page - 1)}><ChevronLeft size={16} /> Previous</a>}
      <span className="note">Page {page} of {pages}</span>
      {page < pages && <a className="btn small" href={pagination(page + 1)}>Next <ChevronRight size={16} /></a>}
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

function Watchlist({ region, state: [list, setList], revision, suffix }: {
  region: RegionCode; state: Watches; revision: number; suffix: string;
}) {
  const ids = [...new Set(list.map(w => w.id))].join(',');
  const { data, error, loading } = useMarket<MarketQuotes>(region, ids ? 'ids=' + ids : null, revision);
  useEffect(() => {
    if (data && !data.stale) setList(prev => refreshQuotes(prev, data.variants, data.fetchedAt));
  }, [data, setList]);

  return <section className="panel stack market-watchlist">
    <div className="between">
      <h2 id="market-watchlist" tabIndex={-1}><Bell size={18}/>Favorites / Watchlist</h2>
      <span className="note">{list.length} / {WATCH_LIMIT}</span>
    </div>
    <p className="note">{list.length
      ? 'Thresholds use base prices. Checked when you open or refresh the market.'
      : 'Use Watch price on a listing to save it here and set a target in this region.'}</p>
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

function PriceChart({ data }: { data: MarketDetail }) {
  const { history: all } = data;
  const week = weeklyMove(data);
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
    {week && <div className="between market-week">
      <strong className={week.change > 0 ? 'positive' : week.change < 0 ? 'negative' : ''}>
        7d {week.change > 0 && '+'}{week.percent.toLocaleString('en-US', { maximumFractionDigits:2 })}%
      </strong>
      <span>{silver(week.startPrice)} to {silver(week.endPrice)}</span>
      <span className="note">{day(week.from)} to {day(week.to)} UTC</span>
    </div>}
    <div className="between note"><span>Low {silver(low)}</span><span>High {silver(high)}</span></div>
    {history.length > 1 && <svg viewBox="0 0 500 120" className="market-chart" role="img"
      aria-label={`Daily prices from ${day(first)} to ${day(last)}, ranging from ${low} to ${high} silver`}>
      {[5,60,115].map(y => <line key={y} x1={0} x2={500} y1={y} y2={y} stroke="var(--border-1)"/>)}
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={points.map(p => p.x + ',' + p.y).join(' ')} />
      <line x1={points[index].x} x2={points[index].x} y1={0} y2={120} stroke="var(--ink-3)" strokeDasharray="4"/>
      <circle cx={points[index].x} cy={points[index].y} r={5} fill="var(--accent-ink)" />
    </svg>}
    <div className="between"><span>{day(point.timestamp)} UTC</span><strong>{silver(point.price)}</strong></div>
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

function Detail({ data, sid, gear, gearLink, back, state: [list, setList] }: {
  data: MarketDetail; sid: number; gear: ReturnType<typeof gearContext>; gearLink: string | null; back: string; state: Watches;
}) {
  const item = data.variants.find(v => v.sid === sid);
  const sample = item ?? data.variants[0];
  const catalog = useMarket<MarketResults>(data.region, 'q=' + sample.id, 0);
  const category = catalog.data?.items.find(i => i.id === sample.id)?.mainCategory;
  const grade = useGrade(!!category && category <= 20)(sample);
  const depth = Math.max(1, ...(data.orders ?? []).map(order => Math.max(order.buyers, order.sellers)));
  const key = [data.region, sample.id, sid].join('/');
  const [buy, setBuy] = useState<{ price?: number; quantity: string }>(() => {
    const last = window.history.state?.buy;
    return last?.key === key && typeof last.quantity === 'string' ? last : { quantity: '1' };
  });
  function changeOrder(patch: Partial<typeof buy>) {
    const next = { ...buy, ...patch };
    setBuy(next);
    try { window.history.replaceState({ ...window.history.state, buy: { ...next, key } }, ''); }
    catch { /* The estimate remains editable without history storage. */ }
  }
  const order = estimateOrder(sample, data, buy.price, Number(buy.quantity));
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
  const name = sample.name + (data.variants.length > 1 && item ? ' (' + listingName(item, category) + ')' : '');
  const quote = (price: number) => new URLSearchParams({
    id: String(sample.id), sid: String(sid), price: String(price), name, region: data.region,
  }).toString();
  const proceeds = (price: number) => '#/tax?' + quote(price) + '&at=' + data.fetchedAt +
    (data.stale ? '&stale=1' : '') + ((outfit || category === 55) ? '&pearl=1' : '') + '&quantity=' + encodeURIComponent(quantity);
  const outfit = item && marketOutfitQuote(item, data);
  const offer = data.orders?.filter(o => o.sellers).sort((a,b) => a.price - b.price)[0];
  const bid = data.orders?.find(o => o.buyers);
  const quoteLabel = outfit?.stock === undefined ? 'Estimate' : outfit.stock ? 'Ask' : 'Est. bid';
  return <div className="market-detail">
    <div className="market-detail-head">
      <div className="market-identity">
        <div className="tax-item">
          <ItemIcon id={sample.id} size={44} eager/>
          <div>
            <h2 data-grade={grade}>{sample.name}{grade && <small className="note">{grade} grade</small>}</h2>
            {item && <p className="note">
              Last sale {item.lastSoldTime ? silver(item.lastSoldPrice) + ' / ' + formatRelativeTime(item.lastSoldTime) : 'unknown'} · {silver(item.totalTrades)} lifetime trades
            </p>}
          </div>
        </div>
        {(data.variants.length > 1 || !item) && <select aria-label="Enhancement listing" value={item ? sid : ''}
          onChange={e => { location.hash = itemPath(sample.id, Number(e.target.value)) + back + (gear?.suffix ?? ''); }}>
          {!item && <option value="" disabled>Choose an available listing</option>}
          {data.variants.map(v => <option key={v.sid} value={v.sid}>{listingName(v, category)} / {silver(v.basePrice)}</option>)}
        </select>}
      </div>
      {item && <div className="market-quote">
        <div>
          <p className="note">{gearLink ? 'Gear base price' : 'Base price'}</p>
          <strong className="value">{silver(item.basePrice)}</strong>
        </div>
        <div className="market-quote-stock">
          <strong className={item.currentStock ? 'positive' : 'muted'}>{item.currentStock ? silver(item.currentStock) + ' in stock' : 'Out of stock'}</strong>
          <p className="note">{offer ? 'Ask from ' + silver(offer.price) : bid ? 'Top bid ' + silver(bid.price)
            : data.orders ? 'No active bids' : 'Order book unavailable'}</p>
        </div>
      </div>}
    </div>
    {!item ? <p>Listing unavailable for this enhancement.</p> : <>
      <Preorder item={item} data={data} order={order} quantity={buy.quantity}
        bid={price => changeOrder({price})} request={quantity => changeOrder({quantity})}/>
      <div className="market-sell stack">
        <div className="row market-actions">
          {gear && gearLink && <a className="btn primary market-gear-action" href={gearLink}>
            <ToolArt id="gear" className="tool-art"/>{gear.manual ? 'Review manual price' : 'Price for ' + gear.label}
          </a>}
          {outfit && <a className="btn market-outfit-action" href={outfit.href}>
            <ToolArt id="crons" className="tool-art"/>
            <span>{outfit.stones ? 'Cron cost · ' + outfit.stones + ' Crons' : 'Check yield'}
              <small>{quoteLabel} {silver(outfit.price)}</small></span><ChevronRight size={16}/>
          </a>}
          <button className={gearLink ? 'btn' : 'btn primary'} disabled={!watched && list.length >= WATCH_LIMIT}
            onClick={() => setList(prev => watched ? prev.filter(w => w.id !== item.id || w.sid !== sid)
              : [{ id: item.id, sid, name, checkedAt: data.fetchedAt, price: item.basePrice, target: 0, direction: 'below' }, ...prev])}>
            {watched ? <><BellOff size={16}/>Unwatch</> : <><Bell size={16}/>Watch price</>}
          </button>
          {item.id === 721003 && <a className="btn" href={'#/caphras?' + quote(item.basePrice)}>Caphras cost</a>}
          {!outfit && category !== 55 && <a className="btn" href={'#/grind?drop=1&' + quote(item.basePrice) + '&quantity=' +
            encodeURIComponent(quantity)}>Add to grind loot</a>}
        </div>
        {!watched && list.length >= WATCH_LIMIT && <p className="note">Remove a watch to add another.</p>}
        {watched && <Target watch={watched} setList={setList}/>}
        <div className="market-sale">
          <label>Sell quantity<input inputMode="numeric" type="number" min={1} value={quantity}
            onFocus={e => e.currentTarget.select()} onChange={e => changeQuantity(e.target.value)}/></label>
          <a className="btn" href={proceeds(item.basePrice)}><Calculator size={16}/>Sale proceeds</a>
        </div>
      </div>
      <section className="stack market-analytics market-book">
        <div className="between"><h2>Order book</h2><span className="note">{silver(item.priceMin)} - {silver(item.priceMax)}</span></div>
        <p className="note">Pick a price to change your bid. Tax shows proceeds for {quantity || '?'}.</p>
        {!data.orders?.length
          ? <p className="note">{data.orders ? 'No active orders.' : 'Order book unavailable.'}</p>
          : <div className="scroll"><table className="data-table market-depth">
            <thead><tr><th>Sellers</th><th>Bid price</th><th>Buyers</th><th>Tax</th></tr></thead>
            <tbody>{data.orders.map(row => <tr key={row.price}>
              <td className="positive"><i style={{width: row.sellers / depth * 100 + '%'}}/>{row.sellers ? silver(row.sellers) : '-'}</td>
              <td><button className="btn small" aria-pressed={row.price === order.price}
                onClick={() => changeOrder({price:row.price})}>{silver(row.price)}</button></td>
              <td className="gold"><i style={{width: row.buyers / depth * 100 + '%'}}/>{row.buyers ? silver(row.buyers) : '-'}</td>
              <td><a className="icon-btn" title="Calculate proceeds at this price"
                aria-label={'Calculate proceeds at ' + silver(row.price)} href={proceeds(row.price)}><Calculator size={16}/></a></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
      <section className="stack market-analytics market-history">
        <PriceChart data={data} />
      </section>
    </>}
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
  const filters = filtersOf(params);
  const browse = new URLSearchParams({ q, page: String(page), ...Object.fromEntries(filters) });
  const favorites = params.get('favorites') === '1' && !gear;
  const back = gear || !(favorites || q || filters.size || page > 1) ? '' :
    '&' + browse + (favorites ? '&favorites=1' : '');
  const href = (changes: Record<string, string>) => {
    const next = new URLSearchParams(browse);
    next.set('page', '1');
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    return '#/market?' + next + suffix;
  };
  const query = new URLSearchParams(id === null ? browse : { id, sid: String(sid) });
  if (id === null && marketSort(browse).sort === 'best') query.set('match', 'exactFirst');
  const { data, loading, error } = useMarket<MarketResults | MarketDetail>(region,
    favorites && !id ? null : query.toString(), revision);
  const item = data && 'variants' in data && data.variants.find(v => v.sid === sid);
  const gearLink = gear && item && data.region === region ? gearQuote(params, region, draft, item) : null;
  const returnToListing = gear?.requested && !gearLink && gear.requested !== '#/market?' + params
    ? gear.requested : null;

  return <div className="stack market">
    <form className="market-search" onSubmit={e => {
      e.preventDefault();
      const term = String(new FormData(e.currentTarget).get('query')).trim();
      const path = /^[1-9]\d{0,8}$/.test(term) ? itemPath(Number(term)) + back + suffix : href({ q: term });
      if (location.hash === path) setRevision(v => v + 1);
      else location.hash = path;
    }}>
      <input type="search" name="query" defaultValue={q} maxLength={128}
        onFocus={e => e.currentTarget.select()}
        aria-label="Item name or ID" placeholder="Name or item ID" />
      <button className={id ? 'btn' : 'btn primary'} type="submit"><Search size={16} /> Search</button>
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
    <div className="between market-shortcuts">
      {id || favorites ? <a className="text-link" href={back ? '#/market?' + browse + (favorites && id ? '&favorites=1' : '') + suffix : allItems(suffix)}>
        <ChevronLeft size={15}/> {favorites && id ? 'Favorites' : back ? 'Results' : 'All items'}</a> :
        <Filters filters={browse} href={href}/>}
      {!id && !favorites && (q || filters.size > 0) && <a className="text-link" href={allItems(suffix)}>Reset</a>}
      {!gear && !favorites && <a className="btn small" href={'#/market?' + browse + '&favorites=1'}>
        <Bell size={14} /> Favorites ({watches[0].length})
      </a>}
    </div>
    <div className={id || favorites ? 'stack' : 'market-columns'}>
      {!id && !favorites && <Categories wraithGroup={data && 'items' in data ? data.wraithGroup : undefined} filters={filters} href={href} categories={data && 'items' in data ? data.categories : undefined}/>}
      <div className="stack market-center">
        {loading && <p role="status">Checking regional prices...</p>}
        {error && <p role="alert" className="negative">{error} {data && 'Showing prior results.'}</p>}
        {gear?.requested && !returnToListing && !loading && (data?.stale || error || !gearLink) &&
          <p className="note">No verified gear price. Refresh this listing or enter a cost in Gear.</p>}
        {data && <p className={data.stale ? 'negative' : 'note'} role="status">
          {data.stale ? 'Cached fallback' : 'Checked'} {time(data.fetchedAt)} / Arsha prices can lag by 30 minutes.
        </p>}
        {data && ('variants' in data ? <Detail data={error ? { ...data, stale: true } : data}
          sid={sid} back={back} state={watches} gear={gear} gearLink={data.stale || error || loading ? null : gearLink}/> :
          <Results data={data} filters={browse} back={back} page={page} suffix={suffix} href={href}/>)}
        <Watchlist state={watches} region={region} revision={revision} suffix={back + suffix}/>
      </div>
    </div>
  </div>;
}

export default function Market(props: ToolProps) {
  if (props.tool === 'tax' && props.params.has('region') && props.params.get('region') !== props.region) {
    return <p className="panel">This price belongs to another region. <a className="text-link" href="#/market">Find a regional price</a> or <a className="text-link" href="#/tax">enter a price</a>.</p>;
  }
  return props.tool === 'tax' ? <Tax region={props.region} params={props.params} /> : <MarketPage {...props} />;
}
