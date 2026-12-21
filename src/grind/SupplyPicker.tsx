import { useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, ChevronUp, Package, Pencil, Plus, RefreshCw, X } from 'lucide-react';
import { DropControls } from './DropControls';
import { dropDefaults, tentLevel, type DropSetup } from './dropBuffs';
import { spotLoot } from './rates';
import { SPOTS } from './spots';
import { Modal } from '../components/Controls';
import { formatRelativeTime } from '../lib/format';
import { grindDuration } from './grindDuration';
import { shortSilver } from './receipt';
import { itemFor, matchesSupply, SUPPLIES } from './catalog';
import { addSupply, autoUses, makePreset, MAX_NAME, MAX_PRESET_NAME, MAX_SUPPLIES, MAX_UNIT,
  MAX_USES, recall, supplyTotals } from './supplies';
import type { Supply, SupplyItem, SupplyPreset, SupplyPricing } from './supplyTypes';

type Props = {
  spotId?: string;
  buffs?: DropSetup;
  setBuffs: (setup: DropSetup) => void;
  plan?: DropSetup;
  lines: Supply[];
  durationMs: number;
  onChange: (lines: Supply[]) => void;
  presets?: SupplyPreset[];
  savePreset?: (preset: SupplyPreset) => void;
  last?: Supply[];
  pricing: SupplyPricing;
  defaultOpen?: boolean;
};

const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)');
function subscribePhone(notify: () => void) {
  if (!phone) return () => {};
  phone.addEventListener('change', notify);
  return () => phone.removeEventListener('change', notify);
}

export function SupplyIcon({ line, size = 32 }: { line: Pick<Supply, 'key'>; size?: number }) {
  const icon = itemFor(line.key)?.icon;
  const [failed, setFailed] = useState<string>();
  return <span className="supply-icon" data-camp={icon?.endsWith('/camp.png') ? line.key : undefined} aria-hidden style={{ width: size, height: size }}>
    {icon && failed !== icon ? <img src={icon} width={size} height={size} alt="" onError={() => setFailed(icon)}/> :
      <Package size={size * .6}/>}
  </span>;
}

const available = SUPPLIES.filter(item => item.group !== 'Potions');
const activeLine = (line: Supply) => itemFor(line.key)?.group !== 'Potions';
function groupsFor(spotId?: string) {
  const species = spotLoot(spotId ?? '')?.species;
  const preferred = species && species !== 'Normal' ? 'harmony-' + species.toLowerCase() : 'harmony';
  return [...new Set(available.map(item => item.group))].map(group => ({
    group, items: available.filter(item => item.group === group)
      .sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred)),
  }));
}

function Catalog({ grouped, lines, tile, entry }: {
  grouped: ReturnType<typeof groupsFor>;
  lines: Supply[]; tile: (item: SupplyItem) => React.ReactNode; entry: (line: Supply) => React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);
  const searching = !!query.trim();
  const results = searching ? grouped.map(({ group, items }) => ({
    group, items: items.filter(item => matchesSupply(item, query)),
  })) : grouped;
  const count = results.reduce((n, group) => n + group.items.length, 0);
  return <div className="supply-catalog">
    <input type="search" aria-label="Find supplies" placeholder="Find supplies" value={query}
      onChange={event => setQuery(event.target.value)}/>
    {searching && <p className="note" role="status">{count
      ? count + (count === 1 ? ' match' : ' matches') : 'No matches. Try a shorter name or add a custom item.'}</p>}
    {results.map(({ group, items }) => {
      if (!items.length) return null;
      const more = expanded.includes(group);
      const full = more || searching;
      return <section key={group} className="supply-group">
        <div className={'supply-options' + (full ? ' expanded' : '')}>
          <div>
            <h3>{group}</h3>
            {!searching && items.length > 4 && <button className="text-link" aria-expanded={more}
              onClick={() => setExpanded(more ? expanded.filter(name => name !== group) : [...expanded, group])}>
              {more ? 'Show less' : 'All ' + items.length}
            </button>}
          </div>
          <div className="supply-shelf">{(full ? items : items.slice(0, 4)).map(tile)}</div>
        </div>
        {!searching && lines.filter(line => itemFor(line.key)?.group === group).map(entry)}
      </section>;
    })}
    {searching && lines.filter(line => itemFor(line.key)).map(entry)}
  </div>;
}

