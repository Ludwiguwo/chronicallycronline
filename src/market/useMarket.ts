import { useEffect, useState } from 'react';
import type { MarketDetail, MarketQuotes, MarketResults } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { validMarket } from './validation';

export function useMarket<T extends MarketDetail | MarketQuotes | MarketResults>(
  region: RegionCode, query: string | null, revision: number,
) {
  const [snapshot, setSnapshot] = useState<{ key: string; data: T }>();
  const key = region + '/' + query;
  const data = snapshot?.key === key ? snapshot.data : undefined;
  useEffect(() => {
    if (!data || data.stale) return;
    const expires = data.fetchedAt + 30 * 60000;
    const expire = () => {
      if (Date.now() >= expires) setSnapshot(old => old?.data === data ?
        { key, data: { ...data, stale: true } } : old);
    };
    const timer = setTimeout(expire, Math.max(0, expires - Date.now()));
    document.addEventListener('visibilitychange', expire);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', expire); };
  }, [data, key]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!query);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    setError('');
    setLoading(true);
    async function load() {
      try {
        const response = await fetch(`/api/market?region=${region}&${query}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok || result?.region !== region) {
          throw new Error(result?.error || 'No regional data returned.');
        }
        if (result.fetchedAt > Date.now() + 300000 || !validMarket(result, region, new URLSearchParams(query!))) {
          throw new Error('Regional response incomplete. Try refreshing.');
        }
        if (!controller.signal.aborted) setSnapshot({ key, data: result });
      } catch (e) {
        if (!controller.signal.aborted) {
          setSnapshot(old => old?.key === key ? { key, data: { ...old.data, stale: true } } : old);
          setError(e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
            ? e.message : 'Market unreachable. Check your connection and retry.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [region, query, revision]);
  return { data, error, loading };
}
