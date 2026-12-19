import { useEffect, useState } from 'react';
import type { Pool } from '../../shared/pool';
import type { DropPrices } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { readPool } from './poolClient';
import { snapshot, type Prices, type Source } from './forecast';
import { ballEnds, dellusEnds } from './dropBuffs';

// Reconcile an open plan at an event cutoff and after background suspension.
export function useEventWindow() {
  const [now, update] = useState(Date.now);
  useEffect(() => {
    const deadline = [dellusEnds, ballEnds].find(t => t > now);
    if (!deadline) return;
    const check = () => update(Date.now());
    const timer = setTimeout(check, Math.min(2_000_000_000, Math.max(0, deadline - Date.now())));
    document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, [now]);
  return now;
}

export function usePool(region: RegionCode, source: Source) {
  const [pool, setPool] = useState<Pool | null>();
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (source !== 'Community') return;
    const controller = new AbortController();
    setPool(undefined);
    const stop = setTimeout(() => { controller.abort(); setPool(null); }, 10000);
    readPool(region, controller.signal).then(p => { if (!controller.signal.aborted) setPool(p); })
      .catch(() => { if (!controller.signal.aborted) setPool(null); }).finally(() => clearTimeout(stop));
    return () => { controller.abort(); clearTimeout(stop); };
  }, [source, region, revision]);
  return { pool: pool && pool.region !== region ? undefined : pool, retry };
}

export function useDropPrices(region: RegionCode) {
  const [prices, update] = useState<Prices>();
  const [revision, retry] = useState(0);
  const [loading, pending] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    pending(true);
    const timeout = setTimeout(() => { controller.abort(); update(undefined); pending(false); }, 12000);
    fetch('/api/market?region=' + region + '&grind=prices', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const result: DropPrices = await response.json();
        if (result?.region !== region || !Number.isSafeInteger(result.fetchedAt) || result.fetchedAt <= 0 ||
          result.fetchedAt > Date.now() + 300_000 || typeof result.stale !== 'boolean' ||
          !Array.isArray(result.prices) || !result.prices.length || result.prices.some(pair =>
            !Array.isArray(pair) || pair.length !== 2 || !pair.every(n => Number.isSafeInteger(n) && n > 0))) throw new Error();
        if (!controller.signal.aborted) update({ ...result, prices: new Map(result.prices) });
      }).catch(() => { if (!controller.signal.aborted) update(undefined); })
      .finally(() => { clearTimeout(timeout); if (!controller.signal.aborted) pending(false); });
    return () => { controller.abort(); clearTimeout(timeout); };
  }, [region, revision]);
  return { prices: prices?.region === region ? prices : snapshot(region), loading, refresh: () => retry(n => n + 1) };
}
