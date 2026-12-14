import { useState } from 'react';
import type { OutfitTier } from '@shared/types';

interface OutfitIconProps {
  iconUrl: string;
  name: string;
  tier: OutfitTier;
  size?: 'sm' | 'md' | 'lg';
}

const BORDER_VAR_BY_TIER: Record<OutfitTier, string> = {
  premium: 'var(--accent-border)',
  classic: 'var(--slate-border)',
  awakening: 'var(--plum-border)',
  event: 'var(--sage-border)',
  standard: 'var(--border-2)',
  deluxe: 'var(--crimson-border)',
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-lg text-[10px]',
  md: 'h-10 w-10 rounded-xl text-xs',
  lg: 'h-12 w-12 rounded-xl text-sm',
};

export function OutfitIcon({
  iconUrl,
  name,
  tier,
  size = 'md',
}: OutfitIconProps) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .replace(/^\[[^\]]+\]\s*/, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      style={{
        borderColor: BORDER_VAR_BY_TIER[tier],
        backgroundColor: 'var(--bg-subtle)',
      }}
      className={`relative shrink-0 overflow-hidden border ${SIZE_CLASSES[size]} flex items-center justify-center`}
    >
      {!failed ? (
        <img
          src={iconUrl}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          className="font-serif-display font-semibold"
          style={{ color: 'var(--accent-ink)' }}
        >
          {initials || 'BD'}
        </span>
      )}
    </div>
  );
}
