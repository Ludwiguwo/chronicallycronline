import { useState, type FormEvent } from 'react';
import { formatSilver } from '../lib/format';
import { lifeSkills, rankMastery } from './character';
import {
  cloneLifeLoadout, lifeGearOptions, lifeGearSlots, lifeGearTotals, lifePresetBuild,
  maxLifeBaseMastery, maxLifeGearCost, maxLifeItemMastery,
  type LifeGearItem, type LifeGearSlot, type LifeLoadout, type LifeSkill,
} from './lifeGear';
import PresetPanel from './PresetPanel';
import type { WorkspaceProps } from './workspace';
import './life-gear.css';

const sections = { equipment: 'Equipment', crystals: 'Crystals', consumables: 'Consumables' } as const;
type Section = keyof typeof sections;

function itemName(item: LifeGearItem) {
  return [item.tierLabel, item.name].filter(Boolean).join(' ');
}

function percent(amount: number) {
  return (amount > 0 ? '+' : '') + amount.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
}

function ItemEditor({ slot, options, item, save }: {
  slot: LifeGearSlot;
  options: LifeGearItem[];
  item?: LifeGearItem;
  save: (item: LifeGearItem | undefined) => void;
}) {
  const families = [...new Set(options.map(option => option.name))];
  const initialOption = options.find(option => option.name === item?.name && option.tier === item?.tier && option.itemId === item?.itemId);
  const [family, setFamily] = useState(initialOption?.name ?? '');
  const [tier, setTier] = useState(initialOption?.tier);
  const [name, setName] = useState(item?.name ?? '');
  const [mastery, setMastery] = useState(item?.mastery?.toString() ?? '');
  const [cost, setCost] = useState(item?.cost?.toString() ?? '');
  const variants = options.filter(option => option.name === family);
  const catalog = variants.find(option => option.tier === tier);
  const current = catalog ?? (family === '' ? item : undefined);
  const [message, setMessage] = useState('');

  function fill(option?: LifeGearItem) {
    setTier(option?.tier);
    setName(option?.name ?? '');
    setMastery(option?.mastery?.toString() ?? '');
    setCost(option?.cost?.toString() ?? '');
    setMessage('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    const metadata = catalog ?? (!initialOption && item?.name === name.trim() ? item : undefined);
    save({ ...metadata, name: name.trim(), mastery: mastery ? Number(mastery) : undefined, cost: cost ? Number(cost) : null });
    setMessage(slot.label + ' saved.');
  }

  return <form className="gear-life-editor stack" onSubmit={submit}>
    <h3>{slot.label}</h3>
    {families.length > 0 && <label className="field">Catalog item
      <select value={family} onChange={event => {
        const selected = event.target.value;
        setFamily(selected);
        fill(options.find(option => option.name === selected));
      }}>
        <option value="">Manual entry</option>
        {families.map(familyName => <option key={familyName}>{familyName}</option>)}
      </select>
    </label>}
    {variants.length > 1 && <label className="field">Enhancement
      <select value={variants.indexOf(catalog ?? variants[0])} onChange={event => fill(variants[Number(event.target.value)])}>
        {variants.map((option, index) => <option value={index} key={index}>{option.tierLabel ?? option.name}</option>)}
      </select>
    </label>}
    {!catalog && <label className="field">Item name
      <input value={name} onChange={event => setName(event.target.value)} maxLength={120} required />
    </label>}
    <div className="gear-life-fields">
      <label className="field">Mastery
        <input type="number" min={0} max={maxLifeItemMastery} step={1} placeholder="Unknown"
          value={mastery} onChange={event => setMastery(event.target.value)} />
      </label>
      <label className="field">Planned silver
        <input type="number" min={0} max={maxLifeGearCost} step={1} placeholder="Unknown"
          value={cost} onChange={event => setCost(event.target.value)} />
      </label>
    </div>
    {current?.lifeExp !== undefined && <span className="note">Life EXP {percent(current.lifeExp)}</span>}
    {current?.source && <a className="text-link" href={current.source} target="_blank" rel="noreferrer">Catalog source</a>}
    <div className="gear-life-actions">
      <button className="btn" type="submit" disabled={!name.trim()}>Equip item</button>
      <button className="btn" type="button" disabled={!item} onClick={() => {
        save(undefined);
        setFamily('');
        fill();
        setMessage(slot.label + ' cleared.');
      }}>Clear slot</button>
    </div>
    {message && <small role="status">{message}</small>}
  </form>;
}

function CopyEquipment({ skill, loadout, loadouts, save }: {
  skill: LifeSkill;
  loadout: LifeLoadout;
  loadouts: NonNullable<WorkspaceProps['draft']['lifeGear']>['loadouts'];
  save: (skill: LifeSkill, loadout: LifeLoadout) => void;
}) {
  const [target, setTarget] = useState<LifeSkill | ''>('');
  const [message, setMessage] = useState('');
  const copied = target ? cloneLifeLoadout(loadout, target) : undefined;
  const count = Object.keys(copied?.items ?? {}).length;

  return <details className="gear-life-copy">
    <summary>Copy equipment to another skill</summary>
    <div className="gear-life-actions">
      <label className="field">Destination skill
        <select value={target} onChange={event => {
          const value = event.target.value;
          setTarget(lifeSkills.find(entry => entry === value) ?? '');
          setMessage('');
        }}>
          <option value="">Choose a skill</option>
          {lifeSkills.filter(entry => entry !== skill).map(entry => <option key={entry}>{entry}</option>)}
        </select>
      </label>
      <button className="btn" type="button" disabled={!target || !count} onClick={() => {
        if (!target || !copied?.items || !count) return;
        const destination = loadouts?.[target];
        if (Object.keys(destination?.items ?? {}).length && !window.confirm('Replace ' + target + ' equipment with compatible items from ' + skill + '?')) return;
        save(target, { ...destination, items: copied.items, activeTool: copied.activeTool });
        setMessage('Copied ' + count + (count === 1 ? ' item to ' : ' items to ') + target + '.');
      }}>Copy equipment</button>
    </div>
    {target && <small className="note">{count ? count + ' compatible ' + (count === 1 ? 'item' : 'items') : 'No compatible equipment to copy.'}</small>}
    {message && <small role="status">{message}</small>}
  </details>;
}

function Equipment({ skill, loadout, save }: {
  skill: LifeSkill;
  loadout: LifeLoadout;
  save: (loadout: LifeLoadout) => void;
}) {
  const slots = lifeGearSlots(skill);
  const items = loadout.items ?? {};
  const [slotId, setSlotId] = useState(slots[0]?.id);
  const slot = slots.find(entry => entry.id === slotId) ?? slots[0];
  const tools = slots.filter(entry => entry.tool);
  const activeTool = loadout.activeTool ?? tools.find(entry => items[entry.id])?.id ?? '';

  return <div className="stack">
    {tools.length > 0 && <label className="field gear-life-tool">Active gathering tool
      <select value={activeTool} onChange={event => save({ ...loadout, activeTool: event.target.value })}>
        <option value="">None</option>
        {tools.map(tool => <option key={tool.id} value={tool.id}>{tool.label}{items[tool.id] ? '' : ' (empty)'}</option>)}
      </select>
    </label>}
    <div className="gear-life-equipment">
      <div className="gear-life-slots" role="group" aria-label={skill + ' equipment slots'}>
        {slots.map(entry => <button className="btn gear-life-slot" type="button" key={entry.id}
          aria-pressed={entry.id === slot?.id} onClick={() => setSlotId(entry.id)}>
          <span>{entry.label}{entry.id === activeTool ? ' · Active' : ''}</span>
          <strong>{items[entry.id] ? itemName(items[entry.id]) : 'Empty'}</strong>
        </button>)}
      </div>
      {slot && <ItemEditor key={slot.id} slot={slot} options={lifeGearOptions(skill, slot.id)} item={items[slot.id]}
        save={item => {
          const next = { ...items };
          if (item) next[slot.id] = item;
          else delete next[slot.id];
          save({ ...loadout, items: next });
        }} />}
    </div>
  </div>;
}

export default function LifeGearPanel(props: WorkspaceProps) {
  const { draft, builds, patch } = props;
  const gear = draft.lifeGear;
  const skill = gear?.selected ?? lifeSkills[0];
  const loadout = gear?.loadouts?.[skill] ?? {};
  const [section, setSection] = useState<Section>('equipment');
  const totals = lifeGearTotals(draft, skill);
  const presetLifeExp = totals.lifeExp - totals.itemLifeExp - totals.setLifeExp;
  const lifeExpBreakdown = [
    totals.itemLifeExp && 'Items ' + percent(totals.itemLifeExp),
    totals.setLifeExp && 'Set ' + percent(totals.setLifeExp),
    presetLifeExp && 'Presets ' + percent(presetLifeExp),
  ].filter(Boolean).join(' · ');

  function save(target: LifeSkill, next: LifeLoadout) {
    patch({ lifeGear: { ...gear, selected: skill, loadouts: { ...gear?.loadouts, [target]: next } } });
  }

  return <section className="gear-life stack" aria-label="Life skill gear">
    <div className="gear-life-header">
      <label className="field">Life skill
        <select value={skill} onChange={event => {
          const selected = lifeSkills.find(entry => entry === event.target.value);
          if (selected) patch({ lifeGear: { ...gear, selected } });
        }}>
          {lifeSkills.map(entry => <option key={entry}>{entry}</option>)}
        </select>
      </label>
      <dl className="gear-life-totals" aria-live="polite">
        <div><dt>Mastery</dt><dd>{totals.mastery.toLocaleString()}</dd></div>
        <div><dt>Life EXP</dt><dd>{percent(totals.lifeExp)}</dd>
          {lifeExpBreakdown && <small className="note">{lifeExpBreakdown}</small>}
        </div>
        <div><dt>Planned equipment silver</dt><dd>{totals.cost === null ? 'Incomplete' : formatSilver(totals.cost)}</dd>
          {totals.missing > 0 && <small className="note">{formatSilver(totals.knownCost)} known · {totals.missing} missing</small>}
        </div>
      </dl>
    </div>
    <div className="gear-life-actions" role="group" aria-label="Life gear sections">
      {(Object.keys(sections) as Section[]).map(entry => <button className="btn" type="button" key={entry}
        aria-pressed={entry === section} onClick={() => setSection(entry)}>{sections[entry]}</button>)}
    </div>
    {section === 'equipment' ? <div className="stack">
      <div className="gear-life-actions">
        <label className="field gear-life-base">Base mastery
          <input type="number" min={0} max={maxLifeBaseMastery} step={1} placeholder={String(rankMastery(draft, skill))}
            value={loadout.baseMastery ?? ''} onChange={event => {
              const value = event.target.value;
              const amount = Number(value);
              if (!value || (Number.isSafeInteger(amount) && amount >= 0 && amount <= maxLifeBaseMastery)) {
                save(skill, { ...loadout, baseMastery: value ? amount : undefined });
              }
            }} />
          <small className="note">Leave blank to use character rank.</small>
        </label>
      </div>
      <Equipment key={'equipment:' + skill} skill={skill} loadout={loadout} save={next => save(skill, next)} />
      <CopyEquipment key={'copy:' + skill} skill={skill} loadout={loadout} loadouts={gear?.loadouts} save={save} />
    </div> : <PresetPanel {...props} key={skill} view={section}
      draft={lifePresetBuild(draft, skill)} builds={builds.map(build => lifePresetBuild(build, skill))}
      patch={({ presets }) => {
        if (presets) save(skill, { ...loadout, presets: { crystals: presets.crystals, consumables: presets.consumables } });
      }} />}
  </section>;
}
