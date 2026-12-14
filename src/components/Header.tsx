import {
  Activity,
  Globe,
  Moon,
  RefreshCw,
  Sun,
  Timer,
} from 'lucide-react';
import {
  REGIONS,
  type RegionCode,
  type RegionSyncStatus,
} from '@shared/types';
import { formatObservedDuration, formatRelativeTime } from '../lib/format';

interface HeaderProps {
  region: RegionCode;
  onRegionChange: (region: RegionCode) => void;
  status: RegionSyncStatus | null;
  onSyncNow: () => void;
  nowSec: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function Header({
  region,
  onRegionChange,
  status,
  onSyncNow,
  nowSec,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const isSyncing = status?.syncing ?? false;
  const nextSyncInSec =
    status?.nextSyncAt && !isSyncing
      ? Math.max(0, status.nextSyncAt - nowSec)
      : null;

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
        borderColor: 'var(--border-1)',
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          {/* Editorial Brand Mark */}
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl font-serif-display text-lg font-semibold"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#FAF9F5',
              }}
            >
              B
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="font-serif-display text-xl font-semibold leading-none"
                  style={{ color: 'var(--ink-1)' }}
                >
                  BDO<span style={{ color: 'var(--accent)' }}>cRONS</span>
                </h1>
                <span
                  className="hidden rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide sm:inline-block"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  Central Market Index
                </span>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-3)' }}>
                Fastest BDO Outfit Box &amp; Pre-Order Velocity
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Live Tracking Status Pill */}
            {status && (
              <div
                className="hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs md:flex"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-1)',
                  color: 'var(--ink-2)',
                }}
                title="BDOcRONS polls the Central Market automatically every 5 minutes and persists snapshots to measure exact rolling 1h/24h/7d outfit sales velocity."
              >
                <Activity className="h-3.5 w-3.5" style={{ color: 'var(--sage)' }} />
                <span>Tracked</span>
                <span
                  className="font-mono font-medium"
                  style={{ color: 'var(--ink-1)' }}
                >
                  {formatObservedDuration(status.observedHours)}
                </span>
                <span style={{ color: 'var(--border-2)' }}>·</span>
                <span
                  className="font-mono font-medium"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  {status.premiumEnrichedCount}/{status.premiumCount} Premium
                </span>
                {status.liveEventsCount > 0 && (
                  <>
                    <span style={{ color: 'var(--border-2)' }}>·</span>
                    <span
                      className="font-mono font-medium"
                      style={{ color: 'var(--sage)' }}
                    >
                      {status.liveEventsCount} live sales
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Region Selector */}
            <div className="relative flex items-center">
              <Globe
                className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                style={{ color: 'var(--accent)' }}
              />
              <select
                aria-label="Select BDO Region"
                value={region}
                onChange={(e) => onRegionChange(e.target.value as RegionCode)}
                className="appearance-none rounded-xl border py-1.5 pl-8 pr-7 text-xs font-medium transition focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-2)',
                  color: 'var(--ink-1)',
                }}
              >
                {REGIONS.map((r) => (
                  <option
                    key={r.code}
                    value={r.code}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-1)',
                    }}
                  >
                    {r.shortLabel} — {r.label}
                  </option>
                ))}
              </select>
              <span
                className="pointer-events-none absolute right-2.5 text-[10px]"
                style={{ color: 'var(--ink-3)' }}
              >
                ▾
              </span>
            </div>

            {/* Theme Toggle (Anthropic Warm Light / Warm Dark) */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={
                theme === 'light'
                  ? 'Switch to warm charcoal dark mode'
                  : 'Switch to warm parchment light mode'
              }
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-2)',
                color: 'var(--ink-2)',
              }}
            >
              {theme === 'light' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition hover:opacity-90 disabled:cursor-wait disabled:opacity-65"
              style={{
                backgroundColor: 'var(--ink-1)',
                color: 'var(--bg-canvas)',
              }}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              {isSyncing ? (
                <span>Syncing {status?.progress ?? 0}%</span>
              ) : (
                <span>Sync Now</span>
              )}
            </button>
          </div>
        </div>

        {/* Minimal Sub-Status Strip */}
        {status && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-[11px]"
            style={{
              borderColor: 'var(--border-1)',
              color: 'var(--ink-3)',
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${isSyncing ? 'animate-pulse' : ''}`}
                style={{
                  backgroundColor: isSyncing
                    ? 'var(--accent)'
                    : status.lastError
                      ? 'var(--crimson)'
                      : 'var(--sage)',
                }}
              />
              {isSyncing ? (
                <span style={{ color: 'var(--accent-ink)' }}>
                  {status.stage || 'Scanning live Central Market...'}
                </span>
              ) : status.lastError ? (
                <span style={{ color: 'var(--crimson)' }}>
                  Sync warning: {status.lastError}
                </span>
              ) : (
                <span>
                  Updated{' '}
                  <strong
                    className="font-mono font-medium"
                    style={{ color: 'var(--ink-1)' }}
                  >
                    {formatRelativeTime(status.lastSyncedAt, nowSec)}
                  </strong>
                  {' · '}
                  {status.totalOutfits.toLocaleString()} outfits indexed (
                  {status.enrichedOutfits} with live pre-order books)
                </span>
              )}
            </div>

            {isSyncing ? (
              <div
                className="h-1.5 w-44 overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-recessed)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(8, status.progress)}%`,
                    backgroundColor: 'var(--accent)',
                  }}
                />
              </div>
            ) : (
              nextSyncInSec !== null && (
                <div className="flex items-center gap-1.5 font-mono">
                  <Timer className="h-3 w-3" />
                  <span>
                    Next auto-poll in {Math.floor(nextSyncInSec / 60)}:
                    {String(nextSyncInSec % 60).padStart(2, '0')}
                  </span>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </header>
  );
}
