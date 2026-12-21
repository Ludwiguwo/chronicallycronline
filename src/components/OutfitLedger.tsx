import { useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import type { OutfitMetrics } from '@shared/types';
import { OutfitDetail } from './OutfitDetail';
import { outfitQuote } from '../market/outfit';
import { ItemIcon } from './ItemIcon';
import { ToolArt } from './ToolArt';
import { FillChance } from './OrbitalDial';
import { formatEta, formatRelativeTime, formatSilver, formatObservedDuration } from '../lib/format';
import type { BuyStrategy } from './HeroOutfit';

export type SimpleTier = 'premium' | 'classic' | 'all';

interface OutfitLedgerProps {
  outfits: OutfitMetrics[];
  strategy: BuyStrategy;
  search: string;
  copiedId: number | null;
  onCopy: (outfit: OutfitMetrics) => void;
  onOutfitUpdated: (updated: OutfitMetrics) => void;
  nowSec: number;
  stale: boolean;
}

export function OutfitLedger({
  outfits, strategy, search, copiedId, onCopy, onOutfitUpdated, nowSec, stale,
}: OutfitLedgerProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const isShort = strategy === 'short';
  const visible = showAll ? outfits : outfits.slice(0, 24);

  return <section className="outfit-ledger">
    {!visible.length ? <p className="note py-5" role="status">
      {search.trim() ? <>No outfit boxes match &ldquo;{search}&rdquo;.</> : 'No boxes in this tier.'} Try All Sets.
    </p> : <div className="outfit-columns outfit-head note" aria-hidden="true">
      <span>{outfits.length} boxes</span><span>Price / Crons</span><span>Max bids</span><span>{isShort ? 'Sales / last' : 'Sales / lifetime'}</span><span>Est. wait</span>
    </div>}
    {visible.map((o, idx) => {
      const expanded = expandedId === o.id;
      const copied = copiedId === o.id;
      const { stones, href, priceLabel } = outfitQuote(o, stale);
      const wait = isShort ? o.shortTermFillDays : o.expectedFillDays;
      const prob = isShort ? o.shortTermFillProb24h : o.fillProb3d;
      const observed = o.observedHours < 24 ? formatObservedDuration(o.observedHours) : '24h';
      return <div key={o.id} className="outfit-row">
        <div className="outfit-line">
          <button type="button" className="outfit-columns" aria-expanded={expanded}
            onClick={() => setExpandedId(expanded ? null : o.id)}>
            <span className="outfit-name">
              <span className="outfit-rank">{idx + 1}</span>
              <ItemIcon id={o.id}/>
              <span>{o.name}</span>
              <ChevronDown size={16}/>
            </span>
            <span className="outfit-price"><span className={priceLabel === 'Estimate' ? undefined : 'outfit-label'}>{priceLabel} </span>{formatSilver(o.effectiveBidPrice)}
              <small>{stones ? stones + ' Crons' : 'Check pieces'}</small></span>
            <span className="outfit-demand">{o.maxPriceBuyers ?? '?'}<span className="outfit-label"> bids</span></span>
            <span className="outfit-trades">{o.trades24h} sold / {observed}<small className={isShort ? '' : 'outfit-lifetime'}>{isShort
              ? formatRelativeTime(o.lastSoldTime, nowSec)
              : o.totalTrades.toLocaleString() + ' lifetime'}</small></span>
            <span className="outfit-time">
              <span className="sr-only">Estimated wait </span>
              <strong className={o.inStock ? 'positive' : undefined}>{formatEta(wait, o.inStock)}</strong>
              {!o.inStock && <FillChance probability={prob} horizon={isShort ? '24h' : '3d'}/>}
            </span>
          </button>
          <div className="outfit-actions">
            <button type="button" className="icon-btn" title="Copy outfit name for Central Market"
              aria-label={(copied ? 'Copied ' : 'Copy ') + o.name} onClick={() => onCopy(o)}>
              {copied ? <Check className="positive" size={16}/> : <Copy size={16}/>}
            </button>
            <a className="btn small ghost" href={href} aria-label={'Crons - ' + (stones ? 'compare cost for ' : 'check yield for ') + o.name}>
              <ToolArt id="crons" className="tool-art"/>Crons
            </a>
          </div>
        </div>
        {expanded && <OutfitDetail outfit={o} update={onOutfitUpdated} nowSec={nowSec} stale={stale}/>}
      </div>;
    })}
    {outfits.length > 24 && <div className="outfit-more">
      <button type="button" className="btn small" onClick={() => setShowAll(v => !v)}>
        {showAll ? 'Show fewer' : `Show all ${outfits.length.toLocaleString()} boxes`}
      </button>
    </div>}
  </section>;
}
