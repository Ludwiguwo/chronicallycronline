import { REGIONS, type RegionCode } from '../../shared/types';
import { MARKET_PAGE_SIZE, WATCH_LIMIT, type MarketDetail, type MarketItem, type MarketResults } from '../../shared/market';
import { fameBonus } from './tax';
import type { Watch } from './watch';

const whole = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;
const timestamp = (n: number) => whole(n) && n > 0 && n < 8.64e15;
const item = (row: MarketItem) => !!row && whole(row.id) && row.id > 0 && row.id < 1e9 &&
  typeof row.name === 'string' && row.name.trim().length > 0 && row.name.length <= 256 &&
  whole(row.basePrice) && row.basePrice > 0 && whole(row.currentStock) && whole(row.totalTrades);

// Keep the last complete screen on a malformed refresh, including its
// quantity, watch target and history selection.
export function validMarket(value: unknown, region: RegionCode, query: URLSearchParams) {
  const data = value as MarketDetail & MarketResults;
  if (!data || data.region !== region || !timestamp(data.fetchedAt) || typeof data.stale !== 'boolean') return false;
  if (query.has('q')) return whole(data.total) && Array.isArray(data.items) &&
    data.items.length <= Math.min(MARKET_PAGE_SIZE, data.total) && data.items.every(item);
  const ids = (query.get('id') ?? query.get('ids') ?? '').split(',').map(Number);
  if (!Array.isArray(data.variants) || !data.variants.every(row =>
    item(row) && ids.includes(row.id) && whole(row.sid) && row.sid <= 99 &&
    whole(row.priceMin) && whole(row.priceMax) && whole(row.lastSoldPrice) &&
    whole(row.lastSoldTime) && row.lastSoldTime < 8.64e12 &&
    whole(row.minEnhance) && whole(row.maxEnhance) && row.minEnhance <= row.maxEnhance) ||
    new Set(data.variants.map(row => row.id + ':' + row.sid)).size !== data.variants.length) return false;
  if (query.has('ids')) return true;
  if (data.sid !== undefined && data.sid !== Number(query.get('sid') ?? '0')) return false;
  const volume = data.volume;
  return data.variants.length > 0 &&
    (volume == null || (timestamp(volume.first) && volume.first <= data.fetchedAt &&
      volume.first >= data.fetchedAt - 14 * 86400000 && whole(volume.trades) && whole(volume.count) && volume.count > 0 && volume.count <= 337)) &&
    (data.history === null || (Array.isArray(data.history) && data.history.length <= 180 &&
      data.history.every(point => point && timestamp(point.timestamp) && whole(point.price) && point.price > 0))) &&
    (data.orders === null || (Array.isArray(data.orders) &&
      new Set(data.orders.map(order => order?.price)).size === data.orders.length && data.orders.every(order =>
      order && whole(order.price) && order.price > 0 && whole(order.buyers) && whole(order.sellers))));
}

export function validWatchlist(value: unknown): value is Watch[] {
  return Array.isArray(value) && value.length <= WATCH_LIMIT &&
    value.every(w => w && Number.isInteger(w.id) && w.id > 0 && w.id < 1e9 &&
      Number.isInteger(w.sid) && w.sid >= 0 && w.sid < 100 &&
      typeof w.name === 'string' && w.name.trim() && w.name.length <= 280 &&
      Number.isSafeInteger(w.price) && w.price > 0 &&
      Number.isSafeInteger(w.checkedAt) && w.checkedAt > 0 && w.checkedAt < 8.64e15 &&
      Number.isSafeInteger(w.target) && w.target >= 0 &&
      (w.direction === 'above' || w.direction === 'below')) &&
    new Set(value.map(w => w.id + ':' + w.sid)).size === value.length;
}

export const defaults: { valuePack: boolean; ring: boolean; extra: number; fame?: number } = { valuePack: true, ring: false, extra: 0 };
export function validBonus(v: unknown) {
  const b = v as typeof defaults;
  return !!b && typeof b.valuePack === 'boolean' && typeof b.ring === 'boolean' &&
    (b.fame === undefined || whole(b.fame)) &&
    Number.isFinite(b.extra) && b.extra >= 0 && b.extra + fameBonus(b.fame ?? 0) <= 15;
}

export const validators: Record<string, (value: unknown) => boolean> = {
  'market.bonus': validBonus,
  ...Object.fromEntries(REGIONS.map(region => ['watch.' + region.code, validWatchlist])),
};
