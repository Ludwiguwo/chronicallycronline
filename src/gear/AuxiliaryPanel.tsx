import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, Moon, Package, Shirt, Sun, X } from 'lucide-react';
import { formatSilver } from '../lib/format';
import {
  auxiliarySlots, auxiliaryStats, maxAuxiliaryCost, maxAuxiliaryEffect,
  reforgeById, reforgeOptions, reforgePositions, reforgeSource, sovereignWeapon, toggleAuxiliaryBuff,
  type AuxiliaryItem, type AuxiliarySlot, type AuxiliaryStat, type ReforgeHand, type ReforgePosition,
  type ReforgeStone,
} from './auxiliary';
import type { WorkspaceProps } from './workspace';
import './auxiliary.css';

const slots = Object.keys(auxiliarySlots) as AuxiliarySlot[];
const stats = Object.keys(auxiliaryStats) as AuxiliaryStat[];
const icons = {
  book: BookOpen, back: Package, outfitHelmet: Shirt, outfitArmor: Shirt,
  outfitGloves: Shirt, outfitShoes: Shirt,
};
const warriorOutfit: Partial<Record<AuxiliarySlot, string>> = {
  outfitHelmet: '[Warrior] Goyen Helmet',
  outfitArmor: '[Warrior] Goyen Armor',
  outfitGloves: '[Warrior] Goyen Gloves',
  outfitShoes: '[Warrior] Goyen Shoes',
};
const bookChoices = [
  'Adventurer’s Tome',
  'Chenga Tome',
  ...['I', 'II', 'III', 'IV', 'V'].map(rank => 'Undying Crow ' + rank),
  'Elion’s Tome',
];
const serverBuffs = [
  { key: 'sun', label: 'Sun', info: '+1 AP and AAP', icon: Sun },
  { key: 'moon', label: 'Moon', info: '+1 DP when available', icon: Moon },
] as const;
const empty: AuxiliaryItem = { name: '', effects: {}, cost: null };

