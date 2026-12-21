import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, RefreshCw, Search, X } from 'lucide-react';
import { REGIONS, type OutfitMetrics, type OutfitsResponse } from '../../shared/types';
import { fetchOutfits, triggerSync } from '../lib/api';
import type { ToolProps } from '../lib/tools';
import { formatEta, formatObservedDuration, formatRelativeTime, formatSilver } from '../lib/format';
import { outfitQuote } from '../market/outfit';
import { type BuyStrategy } from './HeroOutfit';
import { OutfitLedger, type SimpleTier } from './OutfitLedger';
import { ItemIcon } from './ItemIcon';
import { ToolArt } from './ToolArt';
import { FillChance } from './OrbitalDial';
import { validOutfitData } from './OutfitDetail';
import './outfits.css';

export default function Outfits({ region, params }: ToolProps) {
  const [recent, setRecent] = useState(params.get('view') === 'sales');
  const [strategy, setStrategy] = useState<BuyStrategy>(params.get('strategy') === 'short' ? 'short' : 'long');
  const [data, setData] = useState<OutfitsResponse>();
  const [error, setError] = useState('');
  const searchField = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const tierParam = params.get('tier');
  const [tier, setTier] = useState<SimpleTier>(tierParam === 'premium' || tierParam === 'classic' || tierParam === 'all'
    ? tierParam : params.has('q') ? 'all' : 'premium');
  const [search, setSearch] = useState(params.get('q') || '');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [manualCopy, setManualCopy] = useState('');
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (location.hash.split('?')[0] !== '#/outfits') return;
    const filters = new URLSearchParams();
    if (recent) filters.set('view', 'sales');
    if (strategy === 'short') filters.set('strategy', strategy);
    if (search) filters.set('q', search);
    if (tier !== 'premium' || search) filters.set('tier', tier);
    history.replaceState(history.state, '', '#/outfits' + (filters.size ? '?' + filters : ''));
  }, [recent, strategy, search, tier]);

  useEffect(() => {
    const interval = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 15_000);
    return () => { clearInterval(interval); clearTimeout(copyTimer.current); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timeout: number;
    const poll = async (manual: boolean) => {
      let delay = 60_000;
      try {
        if (manual) { setRefreshing(true); await triggerSync(region); }
        const result = await fetchOutfits(region, controller.signal);
        if (controller.signal.aborted) return;
        if (!validOutfitData(result, region)) throw Error();
        setData(result);
        setError('');
        if (result.status.syncing && !result.status.lastError) delay = result.outfits.length ? 8000 : 2500;
      } catch {
        if (!controller.signal.aborted) setError('Cannot reach the outfit service. Check your connection and retry.');
      } finally {
        if (!controller.signal.aborted) {
          setRefreshing(false);
          timeout = window.setTimeout(() => void poll(false), delay);
        }
      }
    };
    void poll(refresh > 0);
    return () => { controller.abort(); clearTimeout(timeout); };
  }, [region, refresh]);

  const handleCopy = useCallback(async (outfit: OutfitMetrics) => {
    try {
      await navigator.clipboard.writeText(outfit.name);
      setManualCopy('');
      setCopiedId(outfit.id);
      clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch { setManualCopy(outfit.name); }
  }, []);

  const handleOutfitUpdated = useCallback((updated: OutfitMetrics) => {
    setData(prev => !prev || prev.region !== updated.region ? prev : {
      ...prev, outfits: prev.outfits.map(o => o.id === updated.id ? updated : o),
    });
  }, []);

  const regionShortLabel = REGIONS.find(r => r.code === region)!.shortLabel;
  const rankedOutfits = useMemo(() => {
    const all = data?.outfits ?? [];
    const byTier = all.filter((o) => {
      if (tier === 'premium') return o.outfitTier === 'premium';
      if (tier === 'classic') {
        return o.outfitTier === 'classic' || o.outfitTier === 'event';
      }
      return true;
    });

    return [...byTier].sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;

      const scoreA =
        strategy === 'short'
          ? (a.shortTermFillDays ?? a.expectedFillDays)
          : (a.reliableFillDays ?? a.expectedFillDays);
      const scoreB =
        strategy === 'short'
          ? (b.shortTermFillDays ?? b.expectedFillDays)
          : (b.reliableFillDays ?? b.expectedFillDays);

      if (scoreA === null && scoreB === null) {
        return b.totalTrades - a.totalTrades;
      }
      if (scoreA === null) return 1;
      if (scoreB === null) return -1;
      const diff = scoreA - scoreB;
      if (Math.abs(diff) > 0.01) return diff;
      return strategy === 'short'
        ? b.trades24h - a.trades24h
        : b.totalTrades - a.totalTrades;
    });
  }, [data?.outfits, tier, strategy]);

  const winner = rankedOutfits[0] ?? null;

  const ledgerOutfits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return rankedOutfits;
    }
    return rankedOutfits.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.className.toLowerCase().includes(q),
    );
  }, [rankedOutfits, search]);

  const status = data?.status;
  const stale = status?.lastSyncedAt && nowSec - status.lastSyncedAt > 1800;
  const topPick = ledgerOutfits[0] ?? null;
  const isShort = strategy === 'short';
  const topQuote = topPick ? outfitQuote(topPick, !!(stale || status?.lastError || error)) : null;
  const topWait = topPick ? (isShort ? topPick.shortTermFillDays : topPick.expectedFillDays) : null;
  const topProb = topPick ? (isShort ? topPick.shortTermFillProb24h : topPick.fillProb3d) : null;
  const topObserved = topPick ? (topPick.observedHours < 24 ? formatObservedDuration(topPick.observedHours) : '24h') : '24h';

  return <div className="outfits stack" data-strategy={strategy}>
    <div className="outfit-sync between">
      <div className="switcher" role="group" aria-label="Outfit activity">
        <button aria-pressed={!recent} onClick={() => setRecent(false)}>Preorders</button>
        <button aria-pressed={recent} onClick={() => setRecent(true)}>Recent sales</button>
      </div>
      <div className="note" role="status">
        {regionShortLabel} · {status?.syncing && !status.lastError
          ? (status.stage || 'Checking orders') + ' ' + status.progress + '%'
          : status?.lastSyncedAt ? 'Updated ' + formatRelativeTime(status.lastSyncedAt, nowSec).toLowerCase()
          : data || error ? 'Awaiting first sync' : 'Loading outfit boxes...'}
        {data && <span> / {status?.enrichedOutfits} / {status?.totalOutfits} books checked</span>}
      </div>
      <button className="btn small" disabled={refreshing || (status?.syncing && !status.lastError && !error)}
        onClick={() => setRefresh(n => n + 1)}><RefreshCw size={15}/> {refreshing ? 'Checking' : 'Refresh'}</button>
    </div>
    {(error || status?.lastError || stale) && <p role="alert" className="negative">
      {error || (status?.lastError ? 'Regional sync failed. Retry with Refresh.' : 'Regional sync is delayed.')}
      {winner && ' Showing the last available results.'}
    </p>}
    {manualCopy && <label className="field">Clipboard unavailable. Select and copy the name.
      <input autoFocus readOnly value={manualCopy} onFocus={e => e.currentTarget.select()}/>
    </label>}
    {!!data?.outfits.length && !recent && topPick && topQuote && <section className="outfit-pick" aria-label="Top ranked outfit box">
      <div className="outfit-pick-item">
        <ItemIcon id={topPick.id} size={40} eager/>
        <div>
          <strong>{topPick.name}</strong>
          <span className="note">#1 {isShort ? 'Quick (24h)' : 'Steady (3d)'} · {topPick.maxPriceBuyers ?? '?'} bids · {topPick.trades24h} sold / {topObserved}</span>
        </div>
      </div>
      <div className="outfit-pick-metrics">
        <div>
          <span className="note">{topQuote.priceLabel}</span>
          <strong>{formatSilver(topPick.effectiveBidPrice)}</strong>
          <small>{topQuote.stones ? topQuote.stones + ' Crons' : 'Check pieces'}</small>
        </div>
        <div>
          <span className="note">Est. wait</span>
          <strong className={topPick.inStock ? 'positive' : undefined}>{formatEta(topWait, topPick.inStock)}</strong>
          {!topPick.inStock && <FillChance probability={topProb} horizon={isShort ? '24h' : '3d'}/>}
        </div>
      </div>
      <div className="outfit-pick-actions">
        <button type="button" className="btn primary" onClick={() => handleCopy(topPick)}>
          {copiedId === topPick.id ? <><Check size={16}/>Copied</> : <><Copy size={16}/>Copy name</>}
        </button>
        <a className="btn" href={topQuote.href}>
          <ToolArt id="crons" className="tool-art"/>Crons
        </a>
      </div>
    </section>}
    {!!data?.outfits.length && !recent && <div className="outfit-filters">
      <div className="switcher" role="group" aria-label="Buy strategy">
        <button aria-pressed={strategy === 'long'} onClick={() => setStrategy('long')}>Steady / 3 days</button>
        <button aria-pressed={strategy === 'short'} onClick={() => setStrategy('short')}>Quick / 24h</button>
      </div>
      <select aria-label="Outfit tier" value={tier} onChange={e => setTier(e.target.value as SimpleTier)}>
        <option value="premium">Premium</option><option value="classic">Classic</option><option value="all">All Sets</option>
      </select>
      <div className="outfit-search">
        <Search size={16}/>
        <input ref={searchField} value={search} onChange={e => setSearch(e.target.value)}
          aria-label="Filter by class or outfit" placeholder="Class or outfit"
          onKeyDown={e => { if (e.key === 'Escape') setSearch(''); }}/>
        {search && <button className="icon-btn" aria-label="Clear filter"
          onClick={() => { setSearch(''); searchField.current?.focus(); }}><X size={16}/></button>}
      </div>
    </div>}
    {data && data.outfits.length > 0 && <>
      {!recent ? <>
        <p className="note">{strategy === 'short' ? 'Quick favors recent sales and short queues.'
          : 'Steady ranks by lifetime sales and a 12-bid cushion. Wait and odds use current bids.'}
          {ledgerOutfits[0] && ledgerOutfits[0].observedHours < 24 && <span className="gold"> Limited data ({formatObservedDuration(ledgerOutfits[0].observedHours)}).</span>}
          {' '}Select a box for orders and history.</p>
        <OutfitLedger outfits={ledgerOutfits} strategy={strategy} key={tier} search={search} copiedId={copiedId}
          onCopy={handleCopy} onOutfitUpdated={handleOutfitUpdated} nowSec={nowSec}
          stale={!!(stale || status?.lastError || error)} />
      </> : <section className="panel stack outfit-sales-panel">
        <h2>Recent sales in {regionShortLabel}</h2>
        {!data.recentSales.length && <p className="note">No new trades recorded since tracking started for this region.</p>}
        {data.recentSales.map(sale =>
          <a className="outfit-sale" key={sale.id} href={'#/market?id=' + sale.itemId}>
            <ItemIcon id={sale.itemId}/>
            <span>{sale.deltaTrades} x {sale.itemName}<small>Observed {formatRelativeTime(sale.detectedAt, nowSec)}</small></span>
            <strong>{formatSilver(sale.price)}</strong>
          </a>)}
      </section>}
      <p className="note">Arsha observations may lag by 30 minutes. Fill times assume random allocation at the maximum price.
        Extraction counts are estimates by set type. Check the items included before buying.</p>
    </>}
    {data && !data.outfits.length && <p className="panel">
      No outfit prices yet for {regionShortLabel}. Other tools remain available while the catalog updates.
    </p>}
  </div>;
}
