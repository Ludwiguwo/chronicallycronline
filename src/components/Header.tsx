import {
  Activity,
  Flame,
  Globe,
  RefreshCw,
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
}

export function Header({
  region,
  onRegionChange,
  status,
  onSyncNow,
  nowSec,
}: HeaderProps) {
  const isSyncing = status?.syncing ?? false;
  const nextSyncInSec =
    status?.nextSyncAt && !isSyncing
      ? Math.max(0, status.nextSyncAt - nowSec)
      : null;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#090b10]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
              <Flame className="h-5 w-5 text-zinc-950" strokeWidth={2.4} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">
                  BDO<span className="text-amber-400">cRONS</span>
                </h1>
                <span className="hidden rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300 sm:inline-block">
                  Live Market
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Fastest Outfit Box &amp; Pre-Order Speed Tracker
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Live Tracking Pill */}
            {status && (
              <div
                className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 md:flex"
                title="BDOcRONS continuously polls the Central Market every 5 minutes and stores local SQLite snapshots to measure exact rolling 1h/24h/7d outfit sales velocity."
              >
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-zinc-400">Tracked:</span>
                <span className="font-mono font-medium text-zinc-100">
                  {formatObservedDuration(status.observedHours)}
                </span>
                <span className="text-zinc-600">·</span>
                <span className="font-mono text-amber-300">
                  {status.premiumEnrichedCount}/{status.premiumCount} Premium
                </span>
                {status.liveEventsCount > 0 && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="font-mono text-emerald-400">
                      {status.liveEventsCount} live sales
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Region Selector */}
            <div className="relative flex items-center">
              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-amber-400" />
              <select
                aria-label="Select BDO Region"
                value={region}
                onChange={(e) => onRegionChange(e.target.value as RegionCode)}
                className="appearance-none rounded-lg border border-white/10 bg-[#121621] py-1.5 pl-8 pr-7 text-xs font-semibold text-zinc-100 transition hover:border-amber-500/40 focus:border-amber-500 focus:outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code} className="bg-[#121621]">
                    {r.shortLabel} — {r.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2 text-[10px] text-zinc-400">
                ▾
              </span>
            </div>

            {/* Sync Status / Refresh */}
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-amber-400' : ''}`}
              />
              {isSyncing ? (
                <span>Syncing {status?.progress ?? 0}%</span>
              ) : (
                <span>Sync Now</span>
              )}
            </button>
          </div>
        </div>

        {/* Sub-status bar when syncing or showing sync timestamp */}
        {status && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] py-2 text-[11px] text-zinc-400">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  isSyncing
                    ? 'animate-pulse bg-amber-400'
                    : status.lastError
                      ? 'bg-rose-400'
                      : 'bg-emerald-400'
                }`}
              />
              {isSyncing ? (
                <span className="text-amber-300">
                  {status.stage || 'Scanning live Central Market...'}
                </span>
              ) : status.lastError ? (
                <span className="text-rose-300">
                  Last sync warning: {status.lastError}
                </span>
              ) : (
                <span>
                  Last synced{' '}
                  <strong className="font-mono text-zinc-200">
                    {formatRelativeTime(status.lastSyncedAt, nowSec)}
                  </strong>
                  {' · '}
                  {status.totalOutfits.toLocaleString()} outfits indexed (
                  {status.enrichedOutfits} with live order books)
                </span>
              )}
            </div>

            {isSyncing ? (
              <div className="h-1.5 w-44 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(6, status.progress)}%` }}
                />
              </div>
            ) : (
              nextSyncInSec !== null && (
                <div className="flex items-center gap-1.5 font-mono text-zinc-500">
                  <Timer className="h-3 w-3" />
                  <span>
                    Auto-poll in {Math.floor(nextSyncInSec / 60)}:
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
