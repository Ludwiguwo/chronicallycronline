import { useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, Swords, X } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { EquipmentIcon } from './EquipmentIcon';
import { formatSilver } from '../lib/format';
import { useStored } from '../lib/storage';
import { agentPatch, equipmentFor, type Equipment, type EquipmentTier } from './catalog';
import { equip, exchangeFor, handoff, ingredients, material, modifications, requirement, resolve, sameItem } from './equipment';
import { editPiece, empty, initial, maxCost, priceEdit, slots, type Build, type Piece, type Stat } from './model';
import { linkBuild } from './estimates';
import { exchange } from './rewards';
import { gearDestination, gearSearch, listingTitle } from './quote';
import { priceFor, usePrices } from './prices';
import { statName as effectName } from './presets';
import { equipmentSearch, searchText } from './search';
import { solareEffects, solareGems, solareOptions, solarePiece, validSolare, type Solare } from './solare';
import { validators } from './validation';
import { equipmentDetails, equipmentSets, equipmentSetThresholds } from './workspace';
import './picker.css';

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

const pickerSorts = {
  catalog: 'Catalog order', popularity: 'Popularity (saved builds)', rarity: 'Rarity',
  ap: 'AP', accuracy: 'All Accuracy', reduction: 'Dmg Reduction', evasion: 'Evasion',
} as const;
type PickerSort = keyof typeof pickerSorts;

const grades = ['White', 'Green', 'Blue', 'Yellow', 'Red', 'Purple'];
const tierLabels = ['Base', ...Array.from({ length: 15 }, (_, i) => '+' + (i + 1)),
  'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC'];

function secondaryStats(piece: Piece, details: ReturnType<typeof equipmentDetails>) {
  const { tier, step } = resolve(piece.equipment) ?? {};
  return {
    'All Accuracy': details?.accuracy ?? (tier?.accuracy == null ? undefined : tier.accuracy + (step?.accuracy ?? 0)),
    'Sheet Evasion': details?.evasion ?? (tier?.evasion == null ? undefined : tier.evasion + (step?.evasion ?? 0)),
    'Sheet DR': details?.reduction ?? (tier?.reduction == null ? undefined : tier.reduction + (step?.reduction ?? 0)),
    'Hidden Evasion': details?.hiddenEvasion,
    'Hidden DR': details?.hiddenDr,
    'Max HP': details?.hp,
    'Max MP/WP/SP': details?.mp,
    'Movement speed level': details?.moveSpeedLevel,
    'All Resistance (%)': details?.allResistance,
    'Monster DR (part of bonus DR)': details?.monsterDr,
  };
}

function StatChange({ label, before, after }: { label: string; before?: number; after?: number }) {
  const change = before == null || after == null ? undefined : after - before;
  return <span>{label} <b>{change ? before + ' → ' : ''}{after ?? '—'}</b>
    {!!change && <small className={change > 0 ? 'positive' : 'negative'}>{change > 0 ? '+' : ''}{change}</small>}
  </span>;
}

function PieceStats({ piece, current, showSource }: { piece: Piece; current: Piece; showSource?: boolean }) {
  const beforeDetails = equipmentDetails(current);
  const afterDetails = equipmentDetails(piece);
  const sources = [...new Set([afterDetails?.source, beforeDetails?.source].filter(source => source !== undefined))];
  const before = secondaryStats(current, beforeDetails);
  const after = secondaryStats(piece, afterDetails);
  return <>
    <div className="gear-stats">
      {(Object.keys(statNames) as Stat[]).filter(key => current[key] || piece[key]).map(key =>
        <StatChange key={key} label={key === 'dr' ? 'Bonus DR' : statNames[key]} before={current[key]} after={piece[key]}/>)}
      {(Object.keys(after) as (keyof typeof after)[]).filter(key => before[key] != null || after[key] != null).map(key =>
        <StatChange key={key} label={key} before={before[key] ?? (hasPiece(current) ? undefined : 0)} after={after[key]}/>)}
    </div>
    {!!sources.length && <p className="note">
      {afterDetails ? 'Additional stats verified for this enhancement tier at C0. ' :
        'Additional stats unavailable for this enhancement tier or Caphras level. '}
      <GearSources sources={sources} links={showSource}/>
    </p>}
  </>;
}

