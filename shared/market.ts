import type { OrderTier, RegionCode } from './types.js';

export interface MarketItem {
  id: number;
  name: string;
  basePrice: number;
  currentStock: number;
  totalTrades: number;
}

export interface CatalogItem extends MarketItem {
  mainCategory: number;
}

export interface Listing extends MarketItem {
  sid: number;
  minEnhance: number;
  maxEnhance: number;
  priceMin: number;
  priceMax: number;
  lastSoldPrice: number;
  lastSoldTime: number;
}

interface Snapshot {
  region: RegionCode;
  fetchedAt: number; // Unix milliseconds at retrieval, not the last trade
  stale: boolean;
}

export interface MarketResults extends Snapshot {
  items: CatalogItem[];
  total: number;
}

export interface MarketDetail extends Snapshot {
  variants: Listing[];
  orders: OrderTier[] | null;
  history: { timestamp: number; price: number }[] | null;
}

export interface MarketQuotes extends Snapshot {
  variants: Listing[];
}

export const MARKET_PAGE_SIZE = 20;
export const WATCH_LIMIT = 16;
