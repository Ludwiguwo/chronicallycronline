import type { RefObject } from 'react';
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
  searchInputRef?: RefObject<HTMLInputElement | null>;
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
  { id: 'premium', label: 'Premium', crons: '993' },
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
  searchInputRef,
}: FilterBarProps) {
  const hasActiveFilters =
    search.trim() !== '' ||
    selectedClass !== 'all' ||
    maxPoFilter !== 'any' ||
    recencyFilter !== 'any' ||
    watchlistOnly;

  const inputStyle = {
    backgroundColor: 'var(--bg-canvas)',
    borderColor: 'var(--border-2)',
    color: 'var(--ink-1)',
  };

  return (
    <div className="space-y-3">
      {/* Main View Tabs */}
      <div
        className="flex flex-wrap items-end justify-between gap-3 border-b pb-3"
        style={{ borderColor: 'var(--border-1)' }}
      >
        <div className="space-y-1.5">
          <div
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--ink-3)' }}
          >
            03 · Market Index &amp; Analytics
          </div>
          <div
            className="flex items-center gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-1)',
            }}
          >
          {(
            [
              { id: 'rankings', label: 'Outfit Rankings', icon: Gauge },
              {
                id: 'classes',
                label: `By Class (${availableClasses.length})`,
                icon: Users,
              },
              { id: 'feed', label: 'Live Sales Feed', icon: Radio },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--ink-1)',
                        boxShadow: 'var(--shadow-card)',
                      }
                    : {
                        color: 'var(--ink-2)',
                      }
                }
              >
                <Icon
                  className="h-3.5 w-3.5"
                  style={{ color: active ? 'var(--accent)' : 'var(--ink-3)' }}
                />
                {tab.label}
                {tab.id === 'feed' && liveSalesCount > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                    }}
                  >
                    {liveSalesCount}
                  </span>
                )}
              </button>
            );
          })}
          </div>
        </div>

        {activeTab === 'rankings' && (
          <div className="text-xs" style={{ color: 'var(--ink-3)' }}>
            Showing{' '}
            <span
              className="font-mono font-semibold"
              style={{ color: 'var(--ink-1)' }}
            >
              {totalMatching.toLocaleString()}
            </span>{' '}
            outfits
          </div>
        )}
      </div>

      {/* Rankings Filter Surface */}
      {activeTab === 'rankings' && (
        <div className="anth-card space-y-3 rounded-2xl p-4">
          {/* Row 1: Rank Modes & Tier Chips */}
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--ink-1)',
                            borderColor: 'var(--ink-1)',
                            color: 'var(--bg-canvas)',
                          }
                        : {
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-1)',
                            color: 'var(--ink-2)',
                          }
                    }
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      style={{
                        color: active ? 'var(--accent)' : 'var(--ink-3)',
                      }}
                    />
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
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent-ink)',
                          }
                        : {
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-1)',
                            color: 'var(--ink-2)',
                          }
                    }
                  >
                    <span>{chip.label}</span>
                    {chip.crons && (
                      <span
                        className="hidden text-[10px] opacity-70 sm:inline"
                      >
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

          {/* Row 2: Search & Precision Controls */}
          <div
            className="flex flex-wrap items-center gap-2 border-t pt-3"
            style={{ borderColor: 'var(--border-1)' }}
          >
            <div className="relative min-w-[210px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--ink-3)' }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search outfit or class (e.g. Lahn, Checkmate, Kibelius)..."
                className="w-full rounded-xl border py-1.5 pl-8 pr-10 text-xs focus:outline-none"
                style={inputStyle}
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--ink-3)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline-block"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-1)',
                    color: 'var(--ink-3)',
                  }}
                >
                  /
                </kbd>
              )}
            </div>

            <select
              aria-label="Filter by BDO class"
              value={selectedClass}
              onChange={(e) => onClassChange(e.target.value)}
              className="rounded-xl border px-2.5 py-1.5 text-xs focus:outline-none"
              style={inputStyle}
            >
              <option value="all">All Classes</option>
              {availableClasses.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>

            <select
              aria-label="Max pre-orders cap"
              value={maxPoFilter}
              onChange={(e) =>
                onMaxPoFilterChange(e.target.value as MaxPoFilter)
              }
              className="rounded-xl border px-2.5 py-1.5 text-xs focus:outline-none"
              style={inputStyle}
            >
              <option value="any">Any PO Queue</option>
              <option value="0">0 Max-Price POs</option>
              <option value="5">≤ 5 Max-Price POs</option>
              <option value="15">≤ 15 Max-Price POs</option>
              <option value="50">≤ 50 Max-Price POs</option>
            </select>

            <select
              aria-label="Sold recency filter"
              value={recencyFilter}
              onChange={(e) =>
                onRecencyFilterChange(e.target.value as RecencyFilter)
              }
              className="rounded-xl border px-2.5 py-1.5 text-xs focus:outline-none"
              style={inputStyle}
            >
              <option value="any">Sold Anytime</option>
              <option value="6h">Sold in Last 6h</option>
              <option value="24h">Sold in Last 24h</option>
              <option value="7d">Sold in Last 7d</option>
            </select>

            <button
              type="button"
              onClick={() => onWatchlistOnlyChange(!watchlistOnly)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
              style={
                watchlistOnly
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent-ink)',
                    }
                  : inputStyle
              }
            >
              <Star
                className="h-3.5 w-3.5"
                style={{ color: 'var(--accent)' }}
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
                className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium hover:underline"
                style={{ color: 'var(--ink-3)' }}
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
