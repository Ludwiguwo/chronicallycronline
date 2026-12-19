import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowUpRight, RefreshCw, Store } from 'lucide-react';
import type { MarketQuotes } from '../../shared/market';
import { REGIONS, type RegionCode } from '../../shared/types';
import { WATCH_LIMIT } from '../../shared/market';
import { ItemIcon } from '../components/ItemIcon';
import type { Item } from './catalog';
import { empty, type Notebook, type Stock } from './model';
import { maxCount, maxPrice } from './validation';
export const display = (amount: number | null) => amount === null ? 'Missing price' : amount.toLocaleString('en-US');
const regionLabel = (region: RegionCode) => REGIONS.find(r => r.code === region)?.shortLabel;
const productLink = (id: number) => '#/market?id=' + id + '&sid=0';

export function useQuotes(region: RegionCode, ids: string) {
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<MarketQuotes>();
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    setStatus('Loading prices...');
    const unique = [...new Set(ids.split(',').filter(Boolean))];
    async function load(batch: string[]) {
      const response = await fetch('/api/market?region=' + region + '&ids=' + batch.join(','), { signal: controller.signal });
      const data: MarketQuotes = await response.json();
      if (!response.ok || data.region !== region || !Array.isArray(data.variants)
        || data.variants.some(item => !item || !batch.includes(String(item.id)))
        || !Number.isSafeInteger(data.fetchedAt)) throw new Error();
      return data;
    }
    const requests = [];
    for (let i = 0; i < unique.length; i += WATCH_LIMIT) {
      requests.push(load(unique.slice(i, i + WATCH_LIMIT)));
    }
    void Promise.allSettled(requests).then(results => {
      if (controller.signal.aborted) return;
      const available = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
      if (available.length) setResult({
        region, variants: available.flatMap(r => r.variants),
        fetchedAt: Math.min(...available.map(r => r.fetchedAt)),
        stale: available.some(r => r.stale),
      });
      setStatus(available.length === results.length ? '' : 'Some prices unavailable. Enter prices manually or retry.');
    });
    return () => controller.abort();
  }, [ids, region, revision]);
  const quotes = new Map<number, number>();
  const stock = new Map<number, number>();
  if (result?.region === region) for (const item of result.variants) {
    if (item.sid === 0 && Number.isSafeInteger(item.currentStock) && item.currentStock >= 0) stock.set(item.id, item.currentStock);
    if (item.sid === 0 && item.basePrice > 0 && Number.isSafeInteger(item.basePrice)) quotes.set(item.id, item.basePrice);
  }
  return { quotes, stock, status, result, reload: () => refresh(v => v + 1) };
}

export function NumberField({ title, value, set, max = maxCount, decimal = false, hint = '0' }: {
  title: string; value: number | null; set: (value: number | null) => void; max?: number; decimal?: boolean; hint?: string;
}) {
  const [editing, setEditing] = useState<string>();
  return <label className="field">{title}
    <input type="number" onFocus={e => e.currentTarget.select()} inputMode={decimal ? 'decimal' : 'numeric'} min={0} step={decimal ? 0.01 : 1}
      max={max} value={editing ?? value ?? ''} placeholder={hint} onBlur={() => setEditing(undefined)}
      onChange={event => {
        if (event.target.value === '') {
          setEditing('');
          return set(null);
        }
        const n = Math.min(max, Math.max(0, event.target.valueAsNumber || 0));
        const bounded = decimal ? Math.round(n * 100) / 100 : Math.trunc(n);
        setEditing(bounded === event.target.valueAsNumber ? event.target.value : String(bounded));
        set(bounded);
      }}/>
  </label>;
}

export function ItemName({ item }: { item: Item }) {
  if (!item.id) return <span className="craft-item">{item.vendor && <Store size={20} aria-hidden/>}<strong>{item.name}</strong></span>;
  return <a className="craft-item" href={productLink(item.id)} title={'Central Market: ' + item.name}>
    <ItemIcon id={item.id}/>
    <strong>{item.name}</strong><ArrowUpRight size={14}/>
  </a>;
}

export function Metric({ label, value, color = false }: { label: string; value: number | null; color?: boolean }) {
  const tone = value === null ? 'note' : !color ? '' : value < 0 ? 'negative' : 'positive';
  return <div className="between"><span>{label}</span><strong className={tone}>{display(value)}</strong></div>;
}

export type BookProps = { book: Notebook; save: Dispatch<SetStateAction<Notebook>> };
export type Quote = Item & Stock & { source: string };

export function PriceField({ item, book, save }: BookProps & { item: Quote }) {
  const state = book.items[item.name] ?? empty;
  const set = (price: Stock['price']) => save({ ...book, items: { ...book.items, [item.name]: { ...state, price } } });
  return <div className="craft-price">
    <NumberField title={'Unit silver · ' + item.source} value={item.price} set={set} max={maxPrice} hint="Set price"/>
    {state.price !== null && <button className="icon-btn" onClick={() => set(null)}
      aria-label={'Reset ' + item.name + ' price'} title="Restore automatic price"><RefreshCw size={15}/></button>}
  </div>;
}

export function PriceStatus({ region, prices }: { region: RegionCode; prices: ReturnType<typeof useQuotes> }) {
  const { result, status, reload } = prices;
  return <div className="between craft-status">
    <div className="note" role="status">{regionLabel(region)}{status && ' / ' + status}
      {result?.region === region && <span> / {result.stale || status ? 'Cached' : 'Arsha'} / {new Date(result.fetchedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
    </div>
    <button className="btn small ghost" disabled={status.startsWith('Loading')} onClick={reload}>
      <RefreshCw size={15}/>Prices</button>
  </div>;
}
