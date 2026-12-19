import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, RotateCcw, Search } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { EquipmentIcon } from './EquipmentIcon';
import { formatSilver } from '../lib/format';
import { agentPatch, equipmentFor, type Equipment, type EquipmentTier } from './catalog';
import { equip, exchangeFor, handoff, ingredients, material, modifications, requirement, resolve, sameItem } from './equipment';
import { editPiece, empty, maxCost, priceEdit, slots, type Piece, type Stat } from './model';
import { linkBuild } from './estimates';
import { exchange } from './rewards';
import { gearDestination, gearSearch, listingTitle } from './quote';
import { priceFor, usePrices } from './prices';
import { equipmentSearch, searchText } from './search';

export const statNames: Record<Stat, string> = {
  ap: 'AP', aap: 'AAP', dp: 'DP', all: 'All AP', monster: 'Monster AP', dr: 'DR',
};

export function Amount({ value, label, prefix = '', set, max = 999, signed = false }: {
  value: number; label: string; prefix?: string; set: (n: number) => void; max?: number; signed?: boolean;
}) {
  const min = signed ? -max : 0;
  return <label className="field">{label}
    <input type="number" aria-label={(prefix + ' ' + label).trim()} min={min} max={max}
      inputMode={signed ? 'text' : 'numeric'} value={value || ''} placeholder="0"
      onChange={event => set(Math.max(min, Math.min(max, Math.trunc(Number(event.target.value) || 0))))}/>
  </label>;
}

export function hasPiece(piece: Piece) {
  return !!piece.market || (Object.keys(empty) as (keyof Piece)[]).some(k => piece[k] !== empty[k]);
}

export function title(piece: Piece) {
  return piece.name + (piece.equipment?.caphras ? ' C' + piece.equipment.caphras : '');
}

export function pieceSummary(piece: Piece) {
  const stats = (Object.keys(statNames) as Stat[]).filter(k => piece[k]).map(k => piece[k] + ' ' + statNames[k]);
  const cost = piece.market === 'reprice' ? 'Price needed' : piece.cost ? formatSilver(piece.cost) + ' silver' : '';
  return [title(piece), ...stats, cost].filter(Boolean).join(' \u00b7 ') || 'Empty';
}

function name(item: Equipment) {
  return item.name + (item.variant ? ' (' + item.variant + ')' : '');
}

function tierStats(t: EquipmentTier) {
  return [t.ap && t.ap + ' AP', t.aap && t.aap + ' AAP', t.dp && t.dp + ' DP'].filter(Boolean).join(' / ');
}

function Picker({ slot, className, choose, query, search }: {
  slot: number; className: string; choose: (item: Equipment, tier: EquipmentTier) => void;
  query: string; search: (next: string) => void;
}) {
  const { matches, requested } = equipmentSearch(query);
  const items = equipmentFor(slot, className).filter(i => {
    const text = searchText([name(i), i.id, material(i)?.name, i.reform, ...i.classes].join(' '));
    return matches(i, text);
  });
  return <>
    <label className="gear-search">
      <Search size={16}/>
      <input type="search" aria-label={'Search ' + slots[slot].label} placeholder={'Search ' + slots[slot].label.toLowerCase() + ' gear'}
        value={query} onChange={e => search(e.target.value)}/>
    </label>
    <div className="gear-picker" key={query}>
      {items.map(item => <button key={item.id} onClick={() => choose(item, requested(item) ?? item.tiers[0])}>
        <EquipmentIcon id={item.id}/>
        <span><strong>{name(item)}</strong>{' '}
          <small className="note">{requested(item) ? requested(item)!.label + ' / ' + tierStats(requested(item)!) :
            material(item)?.name ?? item.reform ?? (item.tiers.length > 1 ?
            item.tiers[0].label + ' to ' + item.tiers.at(-1)!.label : tierStats(item.tiers[0]))}</small>
        </span>
        <ChevronRight size={16} aria-hidden/>
      </button>)}
      {!items.length && <p className="note">No {className} match. <button className="text-link" onClick={() => search('')}>Clear search</button> or enter a custom item.</p>}
    </div>
  </>;
}

