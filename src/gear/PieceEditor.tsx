import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Search, Swords, X } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { EquipmentIcon } from './EquipmentIcon';
import { formatSilver } from '../lib/format';
import { useStored } from '../lib/storage';
import { equipmentFor, type Equipment, type EquipmentTier } from './catalog';
import { equip, exchangeFor, handoff, ingredients, material, modifications, resolve, sameItem } from './equipment';
import { SovereignReforgeSection } from './AuxiliaryPanel';
import { reforgeHands, sovereignWeapon } from './auxiliary';
import { editPiece, empty, initial, maxCost, pieceSheetStats, priceEdit, slots, totals, weaponApRange, type Build, type Piece, type Stat } from './model';
import { linkBuild } from './estimates';
import { gearDestination, gearSearch, listingTitle } from './quote';
import { priceFor, usePrices } from './prices';
import { statName as effectName } from './presets';
import { equipmentSearch, searchText } from './search';
import { solareEffects, solareGems, solareOptions, solarePiece, validSolare, type Solare } from './solare';
import { validators } from './validation';
import { equipmentDetails, equipmentSets, equipmentSetThresholds, type WorkspaceProps } from './workspace';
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
const compactTierLabels: Record<string, string> = {
  Base: '0', PRI: 'I', DUO: 'II', TRI: 'III', TET: 'IV', PEN: 'V',
  HEX: 'VI', SEP: 'VII', OCT: 'VIII', NOV: 'IX', DEC: 'X',
};
function tierShortLabel(label: string) {
  return compactTierLabels[label] ?? label;
}
function tierAccessibleLabel(label: string) {
  const short = tierShortLabel(label);
  return short === label ? label : `${label} (${short})`;
}
function isRawPlusLevel(label: string) {
  return /^\+\d+$/.test(label);
}

function detailedStats(piece: Piece, details: ReturnType<typeof equipmentDetails>) {
  const { tier, step } = resolve(piece.equipment) ?? {};
  return {
    accuracy: details?.accuracy ?? (tier?.accuracy == null ? undefined : tier.accuracy + (step?.accuracy ?? 0)),
    evasion: details?.evasion ?? (tier?.evasion == null ? undefined : tier.evasion + (step?.evasion ?? 0)),
    reduction: details?.reduction ?? (tier?.reduction == null ? undefined : tier.reduction + (step?.reduction ?? 0)),
    hiddenEvasion: details?.hiddenEvasion,
    hiddenDr: details?.hiddenDr,
    hp: details?.hp,
    mp: details?.mp,
    moveSpeedLevel: details?.moveSpeedLevel,
    allResistance: details?.allResistance,
    monsterDr: details?.monsterDr,
  };
}

function SignedDelta({ before, after, suffix = '' }: { before?: number; after?: number; suffix?: string }) {
  if (before == null || after == null || before === after) return null;
  const change = after - before;
  return <small className={'picker-delta ' + (change > 0 ? 'positive' : 'negative')}>
    {change > 0 ? '+' : ''}{change}{suffix}
  </small>;
}

function SheetMetric({ label, before, after, range, hiddenBefore, hiddenAfter }: {
  label: string; before?: number; after?: number; range?: readonly [number, number]; hiddenBefore?: number; hiddenAfter?: number;
}) {
  const changed = before != null && after != null && before !== after;
  const hiddenChanged = hiddenBefore != null && hiddenAfter != null && hiddenBefore !== hiddenAfter;
  return <div className="picker-sheet-cell">
    <span className="picker-sheet-label">{label}</span>
    <div className="picker-sheet-value">
      {range ? <strong>{range[0]}–{range[1]}</strong> : <>
        <strong>{changed ? `${before} → ` : ''}{after ?? '—'}</strong>
        <SignedDelta before={before} after={after}/>
      </>}
    </div>
    {range && <div className="picker-sheet-hidden">
      <span>Sheet {label}: {changed ? `${before} → ` : ''}{after ?? '—'}</span>
      <SignedDelta before={before} after={after}/>
    </div>}
    {(hiddenAfter != null || hiddenBefore != null) && <div className="picker-sheet-hidden">
      <span>{hiddenChanged ? `+${hiddenBefore} → ` : ''}{hiddenAfter != null ? `+${hiddenAfter} hidden` : '— hidden'}</span>
      <SignedDelta before={hiddenBefore} after={hiddenAfter}/>
    </div>}
  </div>;
}

