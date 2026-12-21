import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { Diamond, Gem, Hexagon, Layers, Package, Plus, Sparkles, ArrowRight, Backpack, BookOpen, Check, MapPin, Moon, Save, Shield, Shirt, Sun, Sword, Swords } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import { formatSilver } from '../lib/format';
import { useGrindSummary } from '../grind/summary';
import { timeToGoal } from '../grind/grindDuration';
import {
  blank, budgetGap, empty, initial, levels, limit, maxCost, revise, saveBuild,
  sheetBreakdown, slots, totals, type Build, type Piece,
} from './model';
import { validPlans, validators } from './validation';
import { applyQuote, gearOffer, listingTitle } from './quote';
import { EquipmentIcon } from './EquipmentIcon';
import { changeClass, resolve, sameItem } from './equipment';
import { estimateOffer } from './estimates';
import { gearClasses } from './catalog';
import { characterNameLimit, characterNotesLimit } from './character';
import { PieceEditor, Amount, hasPiece, pieceSummary, statNames } from './PieceEditor';
import { allRewards } from './rewards';
import { journalEffects, journalSelection } from './progress';
import { activePreset, presetReplacesSlot } from './presets';
import { auxiliarySlots, reforgePositions, sovereignWeapon, toggleAuxiliaryBuff, type AuxiliarySlot } from './auxiliary';
import Milestones from './Milestones';
import ProgressPanel from './ProgressPanel';
import PresetPanel from './PresetPanel';
import CharacterPanel from './CharacterPanel';
import AuxiliaryPanel from './AuxiliaryPanel';
import Inspector from './Inspector';
import ComparisonPanel from './ComparisonPanel';
import ReferencePanel from './ReferencePanel';
import ExportPanel from './ExportPanel';
import LifeGearPanel from './LifeGearPanel';
import type { WorkspaceProps } from './workspace';
import './gear.css';

function Delta({ current, original }: { current: number | null; original?: number | null }) {
  if (current === null || original == null || original === current) return null;
  const diff = current - original;
  return <span className={diff > 0 ? 'positive' : 'negative'}> ({diff > 0 ? '+' : ''}{diff})</span>;
}

function Threshold({ value, next, unit, bonus }: {
  value: number; next?: [number, number]; unit: string; bonus: string;
}) {
  return <span className="note">
    {next ? `+${next[0] - value} ${unit} to ${next[0]} for ${next[1]}${bonus}` : 'Last listed bracket'}
  </span>;
}

type Summary = ReturnType<typeof totals>;
const primaryViews = [
  ['equipment', 'Equipment'], ['journals', 'Journals'], ['crystals', 'Crystals'],
  ['consumables', 'Consumables'], ['addons', 'Addons'],
] as const;
const otherViews = [
  ['artifacts', 'Artifacts'], ['character', 'Character'], ['passives', 'Passives'], ['treasures', 'Treasures'],
  ['compare', 'Compare builds'], ['pve', 'PvE comparison'], ['pvp', 'PvP comparison'],
  ['brackets', 'Brackets'], ['caps', 'Caps'], ['upgrades', 'Upgrades'], ['export', 'Export'],
] as const;
const views = [...primaryViews, ...otherViews];
type View = typeof views[number][0] | 'life';
const compactGear = '(max-width:820px)';

function gearParams() {
  const hash = location.hash;
  const query = hash.indexOf('?');
  return new URLSearchParams(query < 0 ? '' : hash.slice(query + 1));
}

function viewLink(view: View) {
  const params = gearParams();
  params.set('view', view);
  return '#/gear?' + params;
}

function gearScore(stats: Summary) {
  return Math.floor((stats.ap + stats.aap) / 2) + stats.dp;
}
function Brackets({ stats, base }: { stats: Summary; base?: Summary }) {
  return <div className="gear-brackets">
    {(['ap', 'aap'] as const).map(key => {
      const field = key === 'ap' ? 'main' : 'awakening';
      const { bonus, next, monster } = stats[field];
      const unit = statNames[key];
      const Icon = key === 'ap' ? Sword : Swords;
      return <div key={key}>
        <strong className="value"><Icon size={18} aria-hidden="true"/>{stats[key]} {unit}<Delta current={stats[key]} original={base?.[key]}/></strong>
        {!base && !stats[key] ? <span className="note">Enter {unit} for bonuses</span> :
          bonus === null || stats[key] < 0 ? <span className="negative">Outside 0-450 {unit}</span> : <>
          <span className="gold">+{bonus} bonus AP<Delta current={bonus} original={base?.[field].bonus}/></span>
          <Threshold value={stats[key]} next={next} unit={unit} bonus=" bonus AP"/>
          <span>+{monster} monster AP<Delta current={monster} original={base?.[field].monster}/></span>
          <span className="note">{stats[key] < 310 ? 'Starts at 310 ' + unit :
            stats[key] === 450 ? 'Last listed bracket' : '+' + (stats[key] < 400 ? 8 : 16) + ' per next ' + unit}</span>
        </>}
      </div>;
    })}
    <div>
      <strong className="value"><Shield size={18} aria-hidden="true"/>{stats.dp} DP<Delta current={stats.dp} original={base?.dp}/></strong>
      {!base && !stats.dp ? <span className="note">Enter DP for bonuses</span> :
        stats.defense.bonus === null || stats.dp < 0 ? <span className="negative">Outside 0-531 DP</span> : <>
        <span className="gold">+{stats.defense.bonus} DR<Delta current={stats.defense.bonus} original={base?.defense.bonus}/></span>
        <Threshold value={stats.dp} next={stats.defense.next} unit="DP" bonus=" DR"/>
        <span>{stats.defense.rate.bonus}% DR rate<Delta current={stats.defense.rate.bonus} original={base?.defense.rate.bonus}/></span>
        <Threshold value={stats.dp} next={stats.defense.rate.next} unit="DP" bonus="% DR rate"/>
      </>}
    </div>
  </div>;
}