export function SupplyPicker({ spotId, buffs, setBuffs, plan, lines, durationMs, onChange, presets = [], savePreset, last, pricing, defaultOpen = true }: Props) {
  const grouped = groupsFor(spotId);
  const effects = { ...dropDefaults, ...buffs, camp: tentLevel(lines) };
  const zone = SPOTS.find(s => s.id === spotId);
  const compact = useSyncExternalStore(subscribePhone, () => phone && phone.matches, () => false);
  const [open, setOpen] = useState(defaultOpen);
  const [chosen, setChosen] = useState<number>();
  const [browse, setBrowse] = useState(false);
  const [slot, setSlot] = useState<number>();
  const [custom, setCustom] = useState(false);
  const [notice, setNotice] = useState('');
  const { total, partial } = supplyTotals(lines);
  const selection = recall(lines, 0);
  const matches = presets.filter(p => selection.length && p.lines.filter(activeLine).length === selection.length && p.lines.filter(activeLine).every(l =>
    selection.some(current => current.key === l.key && current.source === l.source && current.unit === l.unit)));
  const active = matches.find(p => p.slot === chosen) ?? matches[0];

  function toggle(item: SupplyItem, selected?: Supply) {
    if (selected) {
      onChange(lines.filter(line => line !== selected));
      setNotice('');
      return;
    }
    const next = addSupply(lines, item, durationMs);
    const removed = lines.filter(line => !next.includes(line));
    setNotice(removed.length ? item.name + ' replaced ' + removed.map(line => line.name).join(', ') + '.' : '');
    onChange(next);
  }
  function apply(saved: Supply[], slot?: number) {
    setChosen(slot);
    const items = saved.filter(activeLine);
    onChange(recall(items, durationMs));
    setNotice(items.length < saved.length ? 'Legacy potion charges stay on the original run.' : '');
    setOpen(false);
  }
  function tile(item: SupplyItem) {
    const selected = lines.find(line => line.key === item.key);
    const time = item.minutes ? grindDuration(item.minutes * 60_000) : item.vendor === 0 ? 'Infinite' : 'Count';
    const label = item.shortName ?? item.name;
    return <button key={item.key} aria-label={item.name + ', ' + label + ' ' + time}
      title={[item.name, time, item.note].filter(Boolean).join(' / ')}
      aria-pressed={!!selected} onClick={() => toggle(item, selected)}>
      <SupplyIcon line={item} size={40}/>
      {selected && <Check size={18}/>}
      <span>{label}</span>{' '}<small>{time}</small>
    </button>;
  }
  function entry(line: Supply) {
    return <SupplyEntry key={line.key} line={line} pricing={pricing} durationMs={durationMs}
      change={updated => {
        setNotice('');
        onChange(updated ? lines.map(other => other === line ? updated : other) : lines.filter(other => other !== line));
      }}/>;
  }

  return <section className="supply-picker" aria-label="Buffs and supplies">
    <div className="between">
      <h2>Buffs &amp; supplies</h2>
      <button className={'btn small' + (!open ? ' supply-choose' : '')} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <>Hide items <ChevronUp size={15}/></> : <>Choose items <ChevronDown size={15}/></>}
      </button>
    </div>
    <DropControls region={pricing.region} zone={zone?.name} edania={zone?.area === 'Edania'} supplies={lines}
      setup={effects} set={setBuffs} historical={!savePreset}/>
    {plan && JSON.stringify(plan) !== JSON.stringify(effects) &&
      <button className="text-link" onClick={() => setBuffs(plan)}>Use planned buffs{plan.camp > 0 && plan.camp !== effects.camp ? ' + Luck (' + plan.camp * 10 + 'M/h)' : ''}</button>}
    {savePreset && <div className="supply-presets">
      <button className={'btn small' + (!lines.length ? ' active' : '')} aria-pressed={!lines.length}
        onClick={() => { setChosen(undefined); onChange([]); setNotice(''); }}>Off</button>
      {[1, 2, 3].map(n => {
        const preset = presets.find(p => p.slot === n);
        const current = active?.slot === n;
        return <button key={n} className={'btn small' + (current ? ' active' : '')} aria-pressed={preset && current}
          title={preset ? preset.lines.map(l => l.name).join(', ') : 'Select items to save this preset'}
          aria-label={preset ? 'Use preset ' + n + ' ' + preset.name : 'Save preset ' + n}
          disabled={!preset && !lines.length} onClick={() => preset ? apply(preset.lines, n) : setSlot(n)}>
          {preset ? <span>{n} {preset.name}</span> : <><Plus size={13}/><span>Preset {n}</span></>}
        </button>;
      })}
    </div>}
    {savePreset && ((!!lines.length && !!presets.length) || !!last?.length) && <div className="row">
      {!!last?.length && <button className="btn small" onClick={() => apply(last)}>Use last supplies</button>}
      {!!lines.length && !!presets.length && <button className="btn small" onClick={() => setSlot(active?.slot ?? chosen ?? presets[0].slot)}>
        <Pencil size={14}/>Edit presets</button>}
    </div>}
    <div className="between supply-total" role="status">
      <span>{!lines.length && savePreset && !presets.length ? 'Pick items to save a preset' : lines.length + ' selected'}</span>
      <strong className={partial ? 'gold' : ''}>{partial && 'Partial / '}{total.toLocaleString()} silver</strong>
    </div>
    {notice && <p className="gold note" role="status">{notice}</p>}
    {open && compact && <div className="supply-compact">
      {!browse && <div className="supply-shelf">{grouped.flatMap(({ group, items }) => items.slice(0, group === 'Draughts & elixirs' ? 2 : 1)).map(tile)}</div>}
      <button className="btn small" aria-expanded={browse} onClick={() => setBrowse(!browse)}>
        {browse ? 'Quick picks' : 'Browse all ' + available.length + ' items'}
        {browse ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}
      </button>
    </div>}
    {open && (!compact || browse) ? <Catalog grouped={grouped} lines={lines.filter(activeLine)} tile={tile} entry={entry}/> :
      lines.filter(line => activeLine(line) && itemFor(line.key)).map(entry)}
    {lines.filter(line => !itemFor(line.key) || !activeLine(line)).map(entry)}
    {lines.length >= MAX_SUPPLIES && <p className="gold note">Remove an item before adding more.</p>}
    <div className="between">
      <button className="btn small" disabled={lines.length >= MAX_SUPPLIES}
        onClick={() => setCustom(true)}><Plus size={15}/>Custom item</button>
      {lines.some(l => itemFor(l.key)?.marketId) && <button className="btn small ghost"
        disabled={pricing.loading} onClick={pricing.refresh}><RefreshCw size={14}/>
        {pricing.loading ? 'Checking...' : 'Refresh prices'}</button>}
    </div>
    {pricing.error && <p className="gold note" role="status">{pricing.error}</p>}
    {slot && savePreset && <PresetEditor initial={slot} presets={presets} lines={lines}
      close={() => setSlot(undefined)} save={preset => { setChosen(preset.slot); savePreset(preset); }}/>}
    {custom && <CustomItem close={() => setCustom(false)} add={line => onChange([...lines, line])}/>}
  </section>;
}

