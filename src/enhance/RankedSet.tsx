import { useEffect, useMemo, useState } from 'react';
import type { OutfitsResponse, RegionCode } from '../../shared/types';
import { fetchOutfits } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { ItemIcon } from '../components/ItemIcon';
import { rankedSet } from './offer';
import { Art, number, silver } from './shared';
import type { Extraction } from './model';

export function useRankedSet(region: RegionCode, stones?: number) {
  const [data, setData] = useState<OutfitsResponse | null>();
  const [retry, refresh] = useState(0);
  const enabled = !!stones;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setData(null);
    }, 12000);
    setData(undefined);
    fetchOutfits(region, controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) setData(null); })
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [enabled, region, retry]);

  const quote = useMemo(() => data && stones ? rankedSet(data, region, stones) : null, [data, region, stones]);
  return { quote, loading: enabled && data === undefined, retry: () => refresh(n => n + 1) };
}

export function Quote({ p, region, source, boxes }: {
  p: Extraction; region: RegionCode; source: string; boxes: number;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const aged = p.checked && (now - p.checked > 30 * 60_000 || p.checked > now + 300_000);
  const availability = p.stock === undefined ? 'Stock at this price unknown'
    : !p.stock ? 'Preorder estimate'
    : number(p.stock) + ' listed' + (boxes > p.stock ? ' / preorder ' + number(boxes - p.stock) : '');
  const localIcon = [21629, 21630, 617426, 617427].includes(p.id ?? 0);
  return <div className="enh-proposal">
    {p.id && (localIcon ? <Art file={p.id}/> : <ItemIcon id={p.id} eager/>)}
    <div>
      <strong>{p.name || 'Outfit quote'}</strong>
      <p className="note">{silver(p.price)} silver{p.confirmed !== false && ' / ' + number(p.stones) + ' Crons'}</p>
      <p className="note">{region.toUpperCase()} / {source} / {availability}</p>
      <p className="note">
        {(p.stale || aged) && <span className="gold">Stale quote / </span>}
        {p.stale && !aged ? 'Refresh the source' : p.checked ? <time dateTime={new Date(p.checked).toISOString()} title={new Date(p.checked).toLocaleString()}>
          Checked {formatRelativeTime(p.checked / 1000, now / 1000).toLowerCase()}
        </time> : 'Quote time unknown'}
      </p>
    </div>
  </div>;
}
