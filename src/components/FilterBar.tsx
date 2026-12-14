import {
  Coins,
  Flame,
  Gauge,
  Radio,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { OutfitTier } from '@shared/types';

export type MainTab = 'rankings' | 'classes' | 'feed';
export type RankMode = 'fastest_fill' | 'fastest_selling' | 'lowest_po' | 'best_cron';
export type TierFilter = OutfitTier | 'all_cron';
export type MaxPoFilter = 'any' | '0' | '5' | '15' | '50';
export type RecencyFilter = 'any' | '6h' | '24h' | '7d';

interface FilterBarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  rankMode: RankMode;
  onRankModeChange: (mode: RankMode) => void;
  tierFilter: TierFilter;
  onTierFilterChange: (tier: TierFilter) => void;
  search: string;
  onSearchChange: (q: string) => void;
  selectedClass: string;
  onClassChange: (cls: string) => void;
  availableClasses: Array<{ name: string; count: number }>;
  maxPoFilter: MaxPoFilter;
  onMaxPoFilterChange: (v: MaxPoFilter) => void;
  recencyFilter: RecencyFilter;
  onRecencyFilterChange: (v: RecencyFilter) => void;
  watchlistOnly: boolean;
  onWatchlistOnlyChange: (v: boolean) => void;
  watchlistCount: number;
  tierCounts: Record<TierFilter, number>;
  liveSalesCount: number;
  totalMatching: number;
}

const RANK_MODES: Array<{
  id: RankMode;
  label: string;
  desc: string;
  icon: typeof Gauge;
}> = [
  {
    id: 'fastest_fill',
    label: 'Fastest to Fill',
    desc: 'Best ETA balancing sales vs POs',
    icon: Gauge,
  },
  {
    id: 'fastest_selling',
    label: 'Fastest Selling',
    desc: 'Highest sales frequency',
    icon: Flame,
  },
  {
    id: 'lowest_po',
    label: 'Lowest Competition',
    desc: 'Fewest max-price POs (active)',
    icon: ShieldCheck,
  },
  {
    id: 'best_cron',
    label: 'Best Silver / Cron',
    desc: 'Cheapest Cron Stones',
    icon: Coins,
  },
];

const TIER_CHIPS: Array<{ id: TierFilter; label: string; crons?: string }> = [
  { id: 'premium', label: 'Premium', crons: '993 Crons' },
  { id: 'classic', label: 'Classic', crons: '801' },
  { id: 'event', label: 'Event / Box', crons: '801' },
  { id: 'awakening', label: 'Awakening', crons: '735' },
  { id: 'standard', label: 'Standard', crons: '543' },
  { id: 'all_cron', label: 'All Cron Sets' },
  { id: 'deluxe', label: 'Deluxe (3.83B+)' },
];

export function FilterBar({
  activeTab,
  onTabChange,
  rankMode,
  onRankModeChange,
  tierFilter,
  onTierFilterChange,
  search,
  onSearchChange,
  selectedClass,
  onClassChange,
  availableClasses,
  maxPoFilter,
  onMaxPoFilterChange,
  recencyFilter,
  onRecencyFilterChange,
  watchlistOnly,
  onWatchlistOnlyChange,
  watchlistCount,
  tierCounts,
  liveSalesCount,
  totalMatching,
}: FilterBarProps) {
  const hasActiveFilters =
    search.trim() !== '' ||
    selectedClass !== 'all' ||
    maxPoFilter !== 'any' ||
    recencyFilter !== 'any' ||
    watchlistOnly;

  return (
    <div className="space-y-3">
      {/* Main View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-[#10131c] p-1">
          <button
            type="button"
            onClick={() => onTabChange('rankings')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'rankings'
                ? 'bg-amber-500 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            Outfit Rankings
          </button>
          <button
            type="button"
            onClick={() => onTabChange('classes')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'classes'
                ? 'bg-amber-500 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            By Class ({availableClasses.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('feed')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'feed'
                ? 'bg-amber-500 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Live Sales Feed
            {liveSalesCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                  activeTab === 'feed'
                    ? 'bg-zinc-950/20 text-zinc-950'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {liveSalesCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'rankings' && (
          <div className="text-xs text-zinc-400">
            Showing{' '}
            <span className="font-mono font-semibold text-zinc-100">
              {totalMatching.toLocaleString()}
            </span>{' '}
            outfits
          </div>
        )}
      </div>

      {/* Rankings-specific Controls */}
      {activeTab === 'rankings' && (
        <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#10131c]/90 p-3.5">
          {/* Row 1: Ranking Mode + Tier Chips */}
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
              {RANK_MODES.map((m) => {
                const Icon = m.icon;
                const active = rankMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={m.desc}
                    onClick={() => onRankModeChange(m.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                        : 'border-white/[0.06] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TIER_CHIPS.map((chip) => {
                const active = tierFilter === chip.id;
                const count = tierCounts[chip.id] ?? 0;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onTierFilterChange(chip.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                        : 'border-white/[0.07] bg-[#0b0e15] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                    }`}
                  >
                    <span>{chip.label}</span>
                    {chip.crons && (
                      <span className="hidden text-[10px] text-zinc-500 sm:inline">
                        ({chip.crons})
                      </span>
                    )}
                    <span className="font-mono text-[10px] opacity-75">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Search, Class, Max PO, Recency, Watchlist */}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
            {/* Search */}
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search outfit or class (e.g. Lahn, Checkmate, Kibelius)..."
                className="w-full rounded-lg border border-white/[0.08] bg-[#090c12] py-1.5 pl-8 pr-7 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Class Select */}
            <select
              aria-label="Filter by BDO class"
              value={selectedClass}
              onChange={(e) => onClassChange(e.target.value)}
              className="rounded-lg border border-white/[0.08] bg-[#090c12] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-500/50 focus:outline-none"
            >
              <option value="all">All Classes</option>
              {availableClasses.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>

            {/* Max PO Filter */}
            <select
              aria-label="Max pre-orders cap"
              value={maxPoFilter}
              onChange={(e) =>
                onMaxPoFilterChange(e.target.value as MaxPoFilter)
              }
              className="rounded-lg border border-white/[0.08] bg-[#090c12] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-500/50 focus:outline-none"
            >
              <option value="any">Any PO Queue</option>
              <option value="0">0 Max-Price POs</option>
              <option value="5">≤ 5 Max-Price POs</option>
              <option value="15">≤ 15 Max-Price POs</option>
              <option value="50">≤ 50 Max-Price POs</option>
            </select>

            {/* Recency Filter */}
            <select
              aria-label="Sold recency filter"
              value={recencyFilter}
              onChange={(e) =>
                onRecencyFilterChange(e.target.value as RecencyFilter)
              }
              className="rounded-lg border border-white/[0.08] bg-[#090c12] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-500/50 focus:outline-none"
            >
              <option value="any">Sold Anytime</option>
              <option value="6h">Sold in Last 6h</option>
              <option value="24h">Sold in Last 24h</option>
              <option value="7d">Sold in Last 7d</option>
            </select>

            {/* Watchlist Toggle */}
            <button
              type="button"
              onClick={() => onWatchlistOnlyChange(!watchlistOnly)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                watchlistOnly
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/[0.08] bg-[#090c12] text-zinc-300 hover:border-white/20'
              }`}
            >
              <Star
                className="h-3.5 w-3.5 text-amber-400"
                fill={watchlistOnly ? 'currentColor' : 'none'}
              />
              Watchlist ({watchlistCount})
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onClassChange('all');
                  onMaxPoFilterChange('any');
                  onRecencyFilterChange('any');
                  onWatchlistOnlyChange(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                <X className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
