export type RegionCode =
  | 'eu'
  | 'na'
  | 'sea'
  | 'kr'
  | 'ru'
  | 'sa'
  | 'th'
  | 'console_eu'
  | 'console_na';

export interface RegionMeta {
  code: RegionCode;
  label: string;
  shortLabel: string;
}

export const REGIONS: RegionMeta[] = [
  { code: 'eu', label: 'Europe (PC)', shortLabel: 'EU' },
  { code: 'na', label: 'North America (PC)', shortLabel: 'NA' },
  { code: 'sea', label: 'Southeast Asia (PC)', shortLabel: 'SEA' },
  { code: 'kr', label: 'Korea (PC)', shortLabel: 'KR' },
  { code: 'ru', label: 'Russia (PC)', shortLabel: 'RU' },
  { code: 'sa', label: 'South America (PC)', shortLabel: 'SA' },
  { code: 'th', label: 'Thailand (PC)', shortLabel: 'TH' },
  { code: 'console_eu', label: 'Europe (Console)', shortLabel: 'EU Console' },
  { code: 'console_na', label: 'North America (Console)', shortLabel: 'NA Console' },
];

export const VALID_REGIONS = new Set<string>(REGIONS.map((r) => r.code));

export const NPC_CRON_PRICE = 3_000_000;

export type OutfitTier =
  | 'premium'
  | 'classic'
  | 'awakening'
  | 'standard'
  | 'event'
  | 'deluxe';

export interface OrderTier {
  price: number;
  sellers: number;
  buyers: number;
}

export type VelocitySource = 'live' | 'blended' | 'estimated';

export type SpeedGrade = 'INSTANT' | 'S' | 'A' | 'B' | 'C' | 'D' | 'UNKNOWN';

export interface OutfitMetrics {
  id: number;
  region: RegionCode;
  name: string;
  iconUrl: string;
  className: string;
  outfitTier: OutfitTier;
  subCategory: number;
  basePrice: number;
  priceMin: number;
  priceMax: number;
  effectiveBidPrice: number;
  lastSoldPrice: number;
  lastSoldTime: number | null;
  currentStock: number;
  totalTrades: number;
  maxPriceBuyers: number | null;
  totalBuyers: number | null;
  totalSellers: number | null;
  inStock: boolean;
  orders: OrderTier[];
  ordersSyncedAt: number | null;
  itemSyncedAt: number | null;
  /** Zero for unverified extraction. Both yields and all savings then require confirmation. */
  cronStones: number;
  valksCry: number;
  silverPerCron: number | null;
  silverSavedVsNpc: number | null;
  savingsPctVsNpc: number | null;
  trades1h: number;
  trades6h: number;
  trades24h: number;
  trades7d: number;
  observedHours: number;
  velocitySource: VelocitySource;
  estimatedSalesPerDay: number;
  shortTermSalesPerDay: number;
  hoursSinceLastSale: number | null;
  oddsPerSale: number | null;
  expectedFillDays: number | null;
  reliableFillDays: number | null;
  shortTermFillDays: number | null;
  medianFillDays: number | null;
  fillProb24h: number | null;
  shortTermFillProb24h: number | null;
  fillProb3d: number | null;
  fillProb7d: number | null;
  speedGrade: SpeedGrade;
}

export interface ClassSummary {
  className: string;
  outfitCount: number;
  premiumCount: number;
  totalLifetimeTrades: number;
  totalTrades24h: number;
  totalEstSalesPerDay: number;
  avgMaxBuyers: number;
  fastestFillDays: number | null;
  bestOutfitId: number | null;
  bestOutfitName: string | null;
  mostRecentSaleTime: number | null;
}

export interface TradeEvent {
  id: number;
  region: RegionCode;
  itemId: number;
  itemName: string;
  className: string;
  outfitTier: OutfitTier;
  iconUrl: string;
  deltaTrades: number;
  totalTrades: number;
  price: number;
  maxPriceBuyers: number | null;
  lastSoldTime: number | null;
  detectedAt: number;
}

export interface SnapshotPoint {
  recordedAt: number;
  totalTrades: number;
  maxPriceBuyers: number | null;
  totalBuyers: number | null;
  currentStock: number;
  priceMax: number;
}

export interface RegionSyncStatus {
  region: RegionCode;
  syncing: boolean;
  stage: string | null;
  progress: number;
  lastSyncedAt: number | null;
  nextSyncAt: number | null;
  firstSyncedAt: number | null;
  observedHours: number;
  totalOutfits: number;
  enrichedOutfits: number;
  premiumCount: number;
  premiumEnrichedCount: number;
  liveEventsCount: number;
  lastError: string | null;
}

export interface OutfitsResponse {
  region: RegionCode;
  status: RegionSyncStatus;
  outfits: OutfitMetrics[];
  classes: ClassSummary[];
  recentSales: TradeEvent[];
  generatedAt: number;
}

export interface OutfitDetailResponse {
  outfit: OutfitMetrics;
  snapshots: SnapshotPoint[];
  priceHistory: Array<{ timestamp: number; price: number }>;
  recentEvents: TradeEvent[];
}