const art = [
  'new_step_1_item_1.webp', 'new_step_1_item_2.webp', 'new_step_1_item_3.webp',
  '719897.png', '719898.png', '719899.png', '719900.png',
  '11697.png', '12294.png', '12140.png', '12140.png', '11894.png', '11894.png',
];
const extras = [Gem, Hexagon, Hexagon, Sparkles, Diamond];
// The diagram is clockwise from the upper right. Its IDs index the saved build.
const wheelSlots = [
  [4, 65, 10], [9, 82, 21], [10, 90, 35], [15, 90, 50],
  [5, 90, 65], [7, 82, 79], [2, 65, 89], [1, 50, 91],
  [0, 35, 89], [8, 18, 79], [6, 10, 65], [14, 10, 50],
  [12, 10, 35], [11, 18, 21], [3, 35, 10], [13, 50, 50],
];
const presetSlots = [16, 17];
const wheelBuffs = [
  ['sun', 'Sun', 43, 26, Sun],
  ['moon', 'Moon', 57, 26, Moon],
  ['book', 'Book', 30, 49, BookOpen],
  ['back', 'Back', 70, 49, Backpack],
] as const;
const wheelOutfits = [
  ['outfitHelmet', 'Helmet', Shirt],
  ['outfitArmor', 'Armor', Shirt],
  ['outfitGloves', 'Gloves', Shirt],
  ['outfitShoes', 'Shoes', Shirt],
] as const;
const weaponReforgeHand = ['main', 'awakening', 'offhand'] as const;

const romanTiers: Record<string, string> = {
  PRI: 'I', DUO: 'II', TRI: 'III', TET: 'IV', PEN: 'V',
  HEX: 'VI', SEP: 'VII', OCT: 'VIII', NOV: 'IX', DEC: 'X',
};

function tileBadge(level?: string, caphras?: number) {
  if (caphras) return 'C' + caphras;
  if (!level || level === 'Base') return undefined;
  return romanTiers[level] ?? level;
}

function formatComponent(value: number) {
  if (!value) return '—';
  return (value > 0 ? '+' : '−') + Math.abs(value);
}

function auxiliarySummary(draft: Build) {
  const aux = draft.auxiliary;
  const equipped = (Object.keys(auxiliarySlots) as AuxiliarySlot[]).filter(slot => Boolean(aux?.[slot])).length;
  const buffs = [aux?.sun && 'Sun', aux?.moon && 'Moon'].filter(Boolean) as string[];
  const parts: string[] = [];
  if (equipped) parts.push(`${equipped} ${equipped === 1 ? 'slot' : 'slots'}`);
  if (buffs.length) parts.push(buffs.join(' & '));
  return parts.length ? parts.join(' · ') : 'None configured';
}

function GearArt({ index }: { index: number }) {
  const [failed, setFailed] = useState(false);
  const Fallback = extras[index - 13] ?? Package;
  return art[index] && !failed
    ? <img src={'/bdo/gear/' + art[index]} alt="" onError={() => setFailed(true)}/>
    : <Fallback aria-hidden size={24}/>;
}

