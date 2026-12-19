import { useEffect, useState } from 'react';
import { Pencil, RefreshCw } from 'lucide-react';
import { WATCH_LIMIT } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { shortSilver } from './receipt';
import { defaults, validBonus } from '../market/validation';
import { amount } from './Amount';
import { LootIcon } from './LootIcon';
import { MAX_SILVER, type Drop } from './model';
import { bonusPercent, readQuotes, unitProceeds } from './quotes';

type Item = { id: number; name: string };
type Props = {
  region: RegionCode;
  items: Item[];
  selected: Drop[];
  set: (drops: Drop[]) => void;
};

export function useLootQuotes(region: RegionCode, ids: string) {
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const [quotes, setQuotes] = useState<ReturnType<typeof readQuotes>>();
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setQuotes(null);
    }, 12000);
    setQuotes(undefined);
    const pending = ids.split(',').map(Number);
    const batches: Promise<ReturnType<typeof readQuotes>>[] = [];
    while (pending.length) {
      const batch = pending.splice(0, WATCH_LIMIT);
      batches.push(fetch('/api/market?region=' + region + '&ids=' + batch.join(','), { signal: controller.signal })
        .then(async response => response.ok ? readQuotes(await response.json(), region, batch) : null)
        .catch(() => null));
    }
    Promise.all(batches).then(results => {
      const available = results.filter(result => result !== null);
      return available.length ? {
        prices: new Map(available.flatMap(result => [...result.prices])),
        stale: available.some(result => result.stale),
        fetchedAt: Math.min(...available.map(result => result.fetchedAt)),
      } : null;
    })
      .then(result => { if (!controller.signal.aborted) setQuotes(result); })
      .catch(() => { if (!controller.signal.aborted) setQuotes(null); })
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [ids, region, revision]);

  const stale = quotes && (quotes.stale || Date.now() - quotes.fetchedAt >= 30 * 60_000);
  const status = ids && <span className="note" role="status">{region.toUpperCase()} / {quotes === undefined ? 'Checking market...' : !quotes
    ? 'No market prices. Retry or set a price.' :
    <>{stale ? 'Stale market' : 'Market'} {new Date(quotes.fetchedAt).toLocaleTimeString()} / {Number((65 * (1 + bonusPercent(bonus) / 100)).toFixed(2))}% retained</>}
  </span>;
  return { quotes, retry, stale, status, bonus };
}

export function Suggestions({ region, items, selected, set }: Props) {
  const { quotes, retry, stale, status, bonus } = useLootQuotes(region, items.map(d => d.id).join(','));
  const [editing, edit] = useState<number>();
  // A response only supplies defaults. Capture the displayed net on the first
  // edit, and never write to selected drops from the network callback.
  return <section className="grind-prices">
    <div className="between">
      {status}
      <button className="icon-btn" disabled={quotes === undefined} onClick={() => retry(n => n + 1)}
        aria-label="Refresh drop prices" title="Refresh drop prices"><RefreshCw size={16}/></button>
    </div>
    <div className="grind-price-row note"><span>Market loot</span><span>Qty</span><span>Net each</span><span>Net total</span></div>
    {items.map(({ id, name }) => {
      const current = selected.find(d => d.id === id && d.item === name && !d.sid);
      const price = quotes?.prices.get(id);
      const quote = unitProceeds(price, bonus);
      const net = current?.unitNet ?? quote;
      const qty = current?.quantity ?? 0;
      const full = !current && selected.length >= 30;
      const maxQty = Math.min(1_000_000, Math.floor(MAX_SILVER / (net || 1)));
      const maxNet = Math.floor(MAX_SILVER / (qty || 1));
      const total = net !== undefined && qty ? qty * net : undefined;
      function change(quantity: number, unitNet: number) {
        const updated = { ...current, id, item: name, quantity, unitNet };
        if (current) set(selected.map(d => d === current ? updated : d));
        else if (!full) set([...selected, updated]);
      }
      const displayPrice = net ? shortSilver(net) : quotes === undefined && !current ? '...' : 'Set price';
      const changing = editing === id;
      const useQuote = current && quote != null && net !== quote && quote <= maxNet;
      return <div key={id} className={'grind-price-row' + (qty >= 10000 ? ' large-sum' : '')}>
        <a href={'#/market?id=' + id} title={'Check ' + name + ' on the market'}>
          <LootIcon id={id}/><span>{name}
            <small>{current ? (net ? 'Saved net' : 'No value') : price === 0 ? 'Zero quote' :
              quote != null ? (stale ? 'Stale quote' : 'Market net') : quotes === undefined ? 'Checking...' : 'No price'}</small>
          </span>
        </a>
        <input aria-label={name + ' quantity'} inputMode="numeric" type="number" min={0} max={maxQty}
          value={qty || ''} placeholder="0" disabled={full}
          onChange={e => change(amount(e.target.value, maxQty), net ?? 0)}/>
        <div className="grind-net">
          <button type="button" className="grind-net-value" disabled={full}
            aria-label={'Edit ' + name + ' net price, ' + displayPrice} aria-expanded={changing}
            onClick={() => edit(changing ? undefined : id)}>
            {displayPrice} <Pencil size={12}/>
          </button>
          {!!total && <span className="grind-row-total">{shortSilver(total)} total</span>}
          {!!useQuote && !changing && <button className="text-link" onClick={() => change(qty, quote)}>Use {shortSilver(quote)}</button>}
          {current && !qty && <button className="text-link" onClick={() => set(selected.filter(d => d !== current))}>Reset</button>}
        </div>
        <strong title={total?.toLocaleString()}>{shortSilver(total)}</strong>
        {changing && <div className="grind-correction">
          {!!quote && <p className="note">
            {price?.toLocaleString()} market / {quote.toLocaleString()} after tax
          </p>}
          <div className="row">
            <label className="field">Net silver each
              <input aria-label={name + ' net silver each'} inputMode="numeric" type="number" min={0} max={maxNet}
                value={net || ''} placeholder="Price" disabled={full}
                onChange={e => change(qty, amount(e.target.value, maxNet))}/>
            </label>
            {!!useQuote && <button className="btn small" onClick={() => change(qty, quote)}>Use {shortSilver(quote)}</button>}
            <button type="button" className="btn small" onClick={() => edit(undefined)}>Done</button>
          </div>
          {!!total && <p>{total.toLocaleString()} net silver</p>}
        </div>}
      </div>;
    })}
    {selected.length >= 30 && <p className="note">30 drops saved. Remove a drop before adding another.</p>}
  </section>;
}
