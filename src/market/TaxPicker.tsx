import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MARKET_PAGE_SIZE, type CatalogItem, type Listing, type MarketQuotes, type MarketResults } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { Modal } from '../components/Controls';
import { ItemIcon } from '../components/ItemIcon';
import { useGrade } from './useGrade';
import { useMarket } from './useMarket';
import { listingName } from './listingName';
import { categoryPath } from './Categories';
import { exactQuote } from './tax';

type Props = {
  region: RegionCode;
  select: (item: CatalogItem, row: Listing, at: number) => void;
  close: () => void;
};

function QuoteChoices({ region, select, picked, back }: Omit<Props, 'close'> & { picked: CatalogItem; back: () => void }) {
  const [revision, retry] = useState(0);
  const { data, loading, error } = useMarket<MarketQuotes>(region, 'ids=' + picked.id, revision);
  // Only an exact, fresh regional quote can be applied without a tier choice.
  const [expiredQuote, setExpired] = useState<MarketQuotes>();
  const expired = !!data && data === expiredQuote;
  const ready = !loading && !error && data && !data.stale && !expired;
  useEffect(() => {
    if (ready && data.variants.length === 1) {
      const row = exactQuote(data, region, picked.id, data.variants[0].sid);
      if (row) select(picked, row, data.fetchedAt);
      else setExpired(data);
    }
  }, [ready, data, picked, select, region]);
  return <>
    <div className="tax-picked">
      <button className="btn small" onClick={back}><ChevronLeft size={15}/>Results</button>
      <ItemIcon id={picked.id}/><strong>{picked.name}</strong>
    </div>
    {loading ? <p role="status">Checking {picked.name} prices...</p> :
      error || data?.stale || expired ? <p role="alert">{error || 'No fresh price available.'}
        {' '}<button className="btn small" onClick={() => retry(v => v + 1)}>Retry</button></p> : ready && <>
        {!data.variants.length && <p>No listings here. Try another item.</p>}
        {data.variants.length > 1 && <div className="tax-choices" role="group" aria-label="Choose an enhancement price">
          {data.variants.map((row,i) => {
            const level = listingName(row, picked.mainCategory);
            return <button key={row.sid} autoFocus={i === 0} onClick={() => {
              const quote = exactQuote(data, region, picked.id, row.sid);
              if (quote) select(picked, quote, data.fetchedAt);
              else setExpired(data);
            }}>
              <span className="tax-use">Use {level} price</span>
              <span className="tax-quote"><strong>{row.basePrice.toLocaleString('en-US')}</strong>
                <small>{row.currentStock.toLocaleString()} in stock</small></span>
            </button>;
          })}
        </div>}
      </>}
  </>;
}

export function TaxPicker({ region, select, close }: Props) {
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<CatalogItem>();
  const [revision, refresh] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState<'focus' | 'choose'>();
  useEffect(() => {
    const handle = setTimeout(() => setTerm(query.trim()), 240);
    return () => clearTimeout(handle);
  }, [query]);
  const { data, loading, error } = useMarket<MarketResults>(region,
    'q=' + encodeURIComponent(term) + '&page=' + page + '&match=exactFirst', revision);
  const grade = useGrade(!!data?.items.some(row => row.mainCategory <= 20));
  const searching = loading || term !== query.trim();
  // Keep a quick Tab/Enter on this query while its previous results disappear.
  useEffect(() => {
    if (!pending || searching || (!data && !error)) return;
    setPending(undefined);
    if (!data || error || data.stale || picked || document.activeElement !== search.current) return;
    const item = data.items[0];
    if (!item) return;
    if (pending === 'choose' && (item.name.toLowerCase() === term.toLowerCase() || String(item.id) === term)) setPicked(item);
    else first.current?.focus();
  }, [pending, searching, data, error, picked, term]);
  return <Modal title={'Choose a market price / ' + region.toUpperCase()} close={close} className="tax-picker">
    <input ref={search} type="search" aria-label="Item name or ID" maxLength={128} placeholder="Item name or ID" value={query}
      onBlur={() => setPending(undefined)}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || picked || !query.trim()) return;
        if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey && searching && !pending)) {
          e.preventDefault();
          setPending(e.key === 'Enter' ? 'choose' : 'focus');
        }
      }}
      onChange={e => { setPending(undefined); setPicked(undefined); setQuery(e.target.value); setPage(1); }}/>
    {picked ? <QuoteChoices picked={picked} region={region} select={select}
      back={() => { setPicked(undefined); search.current?.focus(); }}/> :
      searching ? <p role="status">Checking regional prices...</p> :
      error || data?.stale ? <p role="alert">{error || 'Only cached prices available.'}
        {' '}<button className="btn small" onClick={() => refresh(v => v + 1)}>Retry</button></p> : data && <>
        {!data.total ? <p>No items here. Try a shorter name or exact ID.</p> : <>
          <p className="note">Select an item to apply its price. If it has several tiers, choose one next.</p>
          <div className="tax-choices" key={page}>
            {data.items.map((item,i) => <button key={item.id} ref={i === 0 ? first : undefined} onClick={() => setPicked(item)}>
              <ItemIcon id={item.id}/><span data-grade={grade(item)}>{item.name}
                <small>#{item.id} / {categoryPath(item.mainCategory, item.subCategory, data.wraithGroup)}</small></span>
              <span className="tax-quote">{item.basePrice.toLocaleString('en-US')}<small>Base price</small></span>
              <ChevronRight size={16}/>
            </button>)}
          </div>
        </>}
        {data.total > MARKET_PAGE_SIZE && <div className="between">
          <button className="btn small" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
          <span className="note">{page} / {Math.ceil(data.total / MARKET_PAGE_SIZE)}</span>
          <button className="btn small" disabled={page * MARKET_PAGE_SIZE >= data.total} onClick={() => setPage(page+1)}>Next</button>
        </div>}
      </>}
  </Modal>;
}
