import type { OrderTier, RegionCode } from './types.js';

// Local filter key while Arsha's item endpoint leads its category index.
// Never sent upstream as a supplier category.
export const WRAITH_GROUP = 100_010;

export interface MarketItem {
  id: number;
  name: string;
  basePrice: number;
  currentStock: number;
  totalTrades: number;
}

export interface CatalogItem extends MarketItem {
  mainCategory: number;
  subCategory?: number;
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
  // All regional subcategory counts before search, filters and pagination.
  categories?: Record<string, Record<string, number>>;
  wraithGroup?: number;
  total: number;
}

export interface MarketVolume {
  outfits?: boolean;
  first: number;
  count: number;
  trades: number;
}

export interface MarketDetail extends Snapshot {
  // The book, volume and history describe this SID, not every variant.
  sid?: number;
  volume?: MarketVolume | null;
  variants: Listing[];
  orders: OrderTier[] | null;
  history: { timestamp: number; price: number }[] | null;
}

export interface DropPrices extends Snapshot {
  prices: [number, number][];
}

export interface MarketQuotes extends Snapshot {
  variants: Listing[];
}

export const MARKET_PAGE_SIZE = 20;
export const WATCH_LIMIT = 16;