function PieceStats({ piece, current, compact, extraEffects, reformNote, draft, slot }: {
  piece: Piece; current: Piece; compact?: boolean;
  extraEffects?: [string, string][]; reformNote?: string; draft?: Build; slot?: number;
}) {
  const beforeDetails = equipmentDetails(current);
  const afterDetails = equipmentDetails(piece);
  const hasTierDetails = afterDetails !== undefined || beforeDetails !== undefined;
  const before = detailedStats(current, beforeDetails);
  const after = detailedStats(piece, afterDetails);
  const baselineEmpty = !hasPiece(current);
  const optBefore = (val?: number) => val ?? (baselineEmpty ? 0 : undefined);
  const projected = draft && slot !== undefined && piece !== current ? (() => {
    const base = totals({ ...draft, pieces: draft.pieces.map((old, i) => (i === slot ? current : old)) });
    const next = totals({ ...draft, pieces: draft.pieces.map((old, i) => (i === slot ? piece : old)) });
    return (['ap', 'aap', 'dp'] as const)
      .filter(key => base[key] !== next[key])
      .map(key => ({ key, label: statNames[key], before: base[key], after: next[key] }));
  })() : [];

  const beforeSheet = slot !== undefined ? pieceSheetStats(slot, current) : current;
  const afterSheet = slot !== undefined ? pieceSheetStats(slot, piece) : piece;
  const apRange = weaponApRange(piece);
  const sheetItems: {
    key: string; label: string; before?: number; after?: number; range?: readonly [number, number]; hiddenBefore?: number; hiddenAfter?: number;
  }[] = [
    ...(['ap', 'aap', 'dp'] as const)
      .filter(key => current[key] || piece[key])
      .map(key => ({
        key,
        label: statNames[key],
        before: key === 'ap' ? beforeSheet.ap : key === 'aap' ? (slot === 1 ? beforeSheet.aap : current.aap) : beforeSheet.dp,
        after: key === 'ap' ? afterSheet.ap : key === 'aap' ? (slot === 1 ? afterSheet.aap : piece.aap) : afterSheet.dp,
        range: (key === 'ap' && slot !== 1) || (key === 'aap' && slot === 1) ? apRange : undefined,
      })),
    ...(before.reduction != null || after.reduction != null || before.hiddenDr != null || after.hiddenDr != null ? [{
      key: 'reduction', label: 'Dmg Reduction',
      before: optBefore(before.reduction), after: after.reduction,
      hiddenBefore: optBefore(before.hiddenDr), hiddenAfter: after.hiddenDr,
    }] : []),
    ...(before.evasion != null || after.evasion != null || before.hiddenEvasion != null || after.hiddenEvasion != null ? [{
      key: 'evasion', label: 'Evasion',
      before: optBefore(before.evasion), after: after.evasion,
      hiddenBefore: optBefore(before.hiddenEvasion), hiddenAfter: after.hiddenEvasion,
    }] : []),
    ...(before.accuracy != null || after.accuracy != null ? [{
      key: 'accuracy', label: 'All Accuracy',
      before: optBefore(before.accuracy), after: after.accuracy,
    }] : []),
  ];

  const secondaryRows: { key: string; label: string; before?: number; after?: number; suffix?: string }[] = [
    ...(['all', 'monster', 'dr'] as const)
      .filter(key => current[key] || piece[key])
      .map(key => ({
        key, label: key === 'dr' ? 'Bonus DR' : statNames[key],
        before: current[key], after: piece[key],
      })),
    ...([
      ['hp', 'Max HP', ''],
      ['mp', 'Max MP/WP/SP', ''],
      ['allResistance', 'All Resistance', '%'],
      ['moveSpeedLevel', 'Movement speed level', ''],
      ['monsterDr', 'Monster DR (in bonus DR)', ''],
    ] as const)
      .filter(([key]) => before[key] != null || after[key] != null)
      .map(([key, label, suffix]) => ({
        key, label, before: optBefore(before[key]), after: after[key], suffix,
      })),
  ];

  return <div className="picker-stats-stack">
    {!!projected.length && <div className="picker-projected note">
      <span>Build sheet:</span>
      {projected.map(({ key, label, before: b, after: a }) => <span key={key} className="picker-projected-item">
        {label} <b>{b} → {a}</b> <SignedDelta before={b} after={a}/>
      </span>)}
    </div>}
    {!!sheetItems.length && <div className={'picker-sheet-grid' + (compact ? ' compact' : '')}>
      {sheetItems.map(({ key, ...props }) => <SheetMetric key={key} {...props}/>)}
    </div>}
    {(!!secondaryRows.length || !!extraEffects?.length || !!reformNote) && <div className="picker-section">
      {!compact && <h3 className="picker-section-title">Item effects</h3>}
      <dl className="picker-effect-list">
        {secondaryRows.map(({ key, label, before: b, after: a, suffix = '' }) => {
          const changed = b != null && a != null && b !== a;
          const prefix = a != null && a > 0 && !changed ? '+' : '';
          return <div key={key}>
            <dt>{label}</dt>
            <dd>
              <span>{changed ? `${b}${suffix} → ` : prefix}{a == null ? '—' : `${a}${suffix}`}</span>
              <SignedDelta before={b} after={a} suffix={suffix}/>
            </dd>
          </div>;
        })}
        {extraEffects?.map(([label, value]) => <div key={label}>
          <dt>{label}</dt>
          <dd><span>{value}</span></dd>
        </div>)}
      </dl>
      {reformNote && <p className="note picker-reform-note">{reformNote}</p>}
    </div>}
    {hasTierDetails && <p className="note">
      {afterDetails ? 'Additional stats verified for this enhancement tier at C0.' :
        'Additional stats unavailable for this enhancement tier or Caphras level.'}
    </p>}
  </div>;
}

