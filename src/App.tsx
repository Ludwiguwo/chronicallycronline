import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Moon, Sun } from 'lucide-react';
import {
  REGIONS,
  VALID_REGIONS,
  type OutfitMetrics,
  type OutfitsResponse,
  type RegionCode,
} from '@shared/types';
import { fetchOutfits, triggerSync } from './lib/api';
import { formatRelativeTime } from './lib/format';
import { HeroOutfit, type BuyStrategy } from './components/HeroOutfit';
import { OutfitLedger, type SimpleTier } from './components/OutfitLedger';
import { MethodGuide } from './components/MethodGuide';

const STORAGE_REGION_KEY = 'bdocrons:region';
const STORAGE_THEME_KEY = 'chronicallycronline:theme';

const PRIMARY_REGIONS: RegionCode[] = ['eu', 'na', 'sea', 'kr'];

function loadInitialRegion(): RegionCode {
  try {
    const saved = localStorage.getItem(STORAGE_REGION_KEY);
    if (saved && VALID_REGIONS.has(saved)) return saved as RegionCode;
  } catch {
    // ignore
  }
  return 'eu';
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  // Default to authentic BDO Obsidian & Burnished Gold dark palette
  return 'dark';
}

export function App() {
  const [region, setRegion] = useState<RegionCode>(loadInitialRegion);
  const [theme, setTheme] = useState<'dark' | 'light'>(loadInitialTheme);
  const [strategy, setStrategy] = useState<BuyStrategy>('long');
  const [data, setData] = useState<OutfitsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const [tier, setTier] = useState<SimpleTier>('premium');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REGION_KEY, region);
    } catch {
      // ignore
    }
  }, [region]);

  const loadData = useCallback(async (target: RegionCode, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetchOutfits(target);
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach market server',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    void loadData(region, false);
  }, [region, loadData]);

  useEffect(() => {
    const isSyncing = data?.status.syncing ?? false;
    const isEmpty = !data || data.outfits.length === 0;
    const intervalMs = isSyncing || isEmpty ? 1500 : 60_000;
    const id = setInterval(() => {
      void loadData(region, true);
    }, intervalMs);
    return () => clearInterval(id);
  }, [region, data?.status.syncing, data?.outfits.length, loadData]);

  const handleCopy = useCallback((outfit: OutfitMetrics) => {
    void navigator.clipboard.writeText(outfit.name);
    setCopiedId(outfit.id);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
  }, []);

  const handleOutfitUpdated = useCallback((updated: OutfitMetrics) => {
    setData((prev) => {
      if (!prev || prev.region !== updated.region) return prev;
      return {
        ...prev,
        outfits: prev.outfits.map((o) => (o.id === updated.id ? updated : o)),
      };
    });
  }, []);

  const handleRefresh = async () => {
    try {
      await triggerSync(region);
      await loadData(region, true);
    } catch {
      // ignore
    }
  };

  const regionShortLabel =
    REGIONS.find((r) => r.code === region)?.shortLabel ?? region.toUpperCase();

  // Rank outfits according to the selected strategy (Long-Term Middle-Way vs Short-Term Buy)
  const rankedOutfits = useMemo(() => {
    const all = data?.outfits ?? [];
    const byTier = all.filter((o) => {
      if (tier === 'premium') return o.outfitTier === 'premium';
      if (tier === 'classic') {
        return o.outfitTier === 'classic' || o.outfitTier === 'event';
      }
      return o.outfitTier !== 'deluxe';
    });

    return [...byTier].sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;

      const scoreA =
        strategy === 'short'
          ? (a.shortTermFillDays ?? a.expectedFillDays)
          : (a.reliableFillDays ?? a.expectedFillDays);
      const scoreB =
        strategy === 'short'
          ? (b.shortTermFillDays ?? b.expectedFillDays)
          : (b.reliableFillDays ?? b.expectedFillDays);

      if (scoreA === null && scoreB === null) {
        return b.totalTrades - a.totalTrades;
      }
      if (scoreA === null) return 1;
      if (scoreB === null) return -1;
      const diff = scoreA - scoreB;
      if (Math.abs(diff) > 0.01) return diff;
      return strategy === 'short'
        ? b.trades24h - a.trades24h
        : b.totalTrades - a.totalTrades;
    });
  }, [data?.outfits, tier, strategy]);

  const winner = rankedOutfits[0] ?? null;

  const ledgerOutfits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return rankedOutfits.slice(1);
    }
    return rankedOutfits.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.className.toLowerCase().includes(q),
    );
  }, [rankedOutfits, search]);

  const isInitialSync =
    (loading && !data) ||
    (data && data.outfits.length === 0 && data.status.syncing);

  const otherRegions = REGIONS.filter((r) => !PRIMARY_REGIONS.includes(r.code));
  const isOtherRegion = !PRIMARY_REGIONS.includes(region);

  return (
    <div className="bdo-texture flex min-h-screen flex-col">
      {/* Minimal Single-Line Masthead */}
      <header className="border-b" style={{ borderColor: 'var(--border-1)' }}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span
              className="font-serif-display text-lg font-semibold tracking-tight"
              style={{ color: 'var(--ink-1)' }}
            >
              Chronically
              <span
                className="italic font-normal"
                style={{ color: 'var(--accent)' }}
              >
                Cronline
              </span>
            </span>
            {data?.status && (
              <button
                type="button"
                onClick={() => void handleRefresh()}
                title="Click to refresh market data"
                className="hidden cursor-pointer font-mono text-[11px] transition hover:underline sm:inline-block"
                style={{ color: 'var(--ink-3)' }}
              >
                {data.status.syncing
                  ? `syncing ${data.status.progress}%...`
                  : `synced ${formatRelativeTime(data.status.lastSyncedAt, nowSec)}`}
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <a
              href="#guide"
              className="hidden font-mono text-[11px] transition hover:underline sm:inline-block"
              style={{ color: 'var(--ink-3)' }}
            >
              Guide ↓
            </a>

            <nav
              aria-label="Server region"
              className="flex items-center gap-2.5 font-mono text-xs"
            >
              {PRIMARY_REGIONS.map((code) => {
                const active = region === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setRegion(code)}
                    className="cursor-pointer uppercase transition"
                    style={{
                      color: active ? 'var(--accent-ink)' : 'var(--ink-3)',
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    {code}
                  </button>
                );
              })}

              <select
                aria-label="More BDO regions"
                value={isOtherRegion ? region : ''}
                onChange={(e) => {
                  if (e.target.value) setRegion(e.target.value as RegionCode);
                }}
                className="cursor-pointer bg-transparent font-mono text-xs focus:outline-none"
                style={{
                  color: isOtherRegion ? 'var(--accent-ink)' : 'var(--ink-3)',
                  fontWeight: isOtherRegion ? 600 : 400,
                }}
              >
                <option
                  value=""
                  disabled
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-3)',
                  }}
                >
                  More ▾
                </option>
                {otherRegions.map((r) => (
                  <option
                    key={r.code}
                    value={r.code}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-1)',
                    }}
                  >
                    {r.shortLabel}
                  </option>
                ))}
              </select>
            </nav>

            <button
              type="button"
              onClick={() =>
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
              }
              title={
                theme === 'dark'
                  ? 'Switch to parchment light theme'
                  : 'Switch to BDO obsidian dark theme'
              }
              aria-label="Toggle color theme"
              className="cursor-pointer rounded-full p-1.5 transition hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--ink-3)' }}
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 sm:px-8">
        {error && (
          <div
            className="mt-6 border-l-2 pl-3 text-xs"
            style={{
              borderColor: 'var(--spirit)',
              color: 'var(--spirit)',
            }}
          >
            {error}
          </div>
        )}

        {isInitialSync ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <Loader2
              className="h-6 w-6 animate-spin"
              style={{ color: 'var(--accent)' }}
            />
            <p
              className="font-serif-display mt-4 text-xl"
              style={{ color: 'var(--ink-1)' }}
            >
              Scanning {regionShortLabel} Central Market...
            </p>
            <p
              className="mt-1 font-mono text-xs"
              style={{ color: 'var(--ink-3)' }}
            >
              {data?.status.stage || 'Fetching live pre-order queues'}
            </p>
          </div>
        ) : (
          <>
            {winner && (
              <HeroOutfit
                outfit={winner}
                strategy={strategy}
                onStrategyChange={setStrategy}
                regionLabel={regionShortLabel}
                copied={copiedId === winner.id}
                onCopy={() => handleCopy(winner)}
                nowSec={nowSec}
              />
            )}

            <OutfitLedger
              region={region}
              outfits={ledgerOutfits}
              strategy={strategy}
              tier={tier}
              onTierChange={setTier}
              search={search}
              onSearchChange={setSearch}
              copiedId={copiedId}
              onCopy={handleCopy}
              onOutfitUpdated={handleOutfitUpdated}
              nowSec={nowSec}
              startRank={search.trim() ? 1 : 2}
            />

            <MethodGuide />
          </>
        )}
      </main>

      {/* Quiet Single-Line Footer */}
      <footer className="border-t py-5" style={{ borderColor: 'var(--border-1)' }}>
        <div
          className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 font-mono text-[11px] sm:px-8"
          style={{ color: 'var(--ink-3)' }}
        >
          <span>
            Live Central Market data via Arsha.io · Icons via Pearl Abyss CDN
          </span>
          <span>Auto-polled every 5m</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