function NumberField({ label, ariaLabel, placeholder, value, max, signed = false, change }: {
  label?: string; ariaLabel?: string; placeholder?: string; value: number | null; max: number; signed?: boolean; change: (value: number | null) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  return <label className="field">{label}
    <input type="text" inputMode={signed ? 'decimal' : 'numeric'}
      aria-label={ariaLabel} placeholder={placeholder}
      value={text ?? value?.toString() ?? ''} aria-invalid={invalid || undefined}
      aria-describedby={invalid ? errorId : undefined}
      onChange={event => {
        const raw = event.target.value;
        setText(raw);
        if (!raw) {
          setInvalid(false);
          change(null);
          return;
        }
        const amount = Number(raw);
        const valid = (signed ? /^-?(?:\d+(?:\.\d+)?|\.\d+)$/ : /^\d+$/).test(raw) &&
          Math.abs(amount) <= max;
        setInvalid(!valid);
        if (valid) change(amount);
      }}
      onBlur={() => { setText(null); setInvalid(false); }}/>
    {invalid && <span id={errorId} className="note">
      {signed ? 'Enter a number from −9,999 to 9,999.' : 'Enter a whole silver amount up to 50 trillion.'}
    </span>}
  </label>;
}

function shortReforgeName(name: string) {
  return name.replace(/^(HAN )?Reforge Stone - /, '$1');
}

function reforgeBonus(effect: string) {
  const plus = effect.lastIndexOf('+');
  return plus >= 0 ? effect.slice(plus) : effect;
}

export function SovereignReforgeSection({
  draft,
  patch,
  hand,
  equippedItemId,
}: Pick<WorkspaceProps, 'draft' | 'patch'> & {
  hand: ReforgeHand;
  equippedItemId: number;
}) {
  const itemId = sovereignWeapon(draft, hand);
  if (itemId === undefined || itemId !== equippedItemId) return null;

  const saved = draft.auxiliary?.reforges?.[hand];
  const stones = saved?.itemId === itemId ? saved.stones : reforgePositions.map(() => null);
  const active = reforgePositions.flatMap(position => {
    const stone = stones[position];
    const option = stone && reforgeById.get(stone.option);
    return stone && option ? [{ position, stone, option }] : [];
  });
  const unpricedCount = active.filter(({ stone }) => stone.cost === null).length;
  const knownCost = active.reduce((sum, { stone }) => sum + (stone.cost ?? 0), 0);

  function update(position: ReforgePosition, stone: ReforgeStone | null) {
    const next = [...stones];
    next[position] = stone;
    const auxiliary = { ...draft.auxiliary };
    const reforges = { ...auxiliary.reforges };
    if (next.some(Boolean)) reforges[hand] = { itemId: equippedItemId, stones: next };
    else delete reforges[hand];
    if (Object.keys(reforges).length) auxiliary.reforges = reforges;
    else delete auxiliary.reforges;
    patch({ auxiliary: Object.keys(auxiliary).length ? auxiliary : undefined });
  }

  return <section className="gear-reforge-inline stack" aria-label="Sovereign reforges">
    <div className="between">
      <h3 className="gear-reforge-title">Sovereign reforges</h3>
      <span className="note">{active.length} / {reforgePositions.length} · <a href={reforgeSource} className="text-link" target="_blank" rel="noreferrer">Source</a></span>
    </div>
    <div className="gear-reforge-rows">
      {reforgePositions.map(position => {
        const stone = stones[position];
        const used = new Set(stones.flatMap((other, index) => {
          const option = other && index !== position && reforgeById.get(other.option);
          return option ? [option.stat] : [];
        }));
        return <div className="gear-reforge-row" key={position} data-filled={!!stone || undefined}>
          <span className="gear-reforge-slot-num" aria-hidden="true">{position + 1}</span>
          <select aria-label={`Reforge slot ${position + 1}`} value={stone?.option ?? ''} onChange={event => {
            const option = event.target.value;
            update(position, option ? { option, cost: null } : null);
          }}>
            <option value="">Empty slot</option>
            {(['Normal', 'HAN'] as const).map(grade => <optgroup key={grade} label={grade}>
              {reforgeOptions.filter(option => option.grade === grade).map(option =>
                <option key={option.id} value={option.id} disabled={used.has(option.stat)}>
                  {shortReforgeName(option.name)} · {reforgeBonus(option.effect)}
                </option>)}
            </optgroup>)}
          </select>
          {stone && <button type="button" className="icon-btn gear-reforge-clear"
            aria-label={`Remove slot ${position + 1} stone`} title="Remove stone"
            onClick={() => update(position, null)}>
            <X size={14}/>
          </button>}
        </div>;
      })}
    </div>
    {active.length > 0 && <>
      <p className="note gear-reforge-effects" aria-label="Active reforge effects">
        {active.map(({ position, option }, index) => <span key={position}>
          {index > 0 && ' · '}{option.effect}
        </span>)}
      </p>
      <details className="gear-reforge-costs">
        <summary>
          <span>Reforge stone costs</span>
          <span className={unpricedCount > 0 ? 'gold' : 'note'}>
            {unpricedCount > 0 ? `${unpricedCount} unpriced` : knownCost > 0 ? `${formatSilver(knownCost)} silver` : 'All owned · 0'}
          </span>
        </summary>
        <div className="gear-reforge-costs-body">
          {active.map(({ position, stone, option }) => <div className="gear-reforge-cost-row" key={position}>
            <NumberField key={stone.option} label={`Slot ${position + 1} · ${shortReforgeName(option.name)}`}
              placeholder="Price needed" value={stone.cost} max={maxAuxiliaryCost}
              change={cost => update(position, { ...stone, cost })}/>
            <button type="button" className="btn small" aria-pressed={stone.cost === 0}
              onClick={() => update(position, { ...stone, cost: 0 })}>Owned · 0</button>
          </div>)}
          <p className="note">Leave cost blank if unknown, or mark Owned · 0 for an owned stone.</p>
        </div>
      </details>
    </>}
  </section>;
}

type AuxiliaryPanelProps = WorkspaceProps & {
  requestedSlot?: AuxiliarySlot;
  requestVersion?: number;
  onSlotChange?: (slot: AuxiliarySlot | undefined) => void;
};

export default function AuxiliaryPanel({ draft, patch, requestedSlot, requestVersion, onSlotChange }: AuxiliaryPanelProps) {
  const [slot, setSlot] = useState<AuxiliarySlot>();
  const [stat, setStat] = useState<AuxiliaryStat | ''>('');
  const panelId = useId();
  const headingId = useId();
  const editorHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!requestedSlot) return;
    setSlot(requestedSlot);
    setStat('');
    const frame = requestAnimationFrame(() => {
      editorHeading.current?.focus({ preventScroll: true });
      editorHeading.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [requestedSlot, requestVersion]);


  const item = (slot && draft.auxiliary?.[slot]) || empty;
  const outfit = slot && (draft.className ?? 'Warrior') === 'Warrior'
    ? warriorOutfit[slot] : undefined;
  const suggestions = slot === 'book' ? bookChoices : [
    ...(outfit ? [outfit] : []),
    ...(slot === 'outfitArmor' ? ['Premium Outfit Box'] : []),
  ];

  function update(changes?: Partial<AuxiliaryItem>) {
    if (!slot) return;
    const auxiliary = { ...draft.auxiliary };
    const next = changes && { ...item, ...changes };
    if (next && (next.name || next.cost !== null || Object.keys(next.effects).length)) {
      auxiliary[slot] = next;
    } else {
      delete auxiliary[slot];
    }
    patch({ auxiliary: Object.keys(auxiliary).length ? auxiliary : undefined });
  }

  return <section className="gear-auxiliary stack" aria-labelledby={headingId}>
    <h3 id={headingId}>Auxiliary equipment</h3>
    <div className="gear-auxiliary-slots">
      {slots.map(key => {
        const saved = draft.auxiliary?.[key];
        const Icon = icons[key];
        return <button key={key} type="button" className="btn gear-auxiliary-slot"
          aria-expanded={slot === key} aria-controls={slot === key ? panelId : undefined}
          onClick={() => {
            const next = slot === key ? undefined : key;
            setSlot(next);
            setStat('');
            onSlotChange?.(next);
          }}>
          <Icon size={16} aria-hidden="true"/>
          <span>
            {auxiliarySlots[key]}
            {saved && <small>{saved.name.trim() || 'Manual entry'}</small>}
          </span>
          {saved && <Check size={14} aria-hidden="true"/>}
        </button>;
      })}
      {serverBuffs.map(({ key, label, info, icon: Icon }) => {
        const active = !!draft.auxiliary?.[key];
        return <button key={key} type="button" className="btn gear-auxiliary-slot" aria-pressed={active}
          onClick={() => patch({ auxiliary: toggleAuxiliaryBuff(draft.auxiliary, key) })}>
          <Icon size={16} aria-hidden="true"/>
          <span>{label}<small>{info}</small></span>
          {active && <Check size={14} aria-hidden="true"/>}
        </button>;
      })}
    </div>
    {slot && <section id={panelId} className="gear-auxiliary-editor stack" aria-label={auxiliarySlots[slot]}>
      <div className="between">
        <h4 tabIndex={-1} ref={editorHeading}>{auxiliarySlots[slot]}</h4>
        {draft.auxiliary?.[slot] && <button type="button" className="btn small ghost"
          onClick={() => { update(); setStat(''); }}>Clear slot</button>}
      </div>
      <div className="gear-auxiliary-fields">
        {suggestions.length > 0 && <label className="field">Known items
          <select value={suggestions.includes(item.name) ? item.name : ''}
            onChange={event => update({ ...empty, name: event.target.value })}>
            <option value="" disabled>Select an item</option>
            {suggestions.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>}
        <label className="field">Item name
          <input value={item.name} maxLength={100}
            onChange={event => update({ name: event.target.value })}/>
        </label>
        <NumberField key={slot} label="Planned cost (silver)" value={item.cost} max={maxAuxiliaryCost}
          change={cost => update({ cost })}/>
      </div>
      <p className="note">Enter bonuses from the item tooltip. Leave cost blank if unknown, or enter 0 for an owned item.</p>
      {slot === 'book' && <p className="note">You can type a book name, including event tomes.</p>}
      {slot === 'outfitArmor' && item.name === 'Premium Outfit Box' &&
        <p className="note">Enter the box cost here once. Enter 0 for pieces covered by that box.</p>}
      <div className="gear-auxiliary-fields">
        <label className="field">Manual bonus
          <select value={stat} onChange={event => setStat(event.target.value as AuxiliaryStat | '')}>
            <option value="">Select a stat</option>
            {stats.map(key => <option key={key} value={key}>{auxiliaryStats[key]}</option>)}
          </select>
        </label>
        {stat && <NumberField key={slot + stat} label={auxiliaryStats[stat]} value={item.effects[stat] ?? null}
          max={maxAuxiliaryEffect} signed change={amount => {
            const effects = { ...item.effects };
            if (amount) effects[stat] = amount;
            else delete effects[stat];
            update({ effects });
          }}/>}
      </div>
      {Object.keys(item.effects).length > 0 && <ul className="gear-auxiliary-effects" aria-label="Entered bonuses">
        {stats.map(key => {
          const amount = item.effects[key];
          return amount ? <li key={key}>{auxiliaryStats[key]} {amount > 0 ? '+' : ''}{amount}</li> : null;
        })}
      </ul>}
    </section>}
  </section>;
}