function SupplyEntry({ line, pricing, durationMs, change }: {
  line: Supply; pricing: SupplyPricing; durationMs: number; change: (line?: Supply) => void;
}) {
  const { uses, unit, automatic, minutes, name, source, checkedAt } = line;
  const item = itemFor(line.key);
  const [editing, setEditing] = useState(uses === null);
  const [cleared, setCleared] = useState(false);
  const stale = source === 'stale' || (checkedAt !== undefined && Date.now() - checkedAt >= 30 * 60_000);
  const missing = uses === null || (uses > 0 && unit === null);
  const reusable = item?.vendor === 0;
  const subtotal = (uses ?? 0) * (unit ?? 0);
  function price(unit: number | null) {
    // A quote can arrive between deleting the old value and typing a new one.
    setCleared(unit === null);
    change({ ...line, unit, checkedAt: undefined, source: unit === null ? 'missing' : unit === 0 ? 'free' : 'manual' });
  }
  return <div className="supply-entry">
    <div className="supply-line">
      {reusable ? <div className="supply-infinite"><SupplyIcon line={line}/><strong>{name}</strong><small>Reusable / Free</small></div> :
      <button aria-expanded={editing} onClick={() => setEditing(!editing)}>
        <SupplyIcon line={line}/>
        <span className="supply-label"><strong>{name}</strong>
          <small className={missing || stale ? 'gold' : ''}>
            {automatic ? 'Auto ' : ''}{uses ?? '?'} x <span>{unit?.toLocaleString() ?? '?'}</span> / {stale ? 'stale market' : source}
          </small>
        </span>
        <strong className={missing ? 'gold' : ''}>{missing ? (uses === null ? 'Set count' : 'Set price') : shortSilver(subtotal)}</strong>
        <Pencil size={14}/>
      </button>}
      <button className="icon-btn" aria-label={'Remove ' + name} onClick={() => change()}><X size={17}/></button>
    </div>
    {editing && !reusable && <div className="supply-edit">
      <label className="field">Count
        <input onFocus={e => e.currentTarget.select()} aria-label={name + ' count'} inputMode="numeric" value={uses ?? ''} placeholder="Used"
          onChange={e => {
            const raw = e.target.value;
            if (/^\d*$/.test(raw)) change({ ...line, uses: raw ? Math.min(MAX_USES, Number(raw)) : null, automatic: false });
          }}/>
      </label>
      <label className="field">Silver each
        <input onFocus={e => e.currentTarget.select()} aria-label={name + ' silver each'} inputMode="numeric" value={cleared ? '' : unit ?? ''} placeholder="Price"
          onBlur={() => setCleared(false)}
          onChange={e => {
            const raw = e.target.value;
            if (/^\d*$/.test(raw)) price(raw ? Math.min(MAX_UNIT, Number(raw)) : null);
          }}/>
      </label>
      <div className="row">
        {!!minutes && <button className={'btn small' + (automatic ? ' active' : '')} aria-pressed={automatic}
          onClick={() => change({ ...line, uses: autoUses(minutes, durationMs), automatic: true })}>Auto / {grindDuration(minutes * 60_000)}</button>}
        <button className={'btn small' + (source === 'free' ? ' active' : '')} aria-pressed={source === 'free'}
          onClick={() => price(0)}>Free</button>
        {(item?.marketId || !!item?.vendor) && <button className="btn small" onClick={() => pricing.reset(line.key)}>
          {item.marketId ? 'Use market' : 'Use vendor'}</button>}
        <button className="btn small" onClick={() => setEditing(false)}>Done</button>
      </div>
      <div className="note">
        {!missing && <p>{subtotal.toLocaleString()} silver total</p>}
        {checkedAt !== undefined && <p>{pricing.region.toUpperCase()} market / {formatRelativeTime(checkedAt / 1000)}</p>}
        {!!minutes && <p>Auto counts one use at the start and another every {grindDuration(minutes * 60_000)} while the run continues.</p>}
        {item?.note}
      </div>
    </div>}
  </div>;
}

