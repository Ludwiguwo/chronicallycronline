import { useEffect, useRef, useState } from 'react';
import { WATCH_LIMIT } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { itemFor } from './catalog';
import { marketSupply, mergeQuotes, supplyQuotes } from './supplyQuotes';
import type { Supply, SupplyPricing } from './supplyTypes';

type Update = (edit: (lines: Supply[]) => Supply[]) => void;

async function batch(region: RegionCode, keys: string[], signal: AbortSignal) {
  const ids = keys.map(key => itemFor(key)!.marketId).join(',');
  try {
    const response = await fetch('/api/market?region=' + region + '&ids=' + ids, { signal });
    if (response.ok) return supplyQuotes(await response.json(), region, keys, Date.now());
  } catch { /* Offline sessions can be recorded with a partial receipt. */ }
  return new Map<string, never>();
}

export function useSupplyPricing(
  region: RegionCode, lines: Supply[], update: Update, editing = false,
): SupplyPricing {
  const [loading, setLoading] = useState(false);
  const [request, requestPrices] = useState<{ line?: Supply } | null>(null);
  const [unavailable, setUnavailable] = useState<Supply>();
  const current = useRef({ lines, update });
  current.current = { lines, update };
  const completed = useRef<typeof request>(null);
  // Opening history must never silently fill in or replace a stored price.
  const tried = useRef(new Set(editing ? lines.map(s => s.key) : []));
  const eligible = lines.filter(marketSupply);
  const missing = eligible.filter(s => s.unit === null);
  const key = eligible.map(s => s.key + (s.unit === null ? '?' : '')).join(',');
  useEffect(() => {
    const explicit = request !== completed.current ? request : null;
    const target = explicit?.line;
    const selected = current.current.lines.filter(marketSupply);
    const pending = selected.filter(s => s.unit === null);
    const seen = tried.current;
    for (const id of seen) if (!pending.some(s => s.key === id)) seen.delete(id);
    const requested = explicit && !target ? selected : pending.filter(s => !seen.has(s.key) && s.key !== target?.key);
    if (target) requested.push(target);
    if (!requested.length) {
      completed.current = request;
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const keys = requested.map(s => s.key);
    const tasks = [];
    while (keys.length) tasks.push(batch(region, keys.splice(0, WATCH_LIMIT), controller.signal));
    setLoading(true);
    function finish(quotes: ReturnType<typeof supplyQuotes>) {
      completed.current = request;
      setUnavailable(target && !quotes.has(target.key) ? target : undefined);
      for (const line of requested) seen.add(line.key);
      current.current.update(existing => mergeQuotes(existing, requested, quotes, target?.key));
      setLoading(false);
    }
    const timer = window.setTimeout(() => {
      controller.abort();
      finish(new Map());
    }, 10_000);
    Promise.all(tasks).then(results => {
      if (!controller.signal.aborted) finish(new Map(results.flatMap(result => [...result])));
    }).finally(() => window.clearTimeout(timer));
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [key, region, request]);

  function reset(key: string) {
    const item = itemFor(key);
    if (!item) return;
    if (item.marketId) {
      // Keep the current value until a replacement is actually available.
      const line = lines.find(s => s.key === key);
      if (line) requestPrices({ line });
    } else if (item.vendor !== undefined) {
      update(existing => existing.map(s => s.key !== key ? s : {
        ...s, unit: item.vendor!, checkedAt: undefined, source: 'vendor',
      }));
    }
  }
  const failed = unavailable && lines.some(s => s.key === unavailable.key &&
    s.source === unavailable.source && s.unit === unavailable.unit);
  const busy = loading || missing.some(s => !tried.current.has(s.key));
  return {
    loading: busy, refresh: () => requestPrices({}), reset, region,
    error: busy ? undefined : missing.length ? 'Missing market prices. Retry or enter a cost.'
      : failed ? 'No quote for ' + unavailable.name + '. Kept the existing price.' : undefined,
  };
}
