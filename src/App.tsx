import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import {
  VALID_REGIONS,
  type OutfitMetrics,
  type OutfitsResponse,
  type RegionCode,
} from '@shared/types';
import { fetchOutfits, triggerSync } from './lib/api';
import { Header } from './components/Header';
import { TopPicks } from './components/TopPicks';
import {
  FilterBar,
  type MainTab,
  type MaxPoFilter,
  type RankMode,
  type RecencyFilter,
  type TierFilter,
} from './components/FilterBar';
import { OutfitTable, type SortColumn } from './components/OutfitTable';
import { OutfitDrawer } from './components/OutfitDrawer';
import { ClassOverview } from './components/ClassOverview';
import { LiveFeed } from './components/LiveFeed';

const STORAGE_REGION_KEY = 'bdocrons:region';
const STORAGE_WATCHLIST_PREFIX = 'bdocrons:watchlist:';
const STORAGE_ACTIVE_PO_PREFIX = 'bdocrons:activePo:';

function loadInitialRegion(): RegionCode {
  try {
    const saved = localStorage.getItem(STORAGE_REGION_KEY);
    if (saved && VALID_REGIONS.has(saved)) return saved as RegionCode;
  } catch {
    // ignore storage failures
  }
  return 'eu';
}

function loadWatchlist(region: RegionCode): Set<number> {
  try {
    const raw = localStorage.getItem(`${STORAGE_WATCHLIST_PREFIX}${region}`);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return new Set(arr.map(Number).filter(Number.isFinite));
  } catch {
    // ignore
  }
  return new Set();
}