function PresetEditor({ initial, presets, lines, close, save }: {
  initial: number; presets: SupplyPreset[]; lines: Supply[]; close: () => void; save: (preset: SupplyPreset) => void;
}) {
  const [slot, setSlot] = useState(initial);
  const existing = presets.find(p => p.slot === slot);
  const [name, setName] = useState(existing?.name ?? '');
  return <Modal title="Save preset" close={close}>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      if (!name.trim() || !lines.length) return;
      save(makePreset(slot, name, lines));
      close();
    }}>
      <label className="field">Preset slot<select value={slot} onChange={event => {
        const n = Number(event.target.value);
        setSlot(n);
        setName(presets.find(p => p.slot === n)?.name ?? '');
      }}>
        {[1, 2, 3].map(n => <option key={n} value={n}>{n} / {presets.find(p => p.slot === n)?.name ?? 'Empty'}</option>)}
      </select></label>
      <label className="field">Preset name<input maxLength={MAX_PRESET_NAME} value={name} onChange={event => setName(event.target.value)}/></label>
      <p>{lines.map(line => line.name).join(', ')}</p>
      <p className="note">Keeps manual prices and free items. Each run resets counts and checks market prices.</p>
      {existing && <p className="gold">This replaces {existing.name} in slot {slot}.</p>}
      <button className="btn primary" disabled={!name.trim() || !lines.length}>{existing ? 'Replace preset' : 'Save preset'}</button>
    </form>
  </Modal>;
}

function CustomItem({ close, add }: { close: () => void; add: (line: Supply) => void }) {
  return <Modal title="Custom supply" close={close}>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const name = String(data.get('name')).trim();
      const unit = Number(data.get('unit'));
      if (!name) return;
      add({ key: 'custom-' + crypto.getRandomValues(new Uint32Array(3)).join('-'), name, unit, uses: Number(data.get('count')),
        automatic: false, source: unit ? 'manual' : 'free' });
      close();
    }}>
      <label className="field">Item name<input name="name" required pattern=".*\S.*" maxLength={MAX_NAME}/></label>
      <div className="fields">
        <label className="field">Count<input name="count" required type="number" inputMode="numeric" min={0} max={MAX_USES}/></label>
        <label className="field">Silver each<input name="unit" required type="number" inputMode="numeric" min={0} max={MAX_UNIT} placeholder="0 if free"/></label>
      </div>
      <button className="btn primary">Add supply</button>
    </form>
  </Modal>;
}