function GearSources({ sources, links }: { sources: string[]; links?: boolean }) {
  return <>{sources.map((source, i) => {
    const host = new URL(source).hostname;
    const label = host === 'garmoth.com' ? 'Garmoth' : host;
    return <span key={source}>{i > 0 && ', '}
      {links ? <a className="text-link" href={source} target="_blank" rel="noreferrer">{label}</a> : label}
    </span>;
  })}</>;
}

function SetPreview({ draft, index, piece, current, showSource }: {
  draft?: Build; index: number; piece: Piece; current: Piece; showSource?: boolean;
}) {
  if (index < 3 || index > 6) return null;
  const key = (row: { name: string; required: number }) => row.name + ':' + row.required;
  const rows = new Map([...equipmentSetThresholds(current), ...equipmentSetThresholds(piece)].map(row => [key(row), row]));
  if (!rows.size) return null;
  const thresholds = (replacement: Piece) => draft ? equipmentSets({
    ...draft, pieces: draft.pieces.map((entry, slot) => slot === index ? replacement : entry),
  }) : [];
  const previous = new Map(thresholds(current).map(row => [key(row), row]));
  const next = new Map(thresholds(piece).map(row => [key(row), row]));
  const groups = new Map<string, ReturnType<typeof equipmentSetThresholds>>();
  for (const row of rows.values()) {
    const group = groups.get(row.name) ?? [];
    group.push(row);
    groups.set(row.name, group);
  }
  const sources = [...new Set([...rows.values()].map(row => row.source))];
  return <div className="picker-sets note">
    <strong>Set thresholds</strong>
    {[...groups].map(([name, group]) => {
      const highest = group.reduce((max, row) => row.required > max.required ? row : max);
      const beforeCount = previous.get(key(highest))?.pieces ?? 0;
      const afterCount = next.get(key(highest))?.pieces ?? 0;
      return <div key={name}>
        <strong>{name}</strong>
        {draft && <span> · {beforeCount !== afterCount && beforeCount + ' → '}{afterCount} of {highest.required}</span>}
        <ul>
          {group.map(row => {
            const id = key(row);
            const wasActive = previous.get(id)?.active;
            const isActive = next.get(id)?.active;
            const status = isActive ? wasActive ? 'Active' : 'Activates' : wasActive ? 'Deactivates' : 'Inactive';
            const effects = Object.entries(row.effects).map(([stat, value]) => '+' + value + ' ' + effectName(stat));
            return <li key={id}>{row.required}-piece{draft && ' · ' + status} · {effects.join(', ')}</li>;
          })}
        </ul>
      </div>;
    })}
    <span>All active thresholds stack, including across sets. · <GearSources sources={sources} links={showSource}/></span>
  </div>;
}

