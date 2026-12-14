import type { OutfitTier, SpeedGrade } from '@shared/types';

export function formatSilver(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}${Math.round(abs).toLocaleString()}`;
}

export function formatEta(
  days: number | null | undefined,
  inStock = false,
): string {
  if (inStock) return 'IN STOCK';
  if (days === null || days === undefined || !Number.isFinite(days)) return '—';
  if (days <= 0) return 'INSTANT';
  if (days < 1 / 24) {
    const mins = Math.max(1, Math.round(days * 24 * 60));
    return `~${mins}m`;
  }
  if (days < 1) {
    const hrs = Math.max(1, Math.round(days * 24));
    return `~${hrs}h`;
  }
  if (days < 10) {
    return `~${days.toFixed(1)}d`;
  }
  if (days <= 90) {
    return `~${Math.round(days)}d`;
  }
  return '>90d';
}

export function formatRelativeTime(
  unixSec: number | null | undefined,
  nowSec = Math.floor(Date.now() / 1000),
): string {
  if (!unixSec || unixSec <= 0) return 'Unknown';
  const diff = Math.max(0, nowSec - unixSec);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) {
    const hrs = Math.floor(diff / 3600);
    const mins = Math.floor((diff % 3600) / 60);
    return mins > 0 && hrs < 6 ? `${hrs}h ${mins}m ago` : `${hrs}h ago`;
  }
  const days = Math.floor(diff / 86400);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function formatObservedDuration(hours: number): string {
  if (hours <= 0.02) return 'Just started';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(hours / 24);
  const h = Math.round(hours - d * 24);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}

export function formatPct(prob: number | null | undefined): string {
  if (prob === null || prob === undefined || !Number.isFinite(prob)) return '—';
  const pct = prob * 100;
  if (pct >= 99.9) return '100%';
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 0.1) return `${pct.toFixed(1)}%`;
  return '<0.1%';
}

export function tierLabel(tier: OutfitTier): string {
  switch (tier) {
    case 'premium':
      return 'Premium';
    case 'classic':
      return 'Classic';
    case 'awakening':
      return 'Awakening';
    case 'standard':
      return 'Standard';
    case 'event':
      return 'Event / Box';
    case 'deluxe':
      return 'Deluxe';
  }
}

export function tierBadgeClasses(tier: OutfitTier): string {
  switch (tier) {
    case 'premium':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'classic':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'awakening':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
    case 'event':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'standard':
      return 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';
    case 'deluxe':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
}

export function gradeBadgeClasses(grade: SpeedGrade): string {
  switch (grade) {
    case 'INSTANT':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.25)]';
    case 'S':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'A':
      return 'bg-teal-500/15 text-teal-300 border-teal-500/35';
    case 'B':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case 'C':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
    case 'D':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    case 'UNKNOWN':
      return 'bg-zinc-800/80 text-zinc-400 border-zinc-700';
  }
}
