import { type Listing } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { validWatchlist } from './validation';
import { useStored } from '../lib/storage';

export interface Watch {
  id: number;
  sid: number;
  name: string;
  price: number;
  checkedAt: number;
  target: number;
  direction: 'above' | 'below';
}

export function useWatchlist(region: RegionCode) {
  return useStored<Watch[]>('watch.' + region, [], validWatchlist);
}

export const atTarget = (w: Watch) =>
  w.target > 0 && (w.direction === 'above' ? w.price >= w.target : w.price <= w.target);

export function refreshQuotes(items: Watch[], variants: Listing[], checkedAt: number) {
  return items.map(w => {
    const quote = variants.find(v => v.id === w.id && v.sid === w.sid);
    return quote && checkedAt > w.checkedAt ? { ...w, price: quote.basePrice, checkedAt } : w;
  });
}