function Picker({ slot, className, choose, query, search, current, region, draft }: {
  slot: number; className: string; choose: (item: Equipment, tier: EquipmentTier) => void;
  query: string; search: (next: string) => void; current: Piece; region: RegionCode; draft?: Build;
}) {
  const [sort, setSort] = useState<PickerSort>('catalog');
  const [level, setLevel] = useState('Base');
  const [hovered, setHovered] = useState<number>();
  const [focused, setFocused] = useState<number>();
  const key = 'gear.' + region;
  const [plans] = useStored(key, initial, validators[key]);
  const frequency = useMemo(() => {
    const counts = new Map<number, number>();
    for (const build of plans.builds) {
      if ((build.className ?? 'Warrior') !== className) continue;
      const used = new Set(build.pieces.map(piece => piece.equipment?.id));
      for (const id of used) if (id != null) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [plans.builds, className]);
  const availableItems = useMemo(() => equipmentFor(slot, className), [slot, className]);
  const sorts = useMemo(() => (Object.keys(pickerSorts) as PickerSort[]).filter(key => {
    if (key === 'catalog' || key === 'popularity' || key === 'rarity') return true;
    return availableItems.some(item => item.tiers.some(tier =>
      key === 'ap' ? !!(slot === 1 ? tier.aap : tier.ap) : tier[key] != null));
  }), [availableItems, slot]);
  const { items, levels, typedLevel } = useMemo(() => {
    const { matches, requested, level: typedLevel } = equipmentSearch(query);
    const matchesByName = availableItems.filter(item =>
      matches(item, searchText([name(item), item.id, material(item)?.name, item.reform, ...item.classes].join(' '))));
    const available = new Set(matchesByName.flatMap(item => item.tiers.map(tier => tier.label)));
    const items = matchesByName.flatMap(item => {
      const tier = typedLevel ? requested(item) : item.tiers.find(tier => tier.label === level);
      if (!tier) return [];
      const value = sort === 'catalog' ? undefined :
        sort === 'popularity' ? frequency.get(item.id) ?? 0 :
        sort === 'rarity' ? item.grade :
        sort === 'ap' ? (slot === 1 ? tier.aap : tier.ap) :
        equipmentDetails(equip(item, tier))?.[sort] ?? tier[sort];
      return [{ item, tier, value }];
    });
    if (sort !== 'catalog') {
      items.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || 0);
    }
    return { items, levels: tierLabels.filter(label => available.has(label)), typedLevel };
  }, [query, slot, availableItems, level, sort, frequency]);
  const preview = items.find(row => row.item.id === (hovered ?? focused)) ?? items[0];
  const candidate = preview && equip(preview.item, preview.tier);
  const numericSort = sort === 'ap' || sort === 'accuracy' || sort === 'reduction' || sort === 'evasion';
  return <>
    <div className="picker-controls">
      <label className="gear-search">
        <Search size={16}/>
        <input type="search" aria-label={'Search ' + slots[slot].label} placeholder={'Search ' + slots[slot].label.toLowerCase() + ' gear'}
          value={query} onChange={e => { search(e.target.value); setLevel('Base'); setHovered(undefined); }}/>
      </label>
      <select aria-label="Sort equipment" value={sort} onChange={e => { setSort(e.target.value as PickerSort); setHovered(undefined); }}>
        {sorts.map(key =>
          <option key={key} value={key}>{pickerSorts[key]}</option>)}
      </select>
    </div>
    {!typedLevel && levels.length > 1 && <div className="picker-levels" role="group" aria-label="Enhancement level">
      {levels.map(label => <button key={label} className="btn small" aria-pressed={level === label}
        onClick={() => { setLevel(label); setHovered(undefined); }}>{label}</button>)}
    </div>}
    {sort === 'popularity' && <p className="note">
      Counts saved {className} builds in {region.toUpperCase()}. Items with the same count follow catalog order.
    </p>}
    {numericSort && <p className="note">Ranks the displayed level at C0. Unavailable stats appear last.</p>}
    <div className="gear-picker" key={query + ':' + level + ':' + sort} onMouseLeave={() => setHovered(undefined)}>
      {items.map(({ item, tier, value }) => <button key={item.id} onClick={() => choose(item, tier)}
        onMouseEnter={() => setHovered(item.id)} onFocus={() => { setFocused(item.id); setHovered(undefined); }} onBlur={() => setFocused(undefined)}>
        <EquipmentIcon id={item.id}/>
        <span><strong>{name(item)}</strong>
          <small className="note">{[tier.label, tierStats(tier), grades[item.grade]].filter(Boolean).join(' · ')}</small>
        </span>
        {numericSort && sort !== 'ap' ? <span className="note">{value ?? '—'}</span> :
          sort === 'popularity' ? <span className="note">{value}</span> : <ChevronRight size={16} aria-hidden/>}
      </button>)}
      {!items.length && <p className="note">No {className} match.{' '}
        <button className="text-link" onClick={() => { search(''); setLevel('Base'); }}>Reset filters</button> or enter a custom item.</p>}
    </div>
    {preview && candidate && <div className="picker-preview" aria-live="polite">
      <span className="note">Preview at C0</span>
      <strong>{preview.tier.label} {name(preview.item)}</strong>
      <PieceStats piece={candidate} current={current}/>
      <SetPreview draft={draft} index={slot} piece={candidate} current={current}/>
      {preview.item.reform && <small className="note">{preview.item.reform.replace('Displayed AP', slot === 1 ? 'Displayed AAP' : 'Displayed AP')}</small>}
    </div>}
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

function Details({ piece, current, index, className, set, draft }: {
  piece: Piece; current: Piece; index: number; className: string; set: (p: Piece) => void; draft?: Build;
}) {
  const { item, tier, step } = resolve(piece.equipment)!;
  const [hoveredLevel, setHoveredLevel] = useState<number>();
  const [focusedLevel, setFocusedLevel] = useState<number>();
  const previewTier = item.tiers.find(t => t.level === (hoveredLevel ?? focusedLevel));
  const candidate = previewTier && previewTier !== tier && equip(item, previewTier);
  const variants = [item, ...modifications(item, tier, index, className)];
  const need = ingredients(current, piece) ? undefined : requirement(item);
  const before = resolve(current.equipment);
  const from = before?.item.id === item.id && before.tier === tier ? before.step?.total ?? 0 : 0;
  const choose = (target: EquipmentTier) => {
    if (target !== tier) set(equip(item, target));
  };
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
    {item.tiers.length > 1 && <div>
      <div className="picker-levels picker-levels-detail" role="group" aria-label="Gear level"
        onMouseLeave={() => setHoveredLevel(undefined)}>
        {item.tiers.map(t => <button key={t.level} className="btn small" aria-pressed={tier.level === t.level}
          onMouseEnter={() => setHoveredLevel(t.level)}
          onFocus={() => { setFocusedLevel(t.level); setHoveredLevel(undefined); }}
          onBlur={() => setFocusedLevel(undefined)} onClick={() => choose(t)}>{t.label}</button>)}
      </div>
      <div className="picker-level-preview" aria-live="polite">
        {previewTier && candidate && <div className="picker-preview">
          <strong>{previewTier.label} preview at C0</strong>
          <PieceStats piece={candidate} current={piece}/>
          <SetPreview draft={draft} index={index} piece={candidate} current={piece}/>
        </div>}
      </div>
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
    <PieceStats piece={piece} current={current} showSource/>
    <SetPreview draft={draft} index={index} piece={piece} current={current} showSource/>
    <details className="note">
      <summary>Stats &amp; requirements</summary>
      {tier.aapMin != null && tier.aapMax != null && <p>{tier.aapMin}–{tier.aapMax} base AAP</p>}
      <p>Catalog effects include passive All AP, Monster AP and bonus DR. Additional stats and set thresholds appear where verified.</p>
      {need && <a className="text-link" href={need.url} target="_blank" rel="noreferrer">{need.text}</a>}
    </details>
  </>;
}

function SolareDetails({ selection, piece, current, index, className, choose }: {
  selection: Solare; piece: Piece; current: Piece; index: number; className: string; choose: (candidate: Piece) => void;
}) {
  const effects = Object.entries(solareEffects(selection)).filter(([, value]) => value != null && value !== 0);
  const gems = solareGems(index);
  return <>
    <div className="gear-object">
      <Swords size={32} aria-hidden/>
      <div>
        <h2>{selection.name}</h2>
        <p className="note">Arena of Solare · Free equipment</p>
      </div>
    </div>
    <PieceStats piece={piece} current={current}/>
    {!!effects.length && <div className="gear-stats">
      {effects.map(([stat, value]) => <span key={stat}>{effectName(stat)} <b>{value}</b></span>)}
    </div>}
    {!!gems.length && <div className="gear-inputs">
      {([0, 1] as const).map(socket => {
        function withGem(gem: string) {
          const selected: Solare = { ...selection, gems: [...selection.gems] };
          selected.gems[socket] = gem;
          return solarePiece(selected);
        }
        const options = ['', ...gems.filter(Boolean)].filter(gem => validSolare(withGem(gem), index, className));
        return <label className="field" key={socket}>Gem socket {socket + 1}
          <select value={selection.gems[socket]} onChange={event => {
            const candidate = withGem(event.target.value);
            if (validSolare(candidate, index, className)) choose(candidate);
          }}>
            {options.map(gem => <option key={gem} value={gem}>{gem || 'Empty (free)'}</option>)}
          </select>
        </label>;
      })}
    </div>}
  </>;
}

export function PieceEditor({ index, original, proposed, edit, region, revision, className, plan, back, draft }: {
  index: number; original: Piece; proposed?: Piece; edit: (piece: Piece) => void; region: RegionCode; revision?: number;
  className: string; plan: (index: number, p: Piece) => void; back: () => void; draft?: Build;
}) {
  const slot = slots[index];
  const initialMode = original.equipment || original.solare ? 'equipment' : index < 16 && !hasPiece(original) ? 'picker' : 'custom';
  const [mode, show] = useState(proposed ? 'equipment' : initialMode);
  const [query, search] = useState('');
  const [arena, setArena] = useState(!!(proposed ?? original).solare);
  const [piece, set] = useState(proposed ?? original);
  const [invalid, setInvalid] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  const gear = resolve(piece.equipment);
  const options = solareOptions(index, className);
  const choosingArena = arena && options.length > 0;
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
  } : null : !piece.solare && piece.name.trim() && !changed ? gearDestination(region, index, piece.name, revision) : null;

  function reset() {
    if (history.state?.gearPreview) history.replaceState(null, '');
    show(initialMode);
    setArena(!!original.solare);
    set(original);
    setInvalid('');
    back();
  }
  function choose(candidate: Piece) {
    set(sameItem(original.equipment, candidate.equipment) ? original : candidate);
    setArena(!!candidate.solare);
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
        {hasPiece(original) && <button className="icon-btn" aria-label={'Clear ' + slot.label}
          title={'Clear ' + slot.label} onClick={() => edit({ ...empty })}><X size={16}/></button>}
      </div>
    </div>
    {mode === 'picker' ? <>
      {hasPiece(original) && <span className="note">Equipped &middot; {title(original)}</span>}
      {!!options.length && <div className="row picker-sources" role="group" aria-label="Equipment source">
        <button className="btn small" aria-pressed={!choosingArena} onClick={() => setArena(false)}>Catalog</button>
        <button className="btn small" aria-pressed={choosingArena} onClick={() => setArena(true)}>Arena of Solare</button>
      </div>}
      <div className={choosingArena ? undefined : 'stack'} hidden={choosingArena}>
        <Picker slot={index} className={className} query={query} search={search} current={original} region={region} draft={draft}
          choose={(item, tier) => { choose(equip(item, tier)); focus(); }}/>
      </div>
      {choosingArena && <div className="gear-picker">
        {options.map(name => <button key={name} onClick={() => {
          const candidate = piece.solare?.name === name ? piece : original.solare?.name === name ? original :
            solarePiece({ name, gems: ['', ''] });
          if (validSolare(candidate, index, className)) { choose(candidate); focus(); }
        }}>
          <Swords size={20} aria-hidden/>
          <strong>{name}</strong>
          <ChevronRight size={16} aria-hidden/>
        </button>)}
      </div>}
      {hasPiece(original) && <button className="btn" onClick={reset}>Cancel</button>}
    </> : piece.solare ? <>
      <SolareDetails selection={piece.solare} piece={piece} current={original} index={index} className={className} choose={choose}/>
      {changed && <div className="row">
        <button className="btn primary" disabled={!validSolare(piece, index, className)}
          onClick={() => edit(piece)}>{hasPiece(original) ? 'Apply changes' : 'Equip'}</button>
        <button className="btn" onClick={reset}>Cancel</button>
      </div>}
    </> : <>
      {gear ? <Details piece={piece} current={original} index={index} className={className} set={choose} draft={draft}/> :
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
