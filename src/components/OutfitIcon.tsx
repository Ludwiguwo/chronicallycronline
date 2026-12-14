import { useState } from 'react';
import type { OutfitTier } from '@shared/types';

interface OutfitIconProps {
  iconUrl: string;
  name: string;
  tier: OutfitTier;
  size?: 'sm' | 'md' | 'lg';
}

const BORDER_BY_TIER: Record<OutfitTier, string> = {
  premium: 'border-amber-500/45 bg-amber-950/30',
  classic: 'border-sky-500/40 bg-sky-950/30',
  awakening: 'border-violet-500/40 bg-violet-950/30',
  event: 'border-emerald-500/40 bg-emerald-950/30',
  standard: 'border-zinc-600/45 bg-zinc-900',
  deluxe: 'border-rose-500/45 bg-rose-950/30',
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-md text-[10px]',
  md: 'h-10 w-10 rounded-lg text-xs',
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
      className={`relative shrink-0 overflow-hidden border ${BORDER_BY_TIER[tier]} ${SIZE_CLASSES[size]} flex items-center justify-center`}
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
        <span className="font-mono font-bold text-amber-300/80">
          {initials || 'BD'}
        </span>
      )}
    </div>
  );
}
