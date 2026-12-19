import { useEffect, useState } from 'react';
import { Pencil, RefreshCw } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { shortSilver } from './receipt';
import { defaults, validBonus } from '../market/validation';
import { amount } from './Amount';
import { LootIcon } from './LootIcon';
import { MAX_LINES, MAX_SILVER, type Drop, type Loot } from './model';
import { bonusPercent, readQuotes, requestLootQuotes, unitProceeds } from './quotes';

import { matchesDrop, type Drop as Item } from './rates';
import { byContribution, capturedDate, estimate, personalRates, snapshot, type Source } from './forecast';
import { useGrind } from './summary';
import { SPOTS } from './spots';
import { usePool } from './useForecast';
import { dropDefaults, tentLevel } from './dropBuffs';

type Props = {
  region: RegionCode;
  zone: string;
  loot: Loot;
  items: Item[];
  selected: Drop[];
  set: (drops: Drop[]) => void;
};

export function useLootQuotes(region: RegionCode, ids: string) {
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const [quotes, setQuotes] = useState<ReturnType<typeof readQuotes>>();
  const [revision, retry] = useState(0);
  useEffect(() => requestLootQuotes(region, ids, setQuotes), [ids, region, revision]);
  const stale = quotes && (quotes.stale || Date.now() - quotes.fetchedAt >= 30 * 60_000);
  const status = ids && <span className="note" role="status">{region.toUpperCase()} / {quotes === undefined ? 'Checking market...' : !quotes
    ? 'No market prices. Retry or set a price.' :
    <>{stale ? 'Stale market' : 'Market'} {new Date(quotes.fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} / {Number((65 * (1 + bonusPercent(bonus) / 100)).toFixed(2))}% retained</>}
  </span>;
  return { quotes, retry, stale, status, bonus };
}

export function Suggestions({ region, zone, loot, items, selected, set }: Props) {
  const ids = [...new Set(items.filter(d => d.market).map(d => d.id))].join(',');
  const { quotes, retry, stale, status, bonus } = useLootQuotes(region, ids);
  const [editing, edit] = useState<string>();
  const [search, find] = useState('');
  function existing({ id, sid, name }: Item) {
    return selected.find(d => d.id === id && d.item === name && (d.sid ?? 0) === sid);
  }
  const [profile, save] = useGrind(region);
  const source = profile.forecast ?? 'Reference';
  const { pool, retry: refreshPool } = usePool(region, source);
  const spot = SPOTS.find(s => s.id === zone)!;
  const sample = source === 'My runs' ? personalRates(spot, profile.history)
    : pool?.spots.find(s => s.spot === zone);
  const prices = quotes ? { region, prices: quotes.prices } : snapshot(region);
  const effects = { ...(loot.buffs ?? dropDefaults), camp: tentLevel(loot.supplies) };
  const prediction = estimate(spot, effects, bonus, source, prices, sample);
  const [locked, hold] = useState<string[]>();
  const rowKey = (d: Item) => d.id + '/' + d.sid;
  // Personal overrides affect planning, but a counted quantity never
  // changes an expected hourly yield. Keep the table still while typing.
  const ranked = items.map(d => {
    const current = existing(d);
    const reference = prediction.rows.find(r => rowKey(r) === rowKey(d))!;
    const net = current?.kept ? 0 : current?.unitNet || reference.net;
    return { ...d, silver: reference.count === null || net === null ? null : reference.count * net };
  }).sort(byContribution);
  if (locked) ranked.sort((a, b) => locked.indexOf(rowKey(a)) - locked.indexOf(rowKey(b)));
  const visible = search.trim() ? ranked.filter(d => matchesDrop(d, search)) : ranked;
  // Capture the displayed price on the first edit. Late replies only
  // supply defaults and never change what was counted or saved.
  return <section className="grind-prices"
    onFocusCapture={event => {
      if (event.target instanceof HTMLInputElement && event.target.type === 'number') hold(ranked.map(rowKey));
    }}
    onBlurCapture={event => {
      // Buttons in the same list (notably a late "Use" offer) receive
      // focus before click. Moving the row here would swallow that click.
      if (!(event.relatedTarget instanceof Element && event.relatedTarget.closest('.grind-price-row'))) hold(undefined);
    }}>
    <div className="drop-find">
      <input type="search" aria-label="Find zone drops" placeholder={'Find among ' + items.length + ' drops'}
        value={search} onChange={e => find(e.target.value)}/>
      {search && <button className="btn small" onClick={() => find('')}>Clear</button>}
      <select aria-label="Drop estimate source" value={source}
        onChange={e => save(p => ({ ...p, forecast: e.target.value as Source }))}>
        <option>Reference</option><option>My runs</option><option>Community</option>
      </select>
    </div>
    <div className="drop-order note">
      <span>By est. silver/h / {source !== 'Reference' && region.toUpperCase() + ' / '}
        {source === 'Community' && pool === null ? <button className="text-link" onClick={() => refreshPool(n => n + 1)}>Retry pool</button>
          : prediction.hours ? (source === 'Reference' ? 'Garmoth / ' : prediction.samples + ' runs / ') +
          Number(prediction.hours.toFixed(2)).toLocaleString() + 'h'
          : source === 'Community' && pool === undefined ? 'Checking...' : 'No sample'}</span>
      {!quotes && prices.prices.size > 0 && <span>Order only / {region.toUpperCase()} prices from {capturedDate}</span>}
    </div>
    {!!ids && <div className="between">
      {status}
      <button className="icon-btn" disabled={quotes === undefined} onClick={() => retry(n => n + 1)}
        aria-label="Refresh drop prices" title="Refresh drop prices"><RefreshCw size={16}/></button>
    </div>}
    {!visible.length && <p className="note" role="status">No match. Use Add drop for a custom item.</p>}
    <div className="grind-drop-list">
      <div className="grind-price-row note"><span>Drop / est. silver per hour</span><span>Qty</span><span>Net each</span><span>Net total</span></div>
      {visible.map(item => {
        const { id, sid, name, market, vendor } = item;
        const key = id + '/' + sid;
        const current = existing(item);
        const price = market ? quotes?.tiers.get(key) : undefined;
        const quote = market ? unitProceeds(price, bonus) : vendor ?? undefined;
        const net = current?.unitNet ?? quote;
        const qty = current?.quantity ?? 0;
        const full = !current && selected.length >= MAX_LINES;
        const maxQty = Math.min(1_000_000, Math.floor(MAX_SILVER / (net || 1)));
        const maxNet = Math.floor(MAX_SILVER / (qty || 1));
        const total = net !== undefined && qty ? qty * net : undefined;
        function change(quantity: number, unitNet: number, kept = !!current?.kept && !unitNet, counted = current?.counted) {
          const updated = { ...current, id, sid, item: name, quantity, unitNet, kept, counted };
          if (current) set(selected.map(d => d === current ? updated : d));
          else if (!full) set([...selected, updated]);
        }
        const displayPrice = current?.kept ? 'Kept' : net ? shortSilver(net) : market && quotes === undefined && !current ? '...' : 'Set price';
        const changing = editing === key;
        const useQuote = current && quote != null && net !== quote && quote <= maxNet;
        const label = <><LootIcon id={id}/><span>{name}
          <small>{current ? (!qty ? (current.counted ? '0 counted' : 'Set count') : current.kept ? 'No sale' : net ? 'Saved net' : 'Unpriced')
            : vendor ? 'Vendor' : !market ? 'No market' : price === 0 ? 'Zero quote'
            : quote != null ? (stale ? 'Stale quote' : 'Market net') : quotes === undefined ? 'Checking...' : 'No price'}
            {item.silver !== null && <span className="drop-impact" title={item.silver.toLocaleString()}>
              {' / ~'}{shortSilver(Math.round(item.silver))}/h</span>}
          </small>
        </span></>;
        return <div key={key} className="grind-price-row">
          {market ? <a href={'#/market?id=' + id + '&sid=' + sid} title={'Check ' + name + ' on the market'}>{label}</a>
            : <span className="drop-no-market">{label}</span>}
          <input aria-label={name + ' quantity'} inputMode="numeric" type="number" min={0} max={maxQty}
            value={qty || (current?.counted ? '0' : '')} placeholder="0" disabled={full}
            onFocus={e => e.currentTarget.select()}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              const row = event.currentTarget.parentElement;
              const next = event.shiftKey ? row?.previousElementSibling : row?.nextElementSibling;
              next?.querySelector<HTMLInputElement>(':scope > input')?.focus();
            }}
            onChange={e => change(amount(e.target.value, maxQty), net ?? 0, current?.kept, e.target.value !== '')}/>
          <div className="grind-net">
            <button type="button" className="grind-net-value" disabled={full}
              aria-label={'Edit ' + name + ' net price, ' + displayPrice} aria-expanded={changing}
              onClick={() => edit(changing ? undefined : key)}>
              {displayPrice} <Pencil size={12}/>
            </button>
            {!!qty && !net && !current?.kept && <button className="text-link" onClick={() => change(qty, 0, true)}>Keep</button>}
            {!!total && <span className="grind-row-total">{shortSilver(total)} total</span>}
            {!!useQuote && !changing && <button className="text-link" onClick={() => { change(qty, quote); hold(undefined); }}>Use {shortSilver(quote)}</button>}
            {current && !qty && <button className="text-link" onClick={() => set(selected.filter(d => d !== current))}>Reset</button>}
          </div>
          <strong title={total?.toLocaleString()}>{shortSilver(total)}</strong>
          {changing && <div className="grind-correction">
            {!!quote && <p className="note">
              {market ? price?.toLocaleString() + ' market / ' + quote.toLocaleString() + ' after tax' : quote.toLocaleString() + ' vendor / no tax'}
            </p>}
            <div className="row">
              <label className="field">Net silver each
                <input aria-label={name + ' net silver each'} inputMode="numeric" type="number" min={0} max={maxNet}
                  value={net || ''} placeholder="Price" disabled={full}
                  onChange={e => change(qty, amount(e.target.value, maxNet))}/>
              </label>
              {!!useQuote && <button className="btn small" onClick={() => { change(qty, quote); hold(undefined); }}>Use {shortSilver(quote)}</button>}
              {current && <button className="btn small" onClick={() => change(qty, 0, !current.kept)}>
                {current.kept ? 'Mark unpriced' : 'Keep without selling'}</button>}
              <button type="button" className="btn small" onClick={() => { edit(undefined); hold(undefined); }}>Done</button>
            </div>
            {!!total && <p>{total.toLocaleString()} net silver</p>}
          </div>}
        </div>;
      })}
    </div>
    {selected.length >= MAX_LINES && <p className="note">{MAX_LINES} drops saved. Remove a drop before adding another.</p>}
  </section>;
}