function Workbench({ draft, patch, patchPiece, base, region, start, plan, ref, view, activate, buildControls, beforeEditor,
  afterEditor, inspector, auxiliarySlot, auxiliaryOpen, requestAuxiliary, upgradesExpanded, toggleUpgrades }: {
  draft: Build; patch: (build: Partial<Build>) => void; patchPiece: (slot: number, piece: Piece) => void;
  base?: Summary; region: ToolProps['region']; start: number;
  plan: (index: number, p: Piece) => boolean; ref: Ref<(slot: number, proposed?: Piece, pricing?: boolean) => void>;
  view: View; activate: () => void; buildControls: ReactNode; beforeEditor: ReactNode;
  afterEditor: ReactNode; inspector: ReactNode;
  auxiliarySlot?: AuxiliarySlot; auxiliaryOpen: boolean; requestAuxiliary: (slot: AuxiliarySlot) => void;
  upgradesExpanded: boolean; toggleUpgrades: () => void;
}) {
  const [index, setIndex] = useState(start);
  const [editorVersion, setEditorVersion] = useState(0);
  const [pricingMode, setPricingMode] = useState(false);
  const className = draft.className ?? 'Warrior';
  const sheet = index < 0;
  const life = view === 'life';
  const stage = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const center = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingEdit = useRef(false);
  const onPendingChange = useCallback((pending: boolean) => { pendingEdit.current = pending; }, []);
  const [suggestion, suggest] = useState<Piece>();
  const [outside, setOutside] = useState(false);
  useImperativeHandle(ref, () => (slot: number, proposed?: Piece, pricing = false) => choose(slot, proposed, true, pricing));
  useEffect(() => {
    if (!wheel.current || !('IntersectionObserver' in window)) return;
    // Keep the return action available when focusing a price or zooming
    // leaves the top slots off screen.
    const threshold = .95;
    const observer = new IntersectionObserver(([entry]) => setOutside(entry.intersectionRatio < threshold),
      { threshold });
    observer.observe(wheel.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (view === 'equipment' || !window.matchMedia(compactGear).matches) return;
    center.current?.focus({ preventScroll: true });
    center.current?.scrollIntoView({ block: 'start' });
  }, [view]);

  function choose(i: number, proposed?: Piece, focus = false, pricing = false) {
    if (pendingEdit.current && (i !== index || pricing !== pricingMode) && view === 'equipment' &&
      !window.confirm('Discard unapplied equipment changes? Cancel to keep editing and choose Apply.')) return;
    if (i !== index || pricing !== pricingMode) pendingEdit.current = false;
    suggest(proposed);
    setPricingMode(pricing);
    setIndex(i);
    if (view !== 'equipment') activate();
    const params = gearParams();
    if (!params.has('price')) {
      params.set('slot', String(i));
      history.replaceState(proposed ? history.state : null, '', '#/gear?' + params);
    }
    if (focus || view !== 'equipment' || window.matchMedia(compactGear).matches) {
      requestAnimationFrame(() => {
        editor.current?.focus({ preventScroll: true });
        editor.current?.scrollIntoView({ block: 'start' });
      });
    }
  }
  function backToSlots() {
    const control = stage.current?.querySelector<HTMLButtonElement>(
      '.gear-tile[aria-pressed=true], .gear-manual-preset[aria-pressed=true], .gear-sheet-toggle[aria-pressed=true]',
    );
    control?.focus({ preventScroll: true });
    stage.current?.scrollIntoView({ block: 'start' });
    control?.scrollIntoView({ block: 'nearest' });
  }
  const stats = totals(draft);
  const breakdown = sheetBreakdown(draft);
  const used = draft.pieces.filter(hasPiece).length;
  const hasSheet = !!(draft.ap || draft.aap || draft.dp);
  const family = sheet ? journalEffects(journalSelection(draft)) : {};
  const presetSlotsInUse = [14, 15, ...presetSlots].filter(slot => presetReplacesSlot(draft, slot));
  const usesPreset = presetSlotsInUse.includes(index);
  function onWheelKeyDown(pos: number, event: KeyboardEvent<HTMLButtonElement>) {
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (pos + 1) % wheelSlots.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (pos - 1 + wheelSlots.length) % wheelSlots.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = wheelSlots.length - 1;
    if (next < 0) return;
    event.preventDefault();
    tileRefs.current[next]?.focus();
  }
  function edit(piece: Piece, commit = false) {
    if (!usesPreset && !used && hasSheet && !window.confirm('Equipped stats are added to your entered sheet. Continue only if this item is excluded from those values.')) return false;
    pendingEdit.current = false;
    if (commit) {
      suggest(undefined);
      setPricingMode(false);
    }
    patchPiece(index, piece);
    if (commit) {
      if (window.matchMedia(compactGear).matches) backToSlots();
      else requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
    }
    return true;
  }
  return <section className={'gear-work' + (life ? ' gear-work-life' : '')} aria-label="Gear workbench">
    <div className="gear-navigation">
      <nav className="gear-mode-nav" aria-label="Gear type">
        <a className="btn small" href={viewLink('equipment')} aria-current={!life ? 'page' : undefined}>Combat gear</a>
        <a className="btn small" href={viewLink('life')} aria-current={life ? 'page' : undefined}>Life skill gear</a>
      </nav>
      {!life && <nav className="gear-combat-nav" aria-label="Combat gear views">
        {primaryViews.map(([id, label]) => <a key={id} href={viewLink(id)} className="gear-nav-tab"
          aria-current={view === id ? 'page' : undefined}>{label}</a>)}
        <select aria-label="Other gear views" value={otherViews.some(([id]) => id === view) ? view : ''}
          onChange={event => {
            const next = event.target.value;
            if (next) location.hash = viewLink(next as View);
          }}>
          <option value="" disabled>More views</option>
          {otherViews.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </nav>}
      {!life && (view === 'equipment' || view === 'upgrades') && <button type="button"
        className={'btn small gear-nav-upgrades' + (upgradesExpanded ? ' active' : '')}
        aria-expanded={upgradesExpanded} onClick={toggleUpgrades}>
        {upgradesExpanded ? 'Hide upgrades' : 'Find upgrades'} <ArrowRight size={13} aria-hidden="true"/>
      </button>}
    </div>
    <aside className="panel gear-stage stack" ref={stage} aria-label={life ? 'Builds' : 'Character and builds'}>
      {!life && <>
        <div className="gear-character">
          <details>
            <summary>
              <strong>{draft.character?.name?.trim() || 'Character'}</strong>
              <span className="note">{className}</span>
            </summary>
            <div className="gear-character-fields">
              <label className="field">Character name
                <input value={draft.character?.name ?? ''} maxLength={characterNameLimit}
                  onChange={event => patch({ character: { ...draft.character, name: event.target.value } })}/>
              </label>
              <label className="field">Character class
                <select value={className} onChange={event => {
                  const next = event.target.value;
                  const { pieces, removed } = changeClass(draft, next);
                  if (removed.length && !window.confirm('Switch to ' + next + ' and unequip ' + removed.join(', ') +
                    ' from the draft? Saved builds stay intact.')) return;
                  suggest(undefined);
                  patch({ pieces, className: next });
                }}>
                  {gearClasses.map(c => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">Build notes
                <textarea value={draft.character?.notes ?? ''} maxLength={characterNotesLimit} rows={2}
                  onChange={event => patch({ character: { ...draft.character, notes: event.target.value } })}/>
              </label>
            </div>
          </details>
          <button className={'btn small gear-sheet-toggle' + (sheet && view === 'equipment' ? ' active' : '')}
            aria-pressed={sheet && view === 'equipment'} onClick={() => choose(sheet && view === 'equipment' ? 0 : -1)}>
            {sheet && view === 'equipment' ? 'Equipment' : 'Sheet stats'}
          </button>
        </div>
        <div className="gear-wheel" ref={wheel} role="group" aria-label="Equipment slots">
          {wheelSlots.map(([i, left, top], pos) => {
            const slot = slots[i];
            const piece = draft.pieces[i];
            const fromPreset = presetSlotsInUse.includes(i);
            const isEmpty = !hasPiece(piece);
            const entry = resolve(piece.equipment);
            const level = entry?.tier.label ?? (slot.item && levels.find(v => piece.name === v + ' ' + slot.item));
            const badge = tileBadge(level, entry?.step?.level);
            const reforgeHand = i <= 2 ? weaponReforgeHand[i] : undefined;
            const reforgeWeaponId = reforgeHand ? sovereignWeapon(draft, reforgeHand) : undefined;
            const reforgeStones = reforgeHand && reforgeWeaponId !== undefined
              ? (draft.auxiliary?.reforges?.[reforgeHand]?.itemId === reforgeWeaponId
                ? draft.auxiliary.reforges[reforgeHand]!.stones
                : reforgePositions.map(() => null))
              : undefined;
            const reforgeCount = reforgeStones ? reforgeStones.filter(Boolean).length : 0;
            const text = (fromPreset ? 'Uses active artifact preset. Saved slot: ' : '') + pieceSummary(piece) +
              (reforgeStones ? ` · ${reforgeCount}/${reforgePositions.length} reforges` : '');
            return <button key={i} ref={el => { tileRefs.current[pos] = el; }} type="button"
              style={{ left: left + '%', top: top + '%' }} aria-pressed={view === 'equipment' && index === i}
              data-grade={!isEmpty && entry ? entry.item.grade : undefined}
              className={'gear-tile' + (isEmpty ? ' empty' : '')}
              title={slot.label + ' / ' + text} aria-label={slot.label + ': ' + text}
              onClick={() => choose(i)} onKeyDown={event => onWheelKeyDown(pos, event)}>
              {entry ? <EquipmentIcon id={entry.item.id}/> : isEmpty || level ? <GearArt index={i}/> : <Package size={22} aria-hidden/>}
              {reforgeStones && <span className="gear-reforge-pips" aria-hidden="true">
                {reforgeStones.map((stone, idx) => <i key={idx} className={stone ? 'filled' : undefined}/>)}
              </span>}
              {fromPreset ? <Layers size={13} aria-hidden="true" className="gear-preset-mark"/> :
                isEmpty ? <Plus size={13} className="gear-add"/> : badge && <small>{badge}</small>}
            </button>;
          })}
          {wheelBuffs.map(([slot, shortLabel, left, top, Icon]) => {
            const style = { left: left + '%', top: top + '%' };
            if (slot === 'sun' || slot === 'moon') {
              const bonus = slot === 'sun' ? '+1 AP and AAP' : '+1 DP when available';
              const active = !!draft.auxiliary?.[slot];
              return <button key={slot} type="button" className="gear-wheel-utility gear-wheel-pin" style={style}
                aria-pressed={active} title={shortLabel + ' · ' + bonus} aria-label={shortLabel + ' · ' + bonus}
                onClick={() => patch({ auxiliary: toggleAuxiliaryBuff(draft.auxiliary, slot) })}>
                <Icon size={14} aria-hidden="true"/>
              </button>;
            }
            const label = auxiliarySlots[slot];
            const saved = draft.auxiliary?.[slot];
            const description = saved ? saved.name || 'Manual entry' : 'Empty';
            return <button key={slot} type="button" className="gear-wheel-utility gear-wheel-pin" style={style}
              data-equipped={!!saved} aria-expanded={view === 'equipment' && auxiliaryOpen && auxiliarySlot === slot}
              aria-label={label + ': ' + description} title={label + ' / ' + description}
              onClick={() => requestAuxiliary(slot)}>
              <Icon size={14} aria-hidden="true"/>
            </button>;
          })}
          <div className="gear-wheel-outfits" role="group" aria-label="Outfit slots">
            {wheelOutfits.map(([slot, shortLabel, Icon]) => {
              const label = auxiliarySlots[slot];
              const saved = draft.auxiliary?.[slot];
              const description = saved ? saved.name || 'Manual entry' : 'Empty';
              return <button key={slot} type="button" className="gear-wheel-utility"
                data-equipped={!!saved} aria-expanded={view === 'equipment' && auxiliaryOpen && auxiliarySlot === slot}
                aria-label={label + ': ' + description} title={label + ' / ' + description}
                onClick={() => requestAuxiliary(slot)}>
                <Icon size={13} aria-hidden="true"/><span className="sr-only">{shortLabel}</span>
              </button>;
            })}
          </div>
        </div>
        <div className="gear-statline-card">
          <div className="gear-statline">
            {(['ap','aap','dp'] as const).map(key => {
              const threshold = (key === 'ap' ? stats.main : key === 'aap' ? stats.awakening : stats.defense).next;
              return <div key={key} className="gear-stat-cell">
                <span className="gear-stat-label">{statNames[key]}</span>
                <strong>{stats[key]}<Delta original={base?.[key]} current={stats[key]}/></strong>
                {threshold && (!!stats[key] || !!base?.[key]) && <span className="note gear-stat-next"
                  aria-label={`+${threshold[0] - stats[key]} ${statNames[key]} to ${threshold[0]} bracket`}>
                  +{threshold[0] - stats[key]} → {threshold[0]}
                </span>}
              </div>;
            })}
            <div className="gear-stat-cell">
              <span className="gear-stat-label">GS</span>
              <strong aria-label={gearScore(stats) + ' gear score'}>
                {gearScore(stats)}<Delta current={gearScore(stats)} original={base && gearScore(base)}/>
              </strong>
            </div>
          </div>
          <details className="gear-breakdown">
            <summary>Sheet breakdown{breakdown.length ? ` (${breakdown.length})` : ''}</summary>
            {breakdown.length ? <div className="gear-breakdown-scroll">
              <table className="gear-breakdown-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">AP</th>
                    <th scope="col">AAP</th>
                    <th scope="col">DP</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map(row => <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{formatComponent(row.ap)}</td>
                    <td>{formatComponent(row.aap)}</td>
                    <td>{formatComponent(row.dp)}</td>
                  </tr>)}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td>{stats.ap}</td>
                    <td>{stats.aap}</td>
                    <td>{stats.dp}</td>
                  </tr>
                </tfoot>
              </table>
            </div> : <p className="note">Add equipment, base stats, or journals to see sheet components.</p>}
          </details>
        </div>
        <div className="gear-extras">
          {presetSlots.map(i => {
            const { label } = slots[i];
            const fromPreset = presetSlotsInUse.includes(i);
            const target = i === 17 ? 'crystals' : 'artifacts';
            const active = activePreset(draft, target);
            const Icon = fromPreset ? Layers : extras[i - 13];
            return <a key={i} className="btn gear-preset" href={viewLink(target)} aria-current={view === target ? 'page' : undefined}>
              <Icon size={14} aria-hidden="true" className={fromPreset ? 'gear-preset-source' : undefined}/>
              <span>{label}{active && <small className="note">{active.name}</small>}</span>
            </a>;
          })}
        </div>
        <details className="gear-manual-disclosure">
          <summary>Manual preset stats{presetSlots.some(i => hasPiece(draft.pieces[i])) ? ' · Entered' : ''}</summary>
          <div className="gear-extras">
            {presetSlots.map(i => {
              const { label } = slots[i];
              const summary = pieceSummary(draft.pieces[i]);
              return <button key={i} type="button" className="btn small gear-manual-preset" aria-pressed={view === 'equipment' && index === i}
                title={label + ' / ' + summary} aria-label={label + ' manual stats: ' + summary} onClick={() => choose(i)}>
                {hasPiece(draft.pieces[i]) && <Check size={12} aria-hidden="true"/>}{label}
              </button>;
            })}
          </div>
        </details>
        {!!presetSlotsInUse.length && <span className="note gear-preset-key">
          <Layers size={12} aria-hidden="true"/> Uses active preset
        </span>}
      </>}
      {buildControls}
    </aside>
    <div className="stack gear-center" ref={center} tabIndex={-1} role="group"
      aria-label={life ? 'Life skill gear' : views.find(([id]) => id === view)?.[1]}>
      {beforeEditor}
      {view === 'equipment' && <div className="panel gear-side" ref={editor} tabIndex={-1} role="group"
        aria-label={sheet ? 'Sheet stats' : slots[index].label}>
        <div className={'gear-mobile-bar' + (outside ? ' is-outside' : '')}>
          <button type="button" className="btn small gear-return" onClick={backToSlots}>Back to slots</button>
          <div className="gear-mobile-stats" aria-label="Build stats">
            <span><b>{stats.ap}</b> AP</span>
            <span><b>{stats.aap}</b> AAP</span>
            <span><b>{stats.dp}</b> DP</span>
            <span><b>{gearScore(stats)}</b> GS</span>
          </div>
        </div>
        {usesPreset ? <p className="note gear-additive">
          The active {index === 17 ? 'crystal' : 'artifact'} preset supplies this slot’s stats and costs.
          {' '}Changes here are saved for when the preset stops supplying the slot.
          {' '}<a className="text-link" href={viewLink(index === 17 ? 'crystals' : 'artifacts')}>Manage preset</a>
        </p> : !sheet && hasSheet && <p className="note gear-additive">Adding items to {draft.ap} AP / {draft.aap} AAP / {draft.dp} DP. Exclude equipped stats from your sheet entry.</p>}
        {sheet ? <div className="stack gear-editor">
          <h2>{used ? 'Manual sheet base' : 'Enter character stats'}</h2>
          <p className="note">Entering any nonzero base AP, AAP, or DP replaces automatic starting and level stats for all three.
            {' '}Set all three to 0 to restore automatic points. Equipped gear, selected rewards, and server buffs are added separately—exclude them here.</p>
          <div className="gear-base">
            <Amount label="Base AP" value={draft.ap} set={ap => patch({ ap })}/>
            <Amount label="Base AAP" value={draft.aap} set={aap => patch({ aap })}/>
            <Amount label="Base DP" value={draft.dp} set={dp => patch({ dp })}/>
          </div>
          <h2>Family bonuses</h2>
          <p className="note">+{family.ap ?? 0} AP / +{family.dp ?? 0} DP from selected journals. Exclude these rewards from your base stats.</p>
          <div className="row">
            <a className="btn small" href={viewLink('journals')}>Edit journals</a>
          </div>
        </div> : <PieceEditor index={index}
          key={index + ':' + className + ':' + editorVersion + ':' + JSON.stringify(suggestion) + ':' + (pricingMode ? '1' : '0')}
          proposed={suggestion} original={draft.pieces[index]} draft={draft} patch={patch} region={region}
          revision={draft.revision} edit={edit} className={className} onPendingChange={onPendingChange} pricing={pricingMode}
          back={() => { pendingEdit.current = false; suggest(undefined); setPricingMode(false); backToSlots(); }}
          plan={(slot, piece) => {
            if (!plan(slot, piece)) return;
            pendingEdit.current = false;
            suggest(undefined);
            setPricingMode(false);
            setEditorVersion(version => version + 1);
          }}/>}
      </div>}
      {afterEditor}
    </div>
    {!life && <aside className="gear-inspector-rail" aria-label="Inspector">{inspector}</aside>}
  </section>;
}

function Compare({ draft, original }: { draft: Build; original: Build }) {
  const different = slots.flatMap((slot, i) => {
    const current = draft.pieces[i], before = original.pieces[i];
    return current.equipment?.caphras !== before.equipment?.caphras ||
      current.equipment?.id !== before.equipment?.id || (current.market === 'reprice') !== (before.market === 'reprice') ||
      (Object.keys(empty) as (keyof Piece)[]).some(k => current[k] !== before[k]) ?
      [{ slot: slot.label, from: pieceSummary(before), to: pieceSummary(current) }] : [];
  });
  const base = (b: Build) => `${b.ap} AP · ${b.aap} AAP · ${b.dp} DP`;
  if (draft.className !== original.className || draft.claimed?.join() !== original.claimed?.join()) {
    const character = (b: Build) => [b.className ?? 'Warrior', ...(b.claimed ?? []).map(id => allRewards.find(r => r.id === id)?.name)].join(' / ');
    different.unshift({ slot: 'Character', from: character(original), to: character(draft) });
  }
  if (base(draft) !== base(original)) different.unshift({ slot: 'Base', from: base(original), to: base(draft) });
  const current = totals(draft).cost, previous = totals(original).cost;
  const costDelta = current === null || previous === null ? null : current - previous;
  return <section className="panel stack">
    <div className="between">
      <h2>Changes from {original.name}</h2>
      {costDelta === null ? <span>Price needed to compare costs</span> :
        <span>{costDelta > 0 ? '+' : ''}{formatSilver(costDelta)} silver in planned costs</span>}
    </div>
    {different.length ? <div className="gear-compare">
      <strong>Slot</strong><strong>{original.name}</strong><strong>Draft</strong>
      {different.map(row => <div key={row.slot}>
        <strong>{row.slot}</strong><span className="muted">{row.from}</span><span>{row.to}</span>
      </div>)}
    </div> : <p className="note">Same loadout. Edit your draft to compare upgrades.</p>}
  </section>;
}

export default function Gear(props: ToolProps) {
  if (props.params.has('share')) return <ExportPanel draft={blank()} builds={[]} patch={() => {}}
    region={props.region} params={props.params} view="export"/>;
  return <GearDraft {...props}/>;
}

function GearDraft({ region, params }: ToolProps) {
  const [plans, save] = useStored('gear.' + region, initial, validators['gear.' + region]);
  const { draft, compare, builds, budget } = plans;
  const [view, setView] = useState<View>(() => params.get('view') === 'life'
    ? 'life' : views.find(([id]) => id === params.get('view'))?.[0] ?? 'equipment');
  const [expanded, toggle] = useState(view === 'upgrades' || params.has('spot') || params.has('target'));
  const planner = useRef<HTMLDivElement>(null);
  const [revision, resetSelection] = useState(0);
  const [message, setMessage] = useState('');
  const [auxiliaryRequest, setAuxiliaryRequest] = useState<{ slot: AuxiliarySlot; version: number }>();
  const [auxiliarySlot, setAuxiliarySlot] = useState<AuxiliarySlot>();
  const [auxiliaryOpen, setAuxiliaryOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const auxiliaryDisclosure = useRef<HTMLDetailsElement>(null);
  const openSlot = useRef<(slot: number, proposed?: Piece, pricing?: boolean) => void>(null);
  const selected = builds.find(b => b.name === compare);
  const stats = totals(draft);
  const originalStats = selected && totals(selected);
  const showBrackets = Boolean(originalStats || stats.ap || stats.aap || stats.dp || stats.monster || stats.dr || stats.all);
  const { silverPerHour, partial } = useGrindSummary(region);
  const gap = budgetGap(stats.cost, budget, silverPerHour);
  const estimate = estimateOffer(params, region, draft);
  const [handled, dismiss] = useState(false);
  const offer = gearOffer(params, region, draft);
  const currentParams = gearParams();
  const slot = Number(currentParams.get('slot'));
  const start = currentParams.getAll('slot').length === 1 && currentParams.get('slot') === String(slot) && (slot === -1 || slots[slot]) ? slot : 0;
  useEffect(() => {
    if (view !== 'equipment') return;
    const saved = history.state?.gearPreview;
    if (saved && saved.region === region && saved.revision === draft.revision && Number.isInteger(saved.slot) && slots[saved.slot] &&
        saved.piece?.equipment && validPlans({ ...initial, draft: { ...draft,
          pieces: draft.pieces.map((p, i) => i === saved.slot ? saved.piece : p) } }, region)) {
      openSlot.current?.(saved.slot, saved.piece, true);
      return;
    }
    if (!params.has('slot') || ['price', 'piece', 'target', 'spot', 'estimate'].some(k => params.has(k)) ||
        !window.matchMedia(compactGear).matches) return;
    openSlot.current?.(start);
  }, []); // Hash navigation remounts this tool.

  function navigate(view: View) {
    history.replaceState(history.state, '', viewLink(view));
    setView(view);
  }
  function requestAuxiliary(slot: AuxiliarySlot) {
    if (view !== 'equipment') navigate('equipment');
    setAuxiliaryOpen(true);
    setAuxiliarySlot(slot);
    setAuxiliaryRequest(prev => ({ slot, version: (prev?.version ?? 0) + 1 }));
    requestAnimationFrame(() => {
      auxiliaryDisclosure.current?.scrollIntoView({ block: 'nearest' });
    });
  }

  function patch(changes: Partial<Build>) {
    setMessage('');
    save(p => ({ ...p, draft: revise(p.draft, changes) }));
  }
  function patchPiece(slotIndex: number, piece: Piece) {
    setMessage('');
    save(p => ({ ...p, draft: revise(p.draft, { pieces: p.draft.pieces.map((old, i) => i === slotIndex ? piece : old) }) }));
  }
  function load(build: Build) {
    if (JSON.stringify({ ...draft, revision: undefined }) !== JSON.stringify(blank()) &&
        !window.confirm('Replace the current draft? Saved builds will stay intact.')) return;
    setMessage('');
    save(p => ({ ...p, draft: revise({ ...structuredClone(build), revision: p.draft.revision }, {}) }));
    setAuxiliaryRequest(undefined);
    setAuxiliarySlot(undefined);
    resetSelection(value => value + 1);
  }

  function storeBuild() {
    const next = saveBuild(plans);
    setMessage(next !== plans ? 'Saved ' + draft.name.trim() + '.' :
      builds.length === limit ? 'Delete a saved build to make space.' : 'Enter a new, unique build name.');
    if (next !== plans) save(next);
  }

  function renameOrClone(build: Build, copy: boolean) {
    if (copy && builds.length === limit) {
      setMessage('Delete a saved build to make space.');
      return;
    }
    const name = window.prompt(copy ? 'Name for the copied build' : 'New build name',
      copy ? build.name.slice(0, 55) + ' copy' : build.name)?.trim();
    if (name === undefined || !copy && name === build.name) return;
    if (!name || name.length > 60 || builds.some(b => (copy || b !== build) && b.name.toLowerCase() === name.toLowerCase())) {
      setMessage('Enter a unique build name of up to 60 characters.');
      return;
    }
    const snapshot = { ...structuredClone(build), name };
    save(p => ({
      ...p,
      builds: copy ? [snapshot, ...p.builds] : p.builds.map(b => b.name === build.name ? snapshot : b),
      compare: !copy && p.compare === build.name ? name : p.compare,
    }));
    setMessage(copy ? 'Copied ' + build.name + ' to ' + name + '.' : 'Renamed build to ' + name + '.');
  }

  function deleteBuild(build: Build) {
    if (!window.confirm('Delete saved build "' + build.name + '"?')) return;
    save(p => ({
      ...p,
      builds: p.builds.filter(b => b.name !== build.name),
      compare: p.compare === build.name ? '' : p.compare,
    }));
    setMessage('Deleted ' + build.name + '.');
  }
  function plan(index: number, piece: Piece, estimate?: true) {
    const className = draft.className ?? 'Warrior';
    const options = (plans.options ?? []).filter(o => o.className !== className || o.slot !== index || o.estimate !== estimate ||
      !sameItem(o.piece.equipment, piece.equipment));
    if (options.length >= 60) {
      window.alert('Remove an earlier comparison to add more.');
      return false;
    }
    save({ ...plans, options: [...options, { slot: index, piece, className, estimate }] });
    if (estimate) dismiss(true);
    if (view !== 'equipment' && view !== 'upgrades') navigate('upgrades');
    toggle(true);
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'start' }));
    return true;
  }
  function apply(build: Build, fund: boolean) {
    const next = revise(draft, build);
    const cost = totals(next).cost;
    save({ ...plans, draft: next });
    toggle(false);
    setAuxiliaryRequest(undefined);
    setAuxiliarySlot(undefined);
    resetSelection(value => value + 1);
    if (fund && cost) location.hash = '#/grind?goal=' + cost + '&region=' + region + '&from=gear&rev=' + next.revision;
  }
  const workspace: WorkspaceProps = { draft, builds, patch, region, params: currentParams, view };
  const buildControls = <div className="gear-builds stack">
    <form className="gear-build-form" onSubmit={event => { event.preventDefault(); storeBuild(); }}>
      <input aria-label="Draft name" value={draft.name} maxLength={60} required placeholder="Build name"
        onChange={event => patch({ name: event.target.value })}/>
      <button className="btn small primary" title="Save snapshot"><Save size={13} aria-hidden="true"/> Save</button>
      <button type="button" className="btn small" onClick={() => load(blank())}>New</button>
    </form>
    {builds.length > 0 && <ul aria-label="Saved builds">
      {builds.map(build => {
        const summary = totals(build);
        const comparing = compare === build.name;
        return <li key={build.name} className={'gear-build-row' + (comparing ? ' gear-build-comparing' : '')}>
          <div className="gear-build-main">
            <button type="button" className="text-link gear-build-load" onClick={() => load(build)}>
              <strong>{build.name}</strong>
              {view !== 'life' && <span className="note">{build.className ?? 'Warrior'} · {summary.ap} AP · {summary.aap} AAP · {summary.dp} DP</span>}
            </button>
            {view !== 'life' && <span className="gear-build-gs">{gearScore(summary)} <small>GS</small></span>}
          </div>
          <details className="gear-build-actions">
            <summary aria-label={'Actions for ' + build.name}>Actions</summary>
            <div className="row">
              <button type="button" className="btn small" aria-pressed={comparing}
                onClick={() => save(p => ({ ...p, compare: comparing ? '' : build.name }))}>{comparing ? 'Comparing' : 'Compare'}</button>
              <button type="button" className="btn small" onClick={() => renameOrClone(build, false)}>Rename</button>
              <button type="button" className="btn small" onClick={() => renameOrClone(build, true)}>Clone</button>
              <button type="button" className="btn small" onClick={() => deleteBuild(build)}>Delete</button>
            </div>
          </details>
        </li>;
      })}
    </ul>}
    {message && <p className="note" role="status">{message}</p>}
  </div>;

  const beforeEditor = (view === 'upgrades' || (view === 'equipment' && expanded)) && <div ref={planner}>
      <Milestones plans={plans} region={region} params={currentParams} expanded={expanded} toggle={toggle} apply={apply}
        changeLimits={limits => save(p => ({ ...p, draft: { ...p.draft, limits } }))}
        setBudget={budget => save({ ...plans, budget })} edit={(i, p) => openSlot.current?.(i, p, true)}
        remove={i => save({ ...plans, options: plans.options?.filter((_, j) => i !== j) })}
        silverPerHour={silverPerHour} partial={partial}/>
    </div>;
  const budgetSummary = stats.cost === null
    ? `Price needed (${stats.missing.length})`
    : stats.cost === 0
      ? '0 planned'
      : gap?.shortfall
        ? `${formatSilver(stats.cost)} planned · ${formatSilver(gap.shortfall)} needed`
        : `${formatSilver(stats.cost)} planned · Within budget`;
  const budgetBody = <>
      <div className="between">
        <span className="note">Compare planned slot costs with available silver.</span>
        <div className="row">
          <a className="text-link" href="#/enhance">Enhancement</a>
          <a className="text-link" href="#/crons">Crons</a>
          <a className="text-link" href="#/caphras">Caphras</a>
        </div>
      </div>
      <div className="fields gear-budget">
        <Amount value={budget} max={slots.length * maxCost} label="Available silver" set={budget => save({ ...plans, budget })}/>
        {stats.cost === null || !gap ? <div>
          <div className="row"><span role="status">Price needed for</span>
            {stats.missing.map(i => <button key={i} className="btn small" onClick={() => openSlot.current?.(i, undefined, true)}>
              {slots[i].label}
            </button>)}
          </div>
          <p className="note">Enter a cost or mark owned to see your total and shortfall.</p>
        </div> : <>
        <div>
          <div className="note">Planned expenses</div>
          <strong className="value">{stats.cost.toLocaleString()}</strong>
        </div>
        <div>
          <div className="note">{gap.shortfall ? 'Still needed' : 'Silver left'}</div>
          <strong className={'value ' + (gap.shortfall ? 'gold' : 'positive')}>{Math.abs(stats.cost - budget).toLocaleString()}</strong>
        </div>
        </>}
      </div>
      {stats.cost !== null && stats.cost > 0 && gap && <div className="between">
        <span className="note">{!gap.shortfall ? 'Within budget.' : gap.hours === null ?
          'Log a profitable grind session to estimate time.' :
          `${timeToGoal(gap.hours)} at ${formatSilver(silverPerHour)} silver/h from your log.`}
          {partial && gap.hours !== null && ' Partial rate. Check missing loot or supply values.'}</span>
        <a className="btn primary" href={`#/grind?goal=${stats.cost}&region=${region}&from=gear&rev=${draft.revision ?? 0}`}>Use total as grind goal <ArrowRight size={14}/></a>
      </div>}
    </>;
  const budgetPanel = <section className="panel stack">
      <h2>Upgrade budget</h2>
      {budgetBody}
    </section>;
  const afterEditor = (() => {
    switch (view) {
      case 'equipment': return <>
        <details className="panel gear-disclosure" ref={auxiliaryDisclosure} open={auxiliaryOpen}
          onToggle={event => setAuxiliaryOpen(event.currentTarget.open)}>
          <summary className="gear-disclosure-summary">
            <strong>Auxiliary equipment</strong>
            <span className="note">{auxiliarySummary(draft)}</span>
          </summary>
          <div className="gear-disclosure-body">
            <AuxiliaryPanel {...workspace} requestedSlot={auxiliaryRequest?.slot} requestVersion={auxiliaryRequest?.version}
              onSlotChange={setAuxiliarySlot}/>
          </div>
        </details>
        <details className="panel gear-disclosure" open={budgetOpen}
          onToggle={event => setBudgetOpen(event.currentTarget.open)}>
          <summary className="gear-disclosure-summary">
            <strong>Upgrade budget</strong>
            <span className="note">{budgetSummary}</span>
          </summary>
          <div className="gear-disclosure-body stack">
            {budgetBody}
          </div>
        </details>
      </>;
      case 'life': return <LifeGearPanel {...workspace}/>;
      case 'journals':
      case 'passives':
      case 'treasures': return <ProgressPanel {...workspace}/>;
      case 'crystals':
      case 'consumables':
      case 'addons':
      case 'artifacts': return <PresetPanel {...workspace}/>;
      case 'character': return <CharacterPanel {...workspace}/>;
      case 'compare': return <><ComparisonPanel {...workspace}/>{selected && <Compare draft={draft} original={selected}/>}</>;
      case 'pve':
      case 'pvp': return <ComparisonPanel {...workspace}/>;
      case 'brackets': return <>
        <ReferencePanel {...workspace}/>
        {showBrackets && <details className="panel">
          <summary>Draft bonuses and grind spot links</summary>
          <div className="stack">
            <span className="note">Extras / {stats.all} all AP / {stats.monster} monster AP / {stats.dr} DR</span>
            <Brackets stats={stats} base={originalStats}/>
            <div className="between gear-links">
              <p className="note">PC NA/EU · Bracket data checked 19 Dec 2026. Other servers may differ.</p>
              <div className="row">
                {(['ap','aap'] as const).map(key => stats[key] > 0 && stats[key] <= 450 && stats.dp >= 0 && stats.dp <= 531 &&
                  <a key={key} className="btn small" href={`#/spots?ap=${stats[key]}&dp=${stats.dp}`}>
                    <MapPin size={14}/>{statNames[key]} spots
                  </a>)}
              </div>
            </div>
          </div>
        </details>}
      </>;
      case 'caps': return <ReferencePanel {...workspace}/>;
      case 'upgrades': return <>{budgetPanel}<ReferencePanel {...workspace}/></>;
      case 'export': return <ExportPanel {...workspace}/>;
    }
  })();
  return <div className="stack gear">
    {view !== 'life' && !handled && params.has('estimate') && <section className="panel stack">
      {estimate?.slots.length ? <>
        <div className="gear-object">
          <EquipmentIcon id={estimate.piece.equipment!.id} size={42}/>
          <div><h2>{estimate.piece.name}</h2><strong className="gold">{estimate.piece.cost.toLocaleString()} silver</strong> expected</div>
        </div>
        <p className="note">Enhancement average for one level in {region.toUpperCase()}. Uses the supplied stacks, pity and costs. Adds to the current slot expense. Actual attempts may cost more.</p>
        <div className="row">
          {estimate.slots.map(i => <button key={i} className="btn primary" onClick={() => plan(i, estimate.piece, true)}>
            Compare {slots[i].label.toLowerCase()}
          </button>)}
          <button className="btn" onClick={() => dismiss(true)}>Cancel</button>
        </div>
      </> : <p role="alert">This estimate needs the same region and draft with a priced item one level below the target.
        {' '}<button className="text-link" onClick={() => dismiss(true)}>Dismiss</button></p>}
    </section>}
    {view !== 'life' && (params.has('price') || params.has('piece') || params.has('sid')) && (offer ? <section className="panel stack">
      <div className="row">
        <EquipmentIcon id={offer.id} eager/>
        <div><h2>{listingTitle(offer)}</h2><p>{region.toUpperCase()} base price · {offer.price.toLocaleString()} silver</p></div>
      </div>
      <p>{offer.label} · {offer.name} · {draft.pieces[offer.slot].market === 'reprice'
        ? 'Price needed' : 'current cost ' + draft.pieces[offer.slot].cost.toLocaleString()}</p>
      {offer.manual && <p className="gold">Custom item. Check that the listing and enhancement match before using this price.</p>}
      <div className="row">
        <button className="btn primary" onClick={() => {
          // A different tab may have replaced this draft since render.
          let applied = false;
          save(current => {
            const draft = applyQuote(params, region, current.draft);
            applied = draft !== current.draft;
            return { ...current, draft };
          });
          if (applied) location.hash = '#/gear?slot=' + offer.slot;
        }}>{offer.manual ? 'Use price for custom item' : 'Use as planned cost'}</button>
        <a className="btn" href={'#/gear?slot=' + offer.slot}>
          {draft.pieces[offer.slot].market === 'reprice' ? 'Cancel' : 'Keep current cost'}
        </a>
      </div>
    </section> : <p className="panel" role="alert">This price does not match the listing, region or current draft.
      {' '}<a href={'#/gear?slot=' + start} className="text-link">Back to {slots[start]?.label ?? 'sheet'} to check the price</a></p>)}
    <Workbench key={revision} ref={openSlot} draft={draft} patch={patch} patchPiece={patchPiece} base={originalStats} region={region}
      start={start} plan={plan} view={view} activate={() => navigate('equipment')} buildControls={buildControls}
      beforeEditor={beforeEditor} afterEditor={afterEditor} inspector={<Inspector {...workspace}/>}
      auxiliarySlot={auxiliarySlot} auxiliaryOpen={auxiliaryOpen} requestAuxiliary={requestAuxiliary}
      upgradesExpanded={expanded} toggleUpgrades={() => {
        const next = !expanded;
        toggle(next);
        if (next) requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'start' }));
      }}/>
  </div>;
}