function SetPreview({ draft, index, piece, current, compact }: {
  draft?: Build; index: number; piece: Piece; current: Piece; compact?: boolean;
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
  return <div className="picker-section picker-sets">
    {!compact && <h3 className="picker-section-title">Set effects</h3>}
    {[...groups].map(([setName, group]) => {
      const highest = group.reduce((max, row) => row.required > max.required ? row : max);
      const beforeCount = previous.get(key(highest))?.pieces ?? 0;
      const afterCount = next.get(key(highest))?.pieces ?? 0;
      return <div key={setName} className="picker-set-group">
        <div className="picker-set-head">
          <strong>{setName}</strong>
          {draft && <span className="note">
            {beforeCount !== afterCount ? `${beforeCount} → ` : ''}{afterCount}/{highest.required}
          </span>}
          {draft && <span className="picker-set-pips" aria-hidden="true">
            {Array.from({ length: highest.required }, (_, i) =>
              <span key={i} className={i < afterCount ? 'active' : undefined}/>)}
          </span>}
        </div>
        <ul className="picker-set-rows">
          {group.map(row => {
            const id = key(row);
            const wasActive = previous.get(id)?.active;
            const isActive = next.get(id)?.active;
            const status = isActive ? wasActive ? 'Active' : 'Activates' : wasActive ? 'Deactivates' : 'Inactive';
            const statusClass = status === 'Activates' ? 'positive' : status === 'Deactivates' ? 'negative' : status === 'Active' ? 'gold' : 'muted';
            const effects = Object.entries(row.effects).map(([stat, value]) => '+' + value + ' ' + effectName(stat));
            return <li key={id} className={!isActive ? 'inactive' : undefined}>
              <span className="picker-set-tier">
                <span>{row.required}-piece</span>
                {draft && <small className={statusClass}>{status}</small>}
              </span>
              <span className="picker-set-effects">{effects.join(', ')}</span>
            </li>;
          })}
        </ul>
      </div>;
    })}
    <p className="note">All active thresholds stack, including across sets.</p>
  </div>;
}

function Picker({ slot, className, choose, query, search, current, region, draft, autoFocus }: {
  slot: number; className: string; choose: (item: Equipment, tier: EquipmentTier) => void;
  query: string; search: (next: string) => void; current: Piece; region: RegionCode; draft?: Build; autoFocus?: boolean;
}) {
  const [sort, setSort] = useState<PickerSort>('catalog');
  const [level, setLevel] = useState('Base');
  const [hovered, setHovered] = useState<number>();
  const [focused, setFocused] = useState<number>();
  const searchInput = useRef<HTMLInputElement>(null);
  const key = 'gear.' + region;
  const [plans] = useStored(key, initial, validators[key]);

  useEffect(() => {
    if (autoFocus) searchInput.current?.focus({ preventScroll: true });
  }, [autoFocus]);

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
  const primaryLevels = levels.filter(label => !isRawPlusLevel(label));
  const rawLevels = levels.filter(isRawPlusLevel);
  const shownLevels = primaryLevels.length ? primaryLevels : levels;
  return <>
    <div className="picker-controls">
      <label className="gear-search">
        <Search size={16}/>
        <input ref={searchInput} type="search" aria-label={'Search ' + slots[slot].label}
          placeholder="Search gear"
          value={query} onChange={e => { search(e.target.value); setLevel('Base'); setHovered(undefined); }}/>
      </label>
      <select aria-label="Sort equipment" value={sort} onChange={e => { setSort(e.target.value as PickerSort); setHovered(undefined); }}>
        {sorts.map(key =>
          <option key={key} value={key}>{pickerSorts[key]}</option>)}
      </select>
    </div>
    {!typedLevel && levels.length > 1 && <div className="picker-level-bar" role="group" aria-label="Enhancement level">
      <div className={'picker-levels' + (shownLevels.length <= 11 ? ' picker-levels-compact' : '')}>
        {shownLevels.map(label => <button key={label} type="button" className="btn small picker-tier-btn" aria-pressed={level === label}
          aria-label={tierAccessibleLabel(label)} title={label}
          onClick={() => { setLevel(label); setHovered(undefined); }}>{tierShortLabel(label)}</button>)}
      </div>
      {primaryLevels.length > 0 && rawLevels.length > 0 && <select className="picker-raw-level"
        aria-label="Raw enhancement level (+1 to +15)"
        data-active={isRawPlusLevel(level) || undefined}
        value={isRawPlusLevel(level) ? level : ''}
        onChange={e => { if (e.target.value) { setLevel(e.target.value); setHovered(undefined); } }}>
        <option value="">+1–+15</option>
        {rawLevels.map(label => <option key={label} value={label}>{label}</option>)}
      </select>}
    </div>}
    {sort === 'popularity' && <p className="note">
      Counts saved {className} builds in {region.toUpperCase()}. Items with the same count follow catalog order.
    </p>}
    {numericSort && <p className="note">Ranks the displayed level at C0. Unavailable stats appear last.</p>}
    <div className="gear-picker" key={query + ':' + level + ':' + sort} onMouseLeave={() => setHovered(undefined)}>
      {items.map(({ item, tier, value }) => <button key={item.id} type="button" onClick={() => choose(item, tier)}
        onMouseEnter={() => setHovered(item.id)} onFocus={() => { setFocused(item.id); setHovered(undefined); }} onBlur={() => setFocused(undefined)}>
        <EquipmentIcon id={item.id}/>
        <span><strong>{name(item)}</strong>
          <small className="note">{[item.tiers.length > 1 ? tier.label : '', tierStats(tier), grades[item.grade]].filter(Boolean).join(' · ')}</small>
        </span>
        {numericSort && sort !== 'ap' ? <span className="note">{value ?? '—'}</span> :
          sort === 'popularity' ? <span className="note">{value}</span> : <ChevronRight size={16} aria-hidden/>}
      </button>)}
      {!items.length && <p className="note">No {className} match.{' '}
        <button type="button" className="text-link" onClick={() => { search(''); setLevel('Base'); }}>Reset filters</button> or enter a custom item.</p>}
    </div>
    {preview && candidate && <div className="picker-preview" aria-live="polite">
      <div className="between">
        <strong>{(preview.item.tiers.length > 1 ? preview.tier.label + ' ' : '') + name(preview.item)}</strong>
        <span className="note">{preview.tier.caphras ? 'Preview at C0' : 'Preview'}</span>
      </div>
      <PieceStats piece={candidate} current={current} compact draft={draft} slot={slot}
        reformNote={preview.item.reform?.replace('Displayed AP', slot === 1 ? 'Displayed AAP' : 'Displayed AP')}/>
      <SetPreview draft={draft} index={slot} piece={candidate} current={current} compact/>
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

function variantShortLabel(item: Equipment) {
  const mat = material(item)?.name;
  if (!mat) return 'Base';
  if (mat.includes('Garmoth')) return 'Garmoth';
  if (mat.includes('Karanda')) return 'Karanda';
  if (mat.includes('Kutum')) return 'Kutum';
  return mat;
}

function Details({ piece, current, index, className, set, draft, openPicker, actions }: {
  piece: Piece; current: Piece; index: number; className: string; set: (p: Piece) => void; draft?: Build;
  openPicker?: () => void; actions?: ReactNode;
}) {
  const { item, tier, step } = resolve(piece.equipment)!;
  const [hoveredLevel, setHoveredLevel] = useState<number>();
  const [focusedLevel, setFocusedLevel] = useState<number>();
  const previewTier = item.tiers.find(t => t.level === (hoveredLevel ?? focusedLevel));
  const previewing = !!previewTier && previewTier !== tier;
  const displayPiece = previewing ? equip(item, previewTier) : piece;
  const compareBase = previewing ? piece : current;
  const displayTier = previewing ? previewTier : tier;
  const variants = [item, ...modifications(item, tier, index, className)].sort((a, b) =>
    Number(!!material(a)) - Number(!!material(b)) ||
    (material(a)?.name ?? name(a)).localeCompare(material(b)?.name ?? name(b)) ||
    a.id - b.id,
  );
  const before = resolve(current.equipment);
  const from = before?.item.id === item.id && before.tier === tier ? before.step?.total ?? 0 : 0;
  const choose = (target: EquipmentTier) => {
    if (target !== tier) set(equip(item, target));
  };
  const setNames = [...new Set(equipmentSetThresholds(displayPiece).map(row => row.name))];
  const itemMeta = [slots[index].label, ...setNames, step ? 'C' + step.level : ''].filter(Boolean).join(' · ');
  const extraEffects: [string, string][] = !weaponApRange(displayPiece) && displayTier.aapMin != null && displayTier.aapMax != null
    ? [['Base AAP range', `${displayTier.aapMin}–${displayTier.aapMax}`]]
    : [];
  const chooseVariant = (to: Equipment) => {
    if (to.id === item.id) return;
    const target = to.tiers.find(t => t.level === tier.level);
    if (!target) return;
    const keep = target.caphras?.find(c => c.level === step?.level);
    set(equip(to, target, keep?.level));
  };
  const primaryTiers = item.tiers.filter(t => !isRawPlusLevel(t.label));
  const rawTiers = item.tiers.filter(t => isRawPlusLevel(t.label));
  const shownTiers = primaryTiers.length ? primaryTiers : item.tiers;

  return <>
    {openPicker ? <button type="button" className="picker-item-trigger" onClick={openPicker}
      aria-label={`Change ${slots[index].label} item: ${name(item)}`}>
      <span className="picker-item-icon">
        <EquipmentIcon id={item.id} size={42} eager/>
        {item.tiers.length > 1 && <span className="picker-item-tier" title={tier.label}>{tierShortLabel(tier.label)}</span>}
      </span>
      <span className="picker-item-copy">
        <strong>{name(item)}</strong>
        <small className="note">{itemMeta}</small>
      </span>
      <ChevronDown size={16} aria-hidden="true" className="picker-item-chevron"/>
    </button> : <div className="gear-object">
      <span className="picker-item-icon">
        <EquipmentIcon id={item.id} size={42} eager/>
        {item.tiers.length > 1 && <span className="picker-item-tier" title={tier.label}>{tierShortLabel(tier.label)}</span>}
      </span>
      <div>
        <strong>{name(item)}</strong>
        <p className="note">{itemMeta}</p>
      </div>
    </div>}
    {variants.length > 1 && <div className="picker-tier-block">
      <div className="between">
        <span className="picker-section-title">Variants</span>
        <span className="note">{material(item)?.name ?? 'Base'}</span>
      </div>
      <div className="picker-variants" role="group" aria-label="Variants">
        {variants.map(v => {
          const label = material(v)?.name ?? name(v);
          return <button key={v.id} type="button" className="picker-variant-btn"
            aria-pressed={v.id === item.id} aria-label={label} title={label}
            onClick={() => chooseVariant(v)}>
            <EquipmentIcon id={v.id} size={28}/>
            <span>{variantShortLabel(v)}</span>
          </button>;
        })}
      </div>
    </div>}
    {item.tiers.length > 1 && <div className="picker-tier-block">
      <div className="between">
        <span className="picker-section-title">Enhancement level</span>
        <span className="note picker-preview-status" aria-live="polite">
          {previewing ? `Previewing ${tierAccessibleLabel(previewTier.label)} vs. ${tierAccessibleLabel(tier.label)}${previewTier.caphras ? ' (C0)' : ''}` : 'Hover or focus a level to preview'}
        </span>
      </div>
      <div className="picker-level-bar" role="group" aria-label="Gear level"
        onMouseLeave={() => setHoveredLevel(undefined)}>
        <div className={'picker-levels' + (shownTiers.length <= 11 ? ' picker-levels-compact' : '')}>
          {shownTiers.map(t => <button key={t.level} type="button" className="btn small picker-tier-btn"
            aria-pressed={tier.level === t.level} aria-label={tierAccessibleLabel(t.label)} title={t.label}
            onMouseEnter={() => setHoveredLevel(t.level)}
            onFocus={() => { setFocusedLevel(t.level); setHoveredLevel(undefined); }}
            onBlur={() => setFocusedLevel(undefined)} onClick={() => choose(t)}>{tierShortLabel(t.label)}</button>)}
        </div>
        {primaryTiers.length > 0 && rawTiers.length > 0 && <select className="picker-raw-level"
          aria-label="Raw enhancement level (+1 to +15)"
          data-active={isRawPlusLevel(tier.label) || undefined}
          value={isRawPlusLevel(tier.label) ? String(tier.level) : ''}
          onChange={e => {
            const target = rawTiers.find(t => String(t.level) === e.target.value);
            if (target) choose(target);
          }}>
          <option value="">+1–+15</option>
          {rawTiers.map(t => <option key={t.level} value={t.level}>{t.label}</option>)}
        </select>}
      </div>
    </div>}
    {actions}
    <PieceStats piece={displayPiece} current={compareBase} draft={draft} slot={index}
      extraEffects={extraEffects}
      reformNote={item.reform ? item.reform.replace('Displayed AP', index === 1 ? 'Displayed AAP' : 'Displayed AP') + '. Included once.' : undefined}/>
    <SetPreview draft={draft} index={index} piece={displayPiece} current={compareBase}/>
    {tier.caphras && <details className="picker-disclosure">
      <summary>
        <span>Caphras</span>
        <span className={step ? 'gold' : 'note'}>{step ? 'C' + step.level : 'C0'}</span>
      </summary>
      <div className="picker-disclosure-body">
        <label className="field">Caphras level
          <select aria-label="Caphras level" value={step?.level ?? 0} onChange={e => set(equip(item, tier, Number(e.target.value)))}>
            <option value="0">C0 &middot; No stones</option>
            {tier.caphras.map(c => <option key={c.level} value={c.level}>C{c.level} &middot; {c.total.toLocaleString()} stones{c.ap ? ' \u00b7 +' + c.ap + ' AP' : ''}{c.aap ? ' \u00b7 +' + c.aap + ' AAP' : ''}{c.dp ? ' \u00b7 +' + c.dp + ' DP' : ''}</option>)}
          </select>
          {step && <span className="note">{step.stones.toLocaleString()} this step &middot; {Math.max(0, step.total - from).toLocaleString()} more stones</span>}
        </label>
      </div>
    </details>}
  </>;
}

function SolareDetails({ selection, piece, current, index, className, choose, openPicker, draft, actions }: {
  selection: Solare; piece: Piece; current: Piece; index: number; className: string; choose: (candidate: Piece) => void;
  openPicker?: () => void; draft?: Build; actions?: ReactNode;
}) {
  const effects: [string, string][] = Object.entries(solareEffects(selection))
    .filter(([, value]) => value != null && value !== 0)
    .map(([stat, value]) => [effectName(stat), (value! > 0 ? '+' : '') + value]);
  const gems = solareGems(index);
  return <>
    {openPicker ? <button type="button" className="picker-item-trigger" onClick={openPicker}
      aria-label={`Change ${slots[index].label} item: ${selection.name}`}>
      <Swords size={28} aria-hidden/>
      <span className="picker-item-copy">
        <strong>{selection.name}</strong>
        <small className="note">Arena of Solare · Free equipment</small>
      </span>
      <ChevronDown size={16} aria-hidden="true" className="picker-item-chevron"/>
    </button> : <div className="gear-object">
      <Swords size={28} aria-hidden/>
      <div>
        <strong>{selection.name}</strong>
        <p className="note">Arena of Solare · Free equipment</p>
      </div>
    </div>}
    {actions}
    <PieceStats piece={piece} current={current} extraEffects={effects} draft={draft} slot={index}/>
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

export function PieceEditor({ index, original, proposed, edit, region, revision, className, plan, back, draft, patch, onPendingChange, pricing }: {
  index: number; original: Piece; proposed?: Piece; edit: (piece: Piece, commit?: boolean) => boolean | void; region: RegionCode; revision?: number;
  className: string; plan: (index: number, p: Piece) => void; back: () => void; draft?: Build; patch?: WorkspaceProps['patch'];
  onPendingChange?: (pending: boolean) => void; pricing?: boolean;
}) {
  const slot = slots[index];
  const explicitTransaction = !!proposed || !!pricing;
  const initialMode = original.equipment || original.solare ? 'equipment' : index < 16 && !hasPiece(original) ? 'picker' : 'custom';
  const [mode, show] = useState(proposed ? 'equipment' : initialMode);
  const [query, search] = useState('');
  const [arena, setArena] = useState(!!(proposed ?? original).solare);
  const [staged, setStaged] = useState(proposed ?? original);
  const [invalid, setInvalid] = useState('');
  const [focusSearch, setFocusSearch] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const pendingRef = useRef(onPendingChange);
  pendingRef.current = onPendingChange;
  const piece = explicitTransaction ? staged : original;
  const customPiece = mode === 'custom' && (piece.equipment || piece.solare) ? empty : piece;
  const gear = resolve(piece.equipment);
  const options = solareOptions(index, className);
  const choosingArena = arena && options.length > 0;
  const changed = explicitTransaction && JSON.stringify(original) !== JSON.stringify(piece);

  useEffect(() => {
    pendingRef.current?.(changed);
  }, [changed]);
  useEffect(() => () => { pendingRef.current?.(false); }, []);
  const trade = pricing ? exchangeFor(original, index, className) : undefined;
  const reform = changed && (ingredients(original, piece) || sameItem(trade?.equipment, piece.equipment));
  const target = pricing && gear && !reform ? (!changed && !piece.cost && !piece.market
    ? gear.item.tiers[gear.tier.level + 1] ?? gear.tier : gear.tier) : undefined;
  const reforgeHand = index < 3 ? reforgeHands[index] : undefined;
  const persistedSovereignId = draft && reforgeHand ? sovereignWeapon(draft, reforgeHand) : undefined;
  const editingEquippedSovereign = !!draft && !!patch && !!reforgeHand && !!gear &&
    persistedSovereignId !== undefined && gear.item.id === persistedSovereignId && original.equipment?.id === persistedSovereignId;
  const tentativeSovereignSwitch = explicitTransaction && !!draft && !!patch && !!reforgeHand && !!gear &&
    gear.item.id !== original.equipment?.id &&
    (persistedSovereignId !== undefined || /^(?:(?:Fiery|Storm Devoured|Earthshaking) )?Sovereign /.test(gear.item.name));
  const pending = piece.market === 'reprice';
  const component = pricing ? ingredients(original, piece) : undefined;
  const request = pricing ? (component?.id ?? (!gear?.step && gear?.tier.market?.id)) : undefined;
  const quotes = usePrices(region, request && mode !== 'picker' ? [request] : []);
  const price = pricing ? priceFor(piece, original, quotes.prices, region) : undefined;
  const link = pricing ? (gear ? gear.tier.market && !gear.step && !changed ? {
    href: gearSearch(region, index, piece.name, revision, piece.equipment), label: 'Market',
  } : null : !piece.solare && piece.name.trim() && !changed ? gearDestination(region, index, piece.name, revision) : null) : null;

  function reset() {
    if (history.state?.gearPreview) history.replaceState(null, '');
    show(initialMode);
    setArena(!!original.solare);
    setStaged(original);
    setInvalid('');
    back();
  }
  function updatePiece(next: Piece) {
    if (explicitTransaction) {
      setStaged(next);
      return true;
    }
    return edit(next, false) !== false;
  }
  function choose(candidate: Piece) {
    const next = sameItem(original.equipment, candidate.equipment) ? original : candidate;
    if (!updatePiece(next)) return;
    setArena(!!candidate.solare);
    setInvalid('');
    show('equipment');
  }
  function focusHead() {
    requestAnimationFrame(() => head.current?.focus({ preventScroll: true }));
  }
  function openPicker() {
    setFocusSearch(true);
    show('picker');
  }

  return <section className="gear-editor stack" onKeyDown={event => {
    if (event.key === 'Escape' && !(event.target instanceof HTMLInputElement && event.target.type === 'search' && query)) reset();
  }}>
    <div className="between">
      <h2 tabIndex={-1} ref={head}>{slot.label}</h2>
      <div className="row">
        {index < 16 && mode === 'picker' && <button type="button" className="btn small" onClick={() => {
          if (explicitTransaction) setStaged({ ...empty, market: 'reprice' });
          show('custom');
          focusHead();
        }}>Custom item</button>}
        {index < 16 && mode === 'custom' && <button type="button" className="btn small" onClick={openPicker}>Browse catalog</button>}
        {hasPiece(original) && <button type="button" className="icon-btn" aria-label={'Clear ' + slot.label}
          title={'Clear ' + slot.label} onClick={() => {
            if (edit({ ...empty }, explicitTransaction) === false) return;
            setStaged({ ...empty });
            setArena(false);
            setInvalid('');
            show(index < 16 ? 'picker' : 'custom');
            if (!explicitTransaction) focusHead();
          }}><X size={16}/></button>}
      </div>
    </div>
    {mode === 'picker' ? <>
      {hasPiece(original) && <span className="note">Equipped &middot; {title(original)}</span>}
      {!!options.length && <div className="row picker-sources" role="group" aria-label="Equipment source">
        <button type="button" className="btn small" aria-pressed={!choosingArena} onClick={() => setArena(false)}>Catalog</button>
        <button type="button" className="btn small" aria-pressed={choosingArena} onClick={() => setArena(true)}>Arena of Solare</button>
      </div>}
      <div className={choosingArena ? undefined : 'stack'} hidden={choosingArena}>
        <Picker slot={index} className={className} query={query} search={search} current={original} region={region} draft={draft}
          autoFocus={focusSearch && !choosingArena}
          choose={(item, tier) => { choose(equip(item, tier)); focusHead(); }}/>
      </div>
      {choosingArena && <div className="gear-picker">
        {options.map(name => <button key={name} type="button" onClick={() => {
          const candidate = piece.solare?.name === name ? piece : original.solare?.name === name ? original :
            solarePiece({ name, gems: ['', ''] });
          if (validSolare(candidate, index, className)) { choose(candidate); focusHead(); }
        }}>
          <Swords size={20} aria-hidden/>
          <strong>{name}</strong>
          <ChevronRight size={16} aria-hidden/>
        </button>)}
      </div>}
      {hasPiece(original) && <div className="row"><button type="button" className="btn" onClick={() => { show('equipment'); focusHead(); }}>Back</button></div>}
    </> : mode === 'equipment' && piece.solare ? <>
      <SolareDetails selection={piece.solare} piece={piece} current={original} index={index} className={className} choose={choose}
        openPicker={index < 16 ? openPicker : undefined} draft={draft}
        actions={changed && <div className="row picker-actions">
          <button type="button" className="btn small primary" disabled={!validSolare(piece, index, className)}
            onClick={() => edit(piece, true)}>{hasPiece(original) ? 'Apply changes' : 'Equip'}</button>
          <button type="button" className="btn small" onClick={reset}>Cancel</button>
        </div>}/>
    </> : <>
      {mode === 'equipment' && gear ? <Details piece={piece} current={original} index={index} className={className} set={choose} draft={draft}
        openPicker={index < 16 ? openPicker : undefined}
        actions={changed && <div className="row picker-actions">
          <button type="button" className="btn small primary" disabled={!!invalid}
            onClick={() => edit(piece, true)}>{hasPiece(original) ? 'Apply changes' : 'Equip'}</button>
          <button type="button" className="btn small" onClick={reset}>Cancel</button>
          {!pending && !sameItem(piece.equipment, original.equipment) &&
            <button type="button" className="btn small" onClick={() => plan(index, piece)}>Compare upgrade</button>}
        </div>}/> :
        <>
          <label className="field">Item name
            <input aria-label={slot.label + ' name'} value={customPiece.name} maxLength={100}
              placeholder="Your item or preset" onChange={e => updatePiece(editPiece(customPiece, { name: e.target.value }))}/>
          </label>
          <div className="gear-inputs">
            {slot.fields.map(stat => <Amount key={stat} label={statNames[stat]} prefix={slot.label}
              value={customPiece[stat]} signed set={n => updatePiece(editPiece(customPiece, { [stat]: n }))}/>)}
          </div>
          <p className="note">Manual stats. Check compatibility and exclude any bonuses already in your sheet.</p>
          {changed && <div className="row picker-actions">
            <button type="button" className="btn small primary" disabled={!!invalid}
              onClick={() => edit(piece, true)}>{hasPiece(original) ? 'Apply changes' : 'Equip'}</button>
            <button type="button" className="btn small" onClick={reset}>Cancel</button>
          </div>}
        </>}
      {mode === 'equipment' && editingEquippedSovereign && draft && patch && reforgeHand && gear && <SovereignReforgeSection
        draft={draft} patch={patch} hand={reforgeHand} equippedItemId={gear.item.id}/>}
      {mode === 'equipment' && tentativeSovereignSwitch && <p className="note">Apply weapon change to edit Sovereign reforges.</p>}
      {pricing && <div className="picker-pricing stack">
        {trade && !changed && <div className="gear-object">
          <EquipmentIcon id={trade.equipment!.id}/>
          <div>
            <button type="button" className="text-link" onClick={() => choose(trade)}>Preview {trade.name}</button>
            <p className="note">Clorince takes this item. Keeps its cup. No extra silver listed.</p>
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
                setStaged(editPiece(piece, changes));
              }}/>
          </label>
          <button type="button" className="btn" aria-pressed={!pending && !piece.cost} onClick={() => {
            setInvalid(''); setStaged(editPiece(piece, { cost: 0 }));
          }}>Owned &middot; 0</button>
        </div>
        {invalid && pending && <p className="negative">Enter a whole amount up to {maxCost.toLocaleString()}.</p>}
        {price ? <div className="between">
          <span className="note">{component ? component.count.toLocaleString() + ' x ' + component.name +
            (original.cost ? ' + prior cost' : '') : 'Market'} &middot; {region.toUpperCase()} {quotes.stale ? 'cached ' : ''}
            {new Date(quotes.at!).toLocaleTimeString()} &middot; {price.currentStock.toLocaleString()} in stock</span>
          <button type="button" className="btn small" onClick={() => { setStaged(price.quoted); setInvalid(''); }}>
            Use {price.quoted.cost.toLocaleString()}
          </button>
        </div> : request ? <p className="note">{quotes.pending ? 'Checking regional prices...' : <>No exact price. <button type="button" className="text-link" onClick={quotes.retry}>Retry</button></>}</p>
          : gear && pending && <p className="note">No exact listing. Enter the full cost or mark owned.</p>}
        {piece.market && piece.market !== 'reprice' && <p className="note">{region.toUpperCase()} Market &middot; {listingTitle(piece.market)}</p>}
        {(link || (gear && target)) && <div className="row note">
          {link && <a className="text-link" href={link.href}>{link.label}</a>}
          {gear && target && <TargetLinks region={region} item={gear.item} tier={target} slot={index} revision={revision}
            keep={() => {
              if (changed) history.replaceState({ gearPreview: { region, slot: index, revision, piece } }, '');
            }}/>}
        </div>}
      </div>}
    </>}
  </section>;
}