export function TargetLinks({ region, item, tier, slot, revision, keep }: {
  region: RegionCode; item: Equipment; tier: EquipmentTier; slot?: number; revision?: number; keep?: () => void;
}) {
  const target = tier.level ? tier : item.tiers[1];
  if (!target) return null;
  const route = new URLSearchParams(location.hash.split('?')[1]);
  const raw = handoff(region, item, target.level);
  const query = slot == null ? raw : linkBuild(raw, slot, revision,
    route.get('spot') || route.get('target') || (slot === 1 ? 'aap' : slot >= 3 && slot <= 6 ? 'dp' : 'ap'),
    route.get('hand') ?? 'ap');
  return <>
    <a className="text-link" onClick={keep} href={'#/enhance?' + query}>Enhance to {target.label}</a>
    <a className="text-link" onClick={keep} href={'#/crons?' + query}>Crons for {target.label}</a>
  </>;
}

function Details({ piece, current, index, className, set }: {
  piece: Piece; current: Piece; index: number; className: string; set: (p: Piece) => void;
}) {
  const { item, tier, step } = resolve(piece.equipment)!;
  const variants = [item, ...modifications(item, tier, index, className)];
  const need = ingredients(current, piece) ? undefined : requirement(item);
  const before = resolve(current.equipment);
  const from = before?.item.id === item.id && before.tier === tier ? before.step?.total ?? 0 : 0;
  const pos = item.tiers.indexOf(tier);
  const choose = (target: EquipmentTier) => set(equip(item, target));
  const stats = (Object.keys(statNames) as Stat[]).filter(k => current[k] || piece[k]);
  return <>
    <div className="gear-object">
      <EquipmentIcon id={item.id} size={44} eager/>
      <div>
        <h2>{name(item)}</h2>
        {item.series ? <div className="row note">
          <a className="text-link" href={item.source} target="_blank" rel="noreferrer">BDX / {item.id}</a>
          {item.statsSource && <a className="text-link" href={item.statsSource + '&level=' + tier.level} target="_blank" rel="noreferrer">DVG stats</a>}
          {(!item.statsSource || tier.monsterSeries || tier.caphras) && <a className="text-link"
            href={item.series + '?level=' + tier.level} target="_blank" rel="noreferrer">
            {!item.statsSource ? 'Family stat estimate' : [tier.monsterSeries && 'Monster AP', tier.caphras && 'Caphras'].filter(Boolean).join(' & ') + ' from family'}
          </a>}
          <a className="text-link" href={agentPatch} target="_blank" rel="noreferrer">Dec 17</a>
        </div> : <a href={item.source + '?level=' + tier.level} className="note text-link" target="_blank" rel="noreferrer">BDO Database / {item.id}</a>}
      </div>
    </div>
    {item.tiers.length > 1 && <div className="gear-tier">
      <button className="btn" aria-label="Previous level" disabled={!pos} onClick={() => choose(item.tiers[pos - 1])}><ArrowDown size={16}/></button>
      <select aria-label="Gear level" value={tier.level} onChange={e => choose(item.tiers[Number(e.target.value)])}>
        {item.tiers.map(t => <option key={t.level} value={t.level}>{t.label} {tierStats(t)}</option>)}
      </select>
      <button className="btn" aria-label="Next level" disabled={pos === item.tiers.length - 1}
        onClick={() => choose(item.tiers[pos + 1])}><ArrowUp size={16}/></button>
    </div>}
    {variants.length > 1 && <label className="field">Reform
      <select aria-label="Reform" value={item.id} onChange={e => {
        const to = variants.find(v => v.id === Number(e.target.value))!;
        const target = to.tiers.find(t => t.level === tier.level)!;
        const keep = target.caphras?.find(c => c.level === step?.level);
        set(equip(to, target, keep?.level));
      }}>
        {variants.map(v => <option key={v.id} value={v.id}>{material(v)?.name ?? name(v)}</option>)}
      </select>
    </label>}
    {item.reform && <p className="note">{item.reform.replace('Displayed AP', index === 1 ? 'Displayed AAP' : 'Displayed AP')}. Included once.</p>}
    {tier.caphras && <label className="field">Caphras
      <select aria-label="Caphras level" value={step?.level ?? 0} onChange={e => set(equip(item, tier, Number(e.target.value)))}>
        <option value="0">C0 &middot; No stones</option>
        {tier.caphras.map(c => <option key={c.level} value={c.level}>C{c.level} &middot; {c.total.toLocaleString()} stones{c.ap ? ' \u00b7 +' + c.ap + ' AP' : ''}{c.aap ? ' \u00b7 +' + c.aap + ' AAP' : ''}{c.dp ? ' \u00b7 +' + c.dp + ' DP' : ''}</option>)}
      </select>
      {step && <span className="note">{step.stones.toLocaleString()} this step &middot; {Math.max(0, step.total - from).toLocaleString()} more stones</span>}
    </label>}
    <div className="gear-stats">
      {stats.map(k => <span key={k}>{statNames[k]} <b>{current[k] === piece[k] ? '' : current[k] + ' \u2192 '}{piece[k]}</b>
        {current[k] !== piece[k] && <small className={piece[k] > current[k] ? 'positive' : 'negative'}>{piece[k] > current[k] ? '+' : ''}{piece[k] - current[k]}</small>}</span>)}
    </div>
    <details className="note">
      <summary>Stats &amp; requirements</summary>
      <p>{[
        tier.aapMin != null && tier.aapMax != null && tier.aapMin + '-' + tier.aapMax + ' base AAP',
        tier.accuracy != null && (tier.accuracy + (step?.accuracy ?? 0)) + ' accuracy',
        tier.evasion != null && (tier.evasion + (step?.evasion ?? 0)) + ' evasion',
        tier.reduction != null && (tier.reduction + (step?.reduction ?? 0)) + ' sheet DR',
      ].filter(Boolean).join(' / ') || 'Secondary stats unavailable'}. Excludes set effects and activated buffs.</p>
      {need && <a className="text-link" href={need.url} target="_blank" rel="noreferrer">{need.text}</a>}
    </details>
  </>;
}