function loadActivePo(region: RegionCode): number | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_ACTIVE_PO_PREFIX}${region}`);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function tierHeadingLabel(tier: TierFilter): string {
  switch (tier) {
    case 'premium':
      return 'Premium Sets (993 Crons)';
    case 'classic':
      return 'Classic Sets (801 Crons)';
    case 'event':
      return 'Event / Universal Boxes';
    case 'awakening':
      return 'Awakening Sets (735 Crons)';
    case 'standard':
      return 'Standard Outfit Sets (543 Crons)';
    case 'all_cron':
      return 'All Cron-Efficient Outfits';
    case 'deluxe':
      return 'Deluxe / Special Sets (3.83B+)';
  }
}

export function App() {
  const [region, setRegion] = useState<RegionCode>(loadInitialRegion);
  const [data, setData] = useState<OutfitsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  // Navigation & filter state
  const [activeTab, setActiveTab] = useState<MainTab>('rankings');
  const [rankMode, setRankMode] = useState<RankMode>('fastest_fill');
  const [tierFilter, setTierFilter] = useState<TierFilter>('premium');
  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState('all');
  const [maxPoFilter, setMaxPoFilter] = useState<MaxPoFilter>('any');
  const [recencyFilter, setRecencyFilter] = useState<RecencyFilter>('any');
  const [watchlistOnly, setWatchlistOnly] = useState(false);

  // Table sort state (synchronized with RankMode presets, overridable via column clicks)
  const [sortColumn, setSortColumn] = useState<SortColumn>('eta');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Drawer & user personal tracking
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitMetrics | null>(null);
  const [watchlist, setWatchlist] = useState<Set<number>>(() => loadWatchlist(region));
  const [activePoId, setActivePoId] = useState<number | null>(() => loadActivePo(region));

  // Ticking relative clock every 10 seconds
  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 10_000);
    return () => clearInterval(id);
  }, []);

  // Load region-specific watchlist & active PO when region changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REGION_KEY, region);
    } catch {
      // ignore
    }
    setWatchlist(loadWatchlist(region));
    setActivePoId(loadActivePo(region));
    setSelectedOutfit(null);
  }, [region]);

  const loadData = useCallback(async (targetRegion: RegionCode, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetchOutfits(targetRegion);
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach local BDOcRONS API server',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load when region changes
  useEffect(() => {
    setData(null);
    void loadData(region, false);
  }, [region, loadData]);

  // Adaptive auto-refresh: poll every 1.5s while syncing, every 45s when idle
  useEffect(() => {
    const isSyncing = data?.status.syncing ?? false;
    const isEmpty = !data || data.outfits.length === 0;
    const intervalMs = isSyncing || isEmpty ? 1500 : 45_000;
    const id = setInterval(() => {
      void loadData(region, true);
    }, intervalMs);
    return () => clearInterval(id);
  }, [region, data?.status.syncing, data?.outfits.length, loadData]);

  const handleSyncNow = async () => {
    try {
      await triggerSync(region);
      await loadData(region, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync trigger failed');
    }
  };

  const handleRankModeChange = (mode: RankMode) => {
    setRankMode(mode);
    switch (mode) {
      case 'fastest_fill':
        setSortColumn('eta');
        setSortDir('asc');
        break;
      case 'fastest_selling':
        setSortColumn('velocity');
        setSortDir('desc');
        break;
      case 'lowest_po':
        setSortColumn('maxPo');
        setSortDir('asc');
        break;
      case 'best_cron':
        setSortColumn('silverPerCron');
        setSortDir('asc');
        break;
    }
  };

  const handleSortColumnChange = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(col);
      setSortDir(
        col === 'velocity' || col === 'totalTrades' || col === 'lastSold'
          ? 'desc'
          : 'asc',
      );
    }
  };

  const handleToggleWatch = (id: number) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(
          `${STORAGE_WATCHLIST_PREFIX}${region}`,
          JSON.stringify([...next]),
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSetActivePo = (id: number | null) => {
    setActivePoId(id);
    try {
      if (id === null) {
        localStorage.removeItem(`${STORAGE_ACTIVE_PO_PREFIX}${region}`);
      } else {
        localStorage.setItem(`${STORAGE_ACTIVE_PO_PREFIX}${region}`, String(id));
      }
    } catch {
      // ignore
    }
  };

  const handleOutfitUpdated = useCallback((updated: OutfitMetrics) => {
    setData((prev) => {
      if (!prev || prev.region !== updated.region) return prev;
      return {
        ...prev,
        outfits: prev.outfits.map((o) => (o.id === updated.id ? updated : o)),
      };
    });
    setSelectedOutfit((prev) => (prev?.id === updated.id ? updated : prev));
  }, []);

  const outfits = data?.outfits ?? [];

  // Tier counts
  const tierCounts = useMemo<Record<TierFilter, number>>(() => {
    const counts: Record<TierFilter, number> = {
      premium: 0,
      classic: 0,
      awakening: 0,
      standard: 0,
      event: 0,
      deluxe: 0,
      all_cron: 0,
    };
    for (const o of outfits) {
      counts[o.outfitTier]++;
      if (o.outfitTier !== 'deluxe') counts.all_cron++;
    }
    return counts;
  }, [outfits]);

  // Outfits matching the selected tier
  const tierOutfits = useMemo(() => {
    return outfits.filter((o) =>
      tierFilter === 'all_cron'
        ? o.outfitTier !== 'deluxe'
        : o.outfitTier === tierFilter,
    );
  }, [outfits, tierFilter]);

  // Available classes within current tier
  const availableClasses = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of tierOutfits) {
      map.set(o.className, (map.get(o.className) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tierOutfits]);

  // Spotlight top 3 picks for the active tier (always ranked by Fastest Fill!)
  const topPicks = useMemo(() => {
    return tierOutfits
      .filter((o) => o.expectedFillDays !== null)
      .sort((a, b) => {
        if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
        const diff =
          (a.expectedFillDays ?? Number.POSITIVE_INFINITY) -
          (b.expectedFillDays ?? Number.POSITIVE_INFINITY);
        if (Math.abs(diff) > 0.01) return diff;
        return b.estimatedSalesPerDay - a.estimatedSalesPerDay;
      })
      .slice(0, 3);
  }, [tierOutfits]);

  const inStockItems = useMemo(
    () => tierOutfits.filter((o) => o.inStock),
    [tierOutfits],
  );

  const zeroPoActiveItems = useMemo(
    () =>
      tierOutfits.filter(
        (o) =>
          o.maxPriceBuyers === 0 &&
          o.hoursSinceLastSale !== null &&
          o.hoursSinceLastSale <= 24,
      ),
    [tierOutfits],
  );

  const activePoOutfit = useMemo(
    () =>
      activePoId !== null
        ? outfits.find((o) => o.id === activePoId) ?? null
        : null,
    [outfits, activePoId],
  );

  // Filtered & sorted rows for main leaderboard
  const filteredOutfits = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = tierOutfits.filter((o) => {
      if (q && !o.name.toLowerCase().includes(q) && !o.className.toLowerCase().includes(q)) {
        return false;
      }
      if (selectedClass !== 'all' && o.className !== selectedClass) {
        return false;
      }
      if (watchlistOnly && !watchlist.has(o.id)) {
        return false;
      }
      if (maxPoFilter !== 'any') {
        if (o.maxPriceBuyers === null) return false;
        const limit = Number(maxPoFilter);
        if (o.maxPriceBuyers > limit) return false;
      }
      if (recencyFilter !== 'any') {
        if (o.hoursSinceLastSale === null) return false;
        const maxHrs =
          recencyFilter === '6h' ? 6 : recencyFilter === '24h' ? 24 : 168;
        if (o.hoursSinceLastSale > maxHrs) return false;
      }
      // In Lowest Competition mode, prioritize outfits that actually sell (last 7d) unless user filtered otherwise
      if (
        rankMode === 'lowest_po' &&
        recencyFilter === 'any' &&
        !q &&
        !watchlistOnly
      ) {
        if (o.maxPriceBuyers === null) return false;
        if (o.hoursSinceLastSale === null || o.hoursSinceLastSale > 168) {
          return false;
        }
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      // Always pin IN STOCK items first when sorting by ETA or lowest PO
      if (
        (sortColumn === 'eta' || sortColumn === 'maxPo') &&
        sortDir === 'asc' &&
        a.inStock !== b.inStock
      ) {
        return a.inStock ? -1 : 1;
      }

      const cmpNullable = (va: number | null, vb: number | null): number => {
        if (va === null && vb === null) return 0;
        if (va === null) return 1; // Always push null/unenriched to bottom
        if (vb === null) return -1;
        return (va - vb) * dir;
      };

      switch (sortColumn) {
        case 'eta': {
          const c = cmpNullable(a.expectedFillDays, b.expectedFillDays);
          return c !== 0 ? c : b.estimatedSalesPerDay - a.estimatedSalesPerDay;
        }
        case 'velocity': {
          const c = (a.estimatedSalesPerDay - b.estimatedSalesPerDay) * dir;
          return c !== 0 ? c : b.totalTrades - a.totalTrades;
        }
        case 'maxPo': {
          const c = cmpNullable(a.maxPriceBuyers, b.maxPriceBuyers);
          return c !== 0 ? c : b.estimatedSalesPerDay - a.estimatedSalesPerDay;
        }
        case 'lastSold': {
          return cmpNullable(a.lastSoldTime, b.lastSoldTime);
        }
        case 'silverPerCron': {
          const c = cmpNullable(a.silverPerCron, b.silverPerCron);
          return c !== 0 ? c : (a.expectedFillDays ?? 9999) - (b.expectedFillDays ?? 9999);
        }
        case 'totalTrades': {
          return (a.totalTrades - b.totalTrades) * dir;
        }
      }
    });

    return list;
  }, [
    tierOutfits,
    search,
    selectedClass,
    watchlistOnly,
    watchlist,
    maxPoFilter,
    recencyFilter,
    rankMode,
    sortColumn,
    sortDir,
  ]);

  const handleFilterByClass = (className: string) => {
    setSelectedClass(className);
    setActiveTab('rankings');
  };

  const isInitialSync =
    (loading && !data) || (data && data.outfits.length === 0 && data.status.syncing);

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        region={region}
        onRegionChange={(next) => {
          setRegion(next);
          setSelectedClass('all');
        }}
        status={data?.status ?? null}
        onSyncNow={handleSyncNow}
        nowSec={nowSec}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {isInitialSync ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#10131c] px-6 py-20 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            <h2 className="mt-4 text-base font-bold text-white">
              Scanning {region.toUpperCase()} Central Market Pearl Outfits...
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-zinc-400">
              {data?.status.stage ||
                'Pulling live sales timestamps and active max-price pre-order queues across all Premium & Classic outfit boxes.'}
            </p>
            {data?.status.progress ? (
              <div className="mt-5 w-64">
                <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.max(8, data.status.progress)}%` }}
                  />
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-amber-300">
                  {data.status.progress}% complete
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            {/* Top 3 Fastest Picks Hero */}
            {activeTab === 'rankings' && (
              <TopPicks
                topPicks={topPicks}
                inStockItems={inStockItems}
                zeroPoActiveItems={zeroPoActiveItems}
                activePoOutfit={activePoOutfit}
                onSelectOutfit={setSelectedOutfit}
                onToggleWatch={handleToggleWatch}
                onSetActivePo={handleSetActivePo}
                watchlist={watchlist}
                nowSec={nowSec}
                tierHeading={tierHeadingLabel(tierFilter)}
              />
            )}

            {/* Main View Tabs & Filter Controls */}
            <FilterBar
              activeTab={activeTab}
              onTabChange={setActiveTab}
              rankMode={rankMode}
              onRankModeChange={handleRankModeChange}
              tierFilter={tierFilter}
              onTierFilterChange={(tier) => {
                setTierFilter(tier);
                setSelectedClass('all');
              }}
              search={search}
              onSearchChange={setSearch}
              selectedClass={selectedClass}
              onClassChange={setSelectedClass}
              availableClasses={availableClasses}
              maxPoFilter={maxPoFilter}
              onMaxPoFilterChange={setMaxPoFilter}
              recencyFilter={recencyFilter}
              onRecencyFilterChange={setRecencyFilter}
              watchlistOnly={watchlistOnly}
              onWatchlistOnlyChange={setWatchlistOnly}
              watchlistCount={watchlist.size}
              tierCounts={tierCounts}
              liveSalesCount={data?.recentSales.length ?? 0}
              totalMatching={filteredOutfits.length}
            />

            {/* Active View Content */}
            {activeTab === 'rankings' && (
              <OutfitTable
                outfits={filteredOutfits}
                sortColumn={sortColumn}
                sortDir={sortDir}
                onSortChange={handleSortColumnChange}
                onSelectOutfit={setSelectedOutfit}
                onToggleWatch={handleToggleWatch}
                onSetActivePo={handleSetActivePo}
                watchlist={watchlist}
                activePoId={activePoId}
                nowSec={nowSec}
              />
            )}

            {activeTab === 'classes' && (
              <ClassOverview
                outfits={outfits}
                onSelectOutfit={setSelectedOutfit}
                onFilterByClass={handleFilterByClass}
                nowSec={nowSec}
              />
            )}

            {activeTab === 'feed' && (
              <LiveFeed
                recentEvents={data?.recentSales ?? []}
                outfits={outfits}
                onSelectOutfit={setSelectedOutfit}
                nowSec={nowSec}
              />
            )}
          </>
        )}
      </main>

      {/* Subtle Methodology Footer */}
      <footer className="mt-10 border-t border-white/[0.06] bg-[#080a0f] py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-[11px] text-zinc-500 sm:px-6">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/70" />
            <p className="max-w-3xl leading-relaxed">
              <strong className="text-zinc-300">How Fill ETA works:</strong> In Black Desert Online, max-price Pearl pre-orders fill via random lottery among all max-price buyers (1/(N+1) odds per sale). BDOcRONS tracks live Central Market trade counts &amp; order books every 5 minutes in local SQLite, blending observed rolling 24h/7d sales with recency so you always spot low-competition, fast-moving outfit boxes.
            </p>
          </div>
          <div className="font-mono text-zinc-600">
            Data via Arsha.io Market API · Icons via Pearl Abyss CDN
          </div>
        </div>
      </footer>

      {/* Outfit Deep-Dive Slide-Over Drawer */}
      <OutfitDrawer
        region={region}
        initialOutfit={selectedOutfit}
        onClose={() => setSelectedOutfit(null)}
        onOutfitUpdated={handleOutfitUpdated}
        onToggleWatch={handleToggleWatch}
        onSetActivePo={handleSetActivePo}
        isStarred={selectedOutfit ? watchlist.has(selectedOutfit.id) : false}
        isActivePo={selectedOutfit ? activePoId === selectedOutfit.id : false}
        nowSec={nowSec}
      />
    </div>
  );
}

export default App;
