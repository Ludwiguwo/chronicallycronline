import type { CSSProperties } from 'react';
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

export function tierBadgeStyle(tier: OutfitTier): CSSProperties {
  switch (tier) {
    case 'premium':
      return {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent-ink)',
        borderColor: 'var(--accent-border)',
      };
    case 'classic':
      return {
        backgroundColor: 'var(--slate-soft)',
        color: 'var(--slate)',
        borderColor: 'var(--slate-border)',
      };
    case 'awakening':
      return {
        backgroundColor: 'var(--plum-soft)',
        color: 'var(--plum)',
        borderColor: 'var(--plum-border)',
      };
    case 'event':
      return {
        backgroundColor: 'var(--sage-soft)',
        color: 'var(--sage)',
        borderColor: 'var(--sage-border)',
      };
    case 'standard':
      return {
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--ink-2)',
        borderColor: 'var(--border-2)',
      };
    case 'deluxe':
      return {
        backgroundColor: 'var(--crimson-soft)',
        color: 'var(--crimson)',
        borderColor: 'var(--crimson-border)',
      };
  }
}

export function gradeBadgeStyle(grade: SpeedGrade): CSSProperties {
  switch (grade) {
    case 'INSTANT':
      return {
        backgroundColor: 'var(--sage)',
        color: '#FAF9F5',
        borderColor: 'var(--sage)',
      };
    case 'S':
      return {
        backgroundColor: 'var(--sage-soft)',
        color: 'var(--sage)',
        borderColor: 'var(--sage-border)',
      };
    case 'A':
      return {
        backgroundColor: 'var(--slate-soft)',
        color: 'var(--slate)',
        borderColor: 'var(--slate-border)',
      };
    case 'B':
      return {
        backgroundColor: 'var(--ochre-soft)',
        color: 'var(--ochre)',
        borderColor: 'var(--ochre-border)',
      };
    case 'C':
      return {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent-ink)',
        borderColor: 'var(--accent-border)',
      };
    case 'D':
      return {
        backgroundColor: 'var(--crimson-soft)',
        color: 'var(--crimson)',
        borderColor: 'var(--crimson-border)',
      };
    case 'UNKNOWN':
      return {
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--ink-3)',
        borderColor: 'var(--border-1)',
      };
  }
}
