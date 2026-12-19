import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MARKET_PAGE_SIZE, type CatalogItem, type Listing, type MarketQuotes, type MarketResults } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { Modal } from '../components/Controls';
import { ItemIcon } from '../components/ItemIcon';
import { useGrade } from './useGrade';
import { useMarket } from './useMarket';
import { listingName } from './listingName';
import { categoryPath } from './Categories';

export function TaxPicker({ region, select, close }: {
  region: RegionCode; select: (item: CatalogItem, row: Listing, at: number) => void; close: () => void;
}) {
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<CatalogItem>();
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const handle = setTimeout(() => setTerm(query.trim()), 240);
    return () => clearTimeout(handle);
  }, [query]);
  const catalog = useMarket<MarketResults>(region, 'q=' + encodeURIComponent(term) + '&page=' + page, revision);
  const grade = useGrade(!!catalog.data?.items.some(row => row.mainCategory <= 20));
  const listing = useMarket<MarketQuotes>(region, picked ? 'ids=' + picked.id : null, revision);
  const { data, loading, error } = picked ? listing : catalog;
  return <Modal title={'Market price / ' + region.toUpperCase()} close={close} className="tax-picker">
    <input type="search" aria-label="Item name or ID" maxLength={128} placeholder="Item name or ID" value={query}
      onChange={e => { setPicked(undefined); setQuery(e.target.value); setPage(1); }}/>
    {picked && <button className="btn" onClick={() => setPicked(undefined)}>
      <ChevronLeft size={16}/><ItemIcon id={picked.id}/>{picked.name}</button>}
    {loading || term !== query.trim() ? <p role="status">Checking regional prices...</p> :
      error || data?.stale ? <p role="alert">{error || 'Only cached prices available.'}
        {' '}<button className="btn small" onClick={() => refresh(v => v + 1)}>Retry</button></p> : picked ?
      <div className="tax-choices">
        {listing.data?.variants.length === 0 && <p>No listings here. Try another item.</p>}
        {listing.data?.variants.map((row,i) => <button key={row.sid} autoFocus={i === 0} onClick={() => select(picked, row, listing.data!.fetchedAt)}>
          <span>{listingName(row, picked.mainCategory)}<small>{row.currentStock.toLocaleString()} in stock</small></span>
          <strong>{row.basePrice.toLocaleString('en-US')}</strong>
        </button>)}
      </div> : catalog.data && <>
        <div className="tax-choices">
          {!catalog.data.total && <p>No items here. Try a shorter name or exact ID.</p>}
          {catalog.data.items.map(item => <button key={item.id} onClick={() => setPicked(item)}>
            <ItemIcon id={item.id}/><span data-grade={grade(item)}>{item.name}<small>#{item.id} / {categoryPath(item.mainCategory, item.subCategory, catalog.data?.wraithGroup)}</small></span>
            <ChevronRight size={16}/>
          </button>)}
        </div>
        {catalog.data.total > MARKET_PAGE_SIZE && <div className="between">
          <button className="btn small" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
          <span className="note">{page} / {Math.ceil(catalog.data.total / MARKET_PAGE_SIZE)}</span>
          <button className="btn small" disabled={page * MARKET_PAGE_SIZE >= catalog.data.total}
            onClick={() => setPage(page+1)}>Next</button>
        </div>}
      </>}
  </Modal>;
}