export function PieceEditor({ index, original, proposed, edit, region, revision, className, plan, back }: {
  index: number; original: Piece; proposed?: Piece; edit: (piece: Piece) => void; region: RegionCode; revision?: number;
  className: string; plan: (index: number, p: Piece) => void; back: () => void;
}) {
  const slot = slots[index];
  const initialMode = original.equipment ? 'equipment' : index < 16 && !hasPiece(original) ? 'picker' : 'custom';
  const [mode, show] = useState(proposed ? 'equipment' : initialMode);
  const [query, search] = useState('');
  const [piece, set] = useState(proposed ?? original);
  const [invalid, setInvalid] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  const gear = resolve(piece.equipment);
  const changed = JSON.stringify(original) !== JSON.stringify(piece);
  const trade = exchangeFor(original, index, className);
  const reform = changed && (ingredients(original, piece) || sameItem(trade?.equipment, piece.equipment));
  const target = gear && !reform && (!changed && !piece.cost && !piece.market
    ? gear.item.tiers[gear.tier.level + 1] ?? gear.tier : gear.tier);
  const pending = piece.market === 'reprice';
  const component = ingredients(original, piece);
  const request = component?.id ?? (!gear?.step && gear?.tier.market?.id);
  const quotes = usePrices(region, request && mode !== 'picker' ? [request] : []);
  const price = priceFor(piece, original, quotes.prices, region);
  const link = gear ? gear.tier.market && !gear.step && !changed ? {
    href: gearSearch(region, index, piece.name, revision, piece.equipment), label: 'Market',
  } : null : piece.name.trim() && !changed ? gearDestination(region, index, piece.name, revision) : null;

  function reset() {
    if (history.state?.gearPreview) history.replaceState(null, '');
    show(initialMode);
    set(original);
    setInvalid('');
    back();
  }
  function choose(candidate: Piece) {
    set(sameItem(original.equipment, candidate.equipment) ? original : candidate);
    setInvalid('');
    show('equipment');
  }
  function focus() {
    requestAnimationFrame(() => {
      head.current?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width:780px)').matches) head.current?.scrollIntoView({ block: 'start' });
    });
  }
  return <section className="gear-editor stack" onKeyDown={event => {
    if (event.key === 'Escape' && !(event.target instanceof HTMLInputElement && event.target.type === 'search' && query)) reset();
  }}>
    <div className="between">
      <h2 tabIndex={-1} ref={head}>{slot.label}</h2>
      <div className="row">
        {index < 16 && <button className="btn small" onClick={() => {
          if (mode === 'picker') { set({ ...empty, market: 'reprice' }); show('custom'); }
          else show('picker');
          focus();
        }}>{mode === 'picker' ? 'Custom item' : 'Change item'}</button>}
        {hasPiece(original) && <button className="icon-btn" title={'Clear ' + slot.label} onClick={() => {
          if (window.confirm('Clear ' + slot.label.toLowerCase() + ' stats and cost from the draft?')) edit({ ...empty });
        }}><RotateCcw size={16}/></button>}
      </div>
    </div>
    {mode === 'picker' ? <>
      {hasPiece(original) && <span className="note">Equipped &middot; {title(original)}</span>}
      <Picker slot={index} className={className} query={query} search={search}
        choose={(item, tier) => { choose(equip(item, tier)); focus(); }}/>
      {hasPiece(original) && <button className="btn" onClick={reset}>Cancel</button>}
    </> : <>
      {gear ? <Details piece={piece} current={original} index={index} className={className} set={choose}/> :
        <>
          <label className="field">Item name
            <input aria-label={slot.label + ' name'} value={piece.name} maxLength={100}
              placeholder="Your item or preset" onChange={e => set(editPiece(piece, { name: e.target.value }))}/>
          </label>
          <div className="gear-inputs">
            {slot.fields.map(stat => <Amount key={stat} label={statNames[stat]} prefix={slot.label}
              value={piece[stat]} signed set={n => set(editPiece(piece, { [stat]: n }))}/>)}
          </div>
          <p className="note">Manual stats. Check compatibility and exclude any bonuses already in your sheet.</p>
        </>}
      {trade && !changed && <div className="gear-object">
        <EquipmentIcon id={trade.equipment!.id}/>
        <div>
          <button className="text-link" onClick={() => choose(trade)}>Preview {trade.name}</button>
          <p className="note"><a className="text-link" href={exchange} target="_blank" rel="noreferrer">Clorince</a> takes this item. Keeps its cup. No extra silver listed.</p>
        </div>
      </div>}
      <div className="gear-cost">
        <label className="field">Planned cost (silver)
          <input aria-label={slot.label + ' Upgrade cost (silver)'} inputMode="numeric"
            value={pending ? invalid : piece.cost} placeholder="Price needed"
            aria-invalid={pending && !!invalid} onChange={event => {
              const raw = event.target.value;
              const changes = priceEdit(raw);
              setInvalid(changes.market ? raw : '');
              set(editPiece(piece, changes));
            }}/>
        </label>
        <button className="btn" aria-pressed={!pending && !piece.cost} onClick={() => {
          setInvalid(''); set(editPiece(piece, { cost: 0 }));
        }}>Owned &middot; 0</button>
      </div>
      {invalid && pending && <p className="negative">Enter a whole amount up to {maxCost.toLocaleString()}.</p>}
      {price ? <div className="between">
        <span className="note">{component ? component.count.toLocaleString() + ' x ' + component.name +
          (original.cost ? ' + prior cost' : '') : 'Market'} &middot; {region.toUpperCase()} {quotes.stale ? 'cached ' : ''}
          {new Date(quotes.at!).toLocaleTimeString()} &middot; {price.currentStock.toLocaleString()} in stock</span>
        <button className="btn small" onClick={() => { set(price.quoted); setInvalid(''); }}>
          Use {price.quoted.cost.toLocaleString()}
        </button>
      </div> : request ? <p className="note">{quotes.pending ? 'Checking regional prices...' : <>No exact price. <button className="text-link" onClick={quotes.retry}>Retry</button></>}</p>
        : gear && pending && <p className="note">No exact listing. Enter the full cost or mark owned.</p>}
      {piece.market && piece.market !== 'reprice' && <p className="note">{region.toUpperCase()} Market &middot; {listingTitle(piece.market)}</p>}
      {changed && <div className="row">
        <button className="btn primary" disabled={!!invalid} onClick={() => edit(piece)}>{hasPiece(original) ? 'Apply changes' : 'Equip'}</button>
        <button className="btn" onClick={reset}>Cancel</button>
        {gear && !pending && !sameItem(piece.equipment, original.equipment) &&
          <button className="btn small" onClick={() => plan(index, piece)}>Compare upgrade</button>}
      </div>}
      <div className="row note">
        {link && <a className="text-link" href={link.href}>{link.label}</a>}
        {gear && target && <TargetLinks region={region} item={gear.item} tier={target} slot={index} revision={revision}
          keep={() => {
            if (changed) history.replaceState({ gearPreview: { region, slot: index, revision, piece } }, '');
          }}/>}
      </div>
    </>}
  </section>;
}
