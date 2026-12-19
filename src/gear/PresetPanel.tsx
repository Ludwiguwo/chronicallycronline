import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { formatSilver } from '../lib/format';
import {
  activeAddonSkill, addonSkillClasses, addonSkillContext, addonSkillGroups, addonSkillSource, addonSkillSpecOptions,
  addonSkillTier, type AddonSkillContext, type AddonSkillRef,
} from './addonSkills';
import { changeClass } from './equipment';
import { gearConsumableFor } from './gearConsumables';
import {
  addonCatalog, artifactCatalog, crystalCatalog, lightstoneCatalog, lightstoneItems, type CatalogEntry,
} from './presetData';
import PresetConsumables from './PresetConsumables';
import {
  activePreset, addonConflicts, canAddCrystal, canonicalPresetLine, catalogLine, copyPreset, crystalPositionKind, crystalPositions, crystalSocketRows,
  crystalSlot, crystalSlots, duplicateAddonSkill, effectsFor, emptyGroup, equippedStones, fittedSet,
  exportPresetJson, importPresetJson, presetItemMaxUnit, presetLimit, presetNameLimit, presetTransferLimit, statName, validPresetAmount, validPresetStat,
  type CrystalSlot, type NamedPreset, type PresetKind, type PresetLine, type Skill,
} from './presets';
import type { Effects, WorkspaceProps } from './workspace';
import './presets.css';

const titles: Record<PresetKind, string> = {
  crystals: 'Crystals', consumables: 'Consumables', addons: 'Skill add-ons', artifacts: 'Artifacts & lightstones',
};
const slotNames: Record<CrystalSlot, string> = { standard: 'Standard', outfit: 'Outfit', dawn: 'Dawn' };

function effectText(effects: Effects) {
  return Object.entries(effects).flatMap(([stat, amount]) => amount
    ? [statName(stat) + ' ' + (amount > 0 ? '+' : '') + amount.toLocaleString()]
    : []);
}

function EffectList({ effects }: { effects: Effects }) {
  const values = effectText(effects);
  return values.length ? <ul className="gear-presets-effects">{values.map((value, index) => <li key={index}>{value}</li>)}</ul>
    : <span className="note">No numeric effects</span>;
}

function Picker({ label, entries, choose, unavailable, custom, sets = false, groupFilter }: {
  label: string;
  entries: readonly CatalogEntry[];
  choose: (entry: CatalogEntry) => void;
  unavailable?: (entry: CatalogEntry) => boolean;
  custom?: () => void;
  sets?: boolean;
  groupFilter?: string;
}) {
  const [query, setQuery] = useState('');
  const [selection, select] = useState('');
  const [hide, setHide] = useState(false);
  const [group, setGroup] = useState('');
  const [amplified, setAmplified] = useState(false);
  const search = query.trim().toLowerCase();
  const groups = groupFilter ? [...new Set(entries.flatMap(entry => entry.group ? [entry.group] : []))].sort() : [];
  function ingredientNames(entry: CatalogEntry) {
    return entry.stones?.map(id => lightstoneItems.find(item => item.id === id)?.name).filter(Boolean).join(' · ');
  }
  const matches = entries.filter(entry => (!group || entry.group === group)
    && (!sets || !!entry.amplified === amplified)
    && (!hide || !unavailable?.(entry))
    && [entry.name, entry.group, entry.detail, ingredientNames(entry), ...effectText(entry.effects)].join(' ').toLowerCase().includes(search));
  const selected = matches.find(entry => entry.id === selection);
  return <div className="gear-presets-picker stack">
    <div className="gear-presets-controls">
      <label className="field">{label}
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name or effect" />
      </label>
      {sets && <>
        <label className="field">Activity
          <select value={group} onChange={event => setGroup(event.target.value)}>
            <option value="">All activities</option><option>Combat</option><option>Life skill</option>
          </select>
        </label>
        <label className="field">Lightstones
          <select value={amplified ? 'amplified' : 'original'} onChange={event => setAmplified(event.target.value === 'amplified')}>
            <option value="original">Original</option><option value="amplified">Amplified</option>
          </select>
        </label>
      </>}
      {groupFilter && <label className="field">{groupFilter}
        <select value={group} onChange={event => setGroup(event.target.value)}>
          <option value="">All groups</option>
          {groups.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>}
      {unavailable && <label className="gear-presets-check">
        <input type="checkbox" checked={hide} onChange={event => setHide(event.target.checked)} /> Hide unavailable
      </label>}
    </div>
    <div className="gear-presets-controls">
      <label className="field">Results
        <select value={selected?.id ?? ''} onChange={event => select(event.target.value)}>
          <option value="">{matches.length ? 'Select an item' : 'No matches'}</option>
          {matches.map(entry => <option key={entry.id} value={entry.id} disabled={unavailable?.(entry)}>
            {entry.name}{entry.group ? ' · ' + entry.group : ''}{entry.limit ? ' · limit ' + entry.limit : ''}
          </option>)}
        </select>
      </label>
      <button className="btn" type="button" disabled={!selected || unavailable?.(selected)} onClick={() => {
        if (selected) { choose(selected); select(''); }
      }}>{sets ? 'Apply set' : 'Select'}</button>
      {custom && <button className="btn" type="button" onClick={custom}>Use custom</button>}
    </div>
    {selected && <div className="gear-presets-catalog-effect">
      <EffectList effects={selected.effects} />
      {selected.stones && <small>{ingredientNames(selected)}</small>}
      {selected.detail && <small>{selected.detail}</small>}
      <a href={selected.source} target="_blank" rel="noreferrer">Source</a>
    </div>}
  </div>;
}

function customLine(name: string): PresetLine {
  return { id: crypto.randomUUID(), name, effects: {} };
}

function ManualEffects({ effects, change }: { effects: Effects; change: (effects: Effects) => void }) {
  const [key, setKey] = useState('');
  const [raw, setRaw] = useState('');
  const stat = key.trim();
  const amount = Number(raw);
  return <>
    <EffectList effects={effects} />
    <div className="gear-presets-controls">
      <label className="field">Stat key
        <input value={key} maxLength={48} onChange={event => setKey(event.target.value)} placeholder="e.g. monster" />
      </label>
      <label className="field">Amount
        <input type="number" step="any" min={-100000} max={100000} value={raw} onChange={event => setRaw(event.target.value)} />
      </label>
      <button className="btn" type="button" disabled={!validPresetStat(stat) || !raw.trim() || !validPresetAmount(amount)
        || (Object.keys(effects).length >= 32 && !Object.hasOwn(effects, stat))}
        onClick={() => {
          const next = { ...effects, [stat]: amount };
          if (amount === 0) delete next[stat];
          change(next);
          setKey('');
          setRaw('');
        }}>Set effect</button>
    </div>
    {Object.keys(effects).length > 0 && <div className="gear-presets-actions">
      {Object.keys(effects).map(stat => <button className="btn" type="button" key={stat} onClick={() => {
        const next = { ...effects };
        delete next[stat];
        change(next);
      }}>Remove {statName(stat)}</button>)}
    </div>}
  </>;
}

function LineFields({ line, update, price = false }: {
  line: PresetLine;
  update: (line: PresetLine) => void;
  price?: boolean;
}) {
  return <div className="stack">
    {!line.catalog && <>
      <label className="field">Item name
        <input key={line.name} defaultValue={line.name} maxLength={120} onBlur={event => {
          const name = event.target.value.trim();
          if (name) update({ ...line, name });
          else event.target.value = line.name;
        }} />
      </label>
      <ManualEffects effects={line.effects} change={effects => update({ ...line, effects })} />
    </>}
    {price && <label className="field gear-presets-price">Silver per item
      <input type="number" min={0} max={presetItemMaxUnit} step={1} placeholder="Unknown" value={line.unit ?? ''}
        onChange={event => {
          const raw = event.target.value;
          const unit = Number(raw);
          if (!raw || (Number.isSafeInteger(unit) && unit >= 0 && unit <= presetItemMaxUnit)) update({ ...line, unit: raw ? unit : null });
        }} />
    </label>}
  </div>;
}

function crystalPositionLabel(position: number): string {
  const kind = crystalPositionKind(position);
  if (kind === 'outfit') return 'Ancient Spirit Outfit';
  if (kind === 'dawn') return 'Dawn ' + (position - 16);
  return 'Standard ' + (position < 8 ? position + 1 : position);
}

function CrystalEditor({ lines, change }: { lines: PresetLine[]; change: (lines: PresetLine[]) => void }) {
  const [selected, select] = useState(0);
  const sockets = useRef<(HTMLButtonElement | null)[]>([]);
  const occupied = crystalPositions(lines);
  const current = occupied[selected];
  const remaining = lines.filter(line => line.id !== current?.id);
  const kind = crystalPositionKind(selected);
  const label = crystalPositionLabel(selected);
  const entry = crystalCatalog.find(item => item.id === current?.catalog);
  const entries = crystalCatalog.filter(item => (item.slot ?? 'standard') === kind);

  function setSocket(line: PresetLine | null) {
    if (line && (crystalSlot(line) !== kind || !canAddCrystal(remaining, line))) return;
    change(occupied.flatMap((item, position) => {
      const next = position === selected ? line : item;
      return next ? [{ ...next, position }] : [];
    }));
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, rowIndex: number, column: number) {
    const row = crystalSocketRows[rowIndex];
    let position: number | undefined;
    switch (event.key) {
      case 'ArrowLeft': position = row[column - 1]; break;
      case 'ArrowRight': position = row[column + 1]; break;
      case 'Home': position = row[0]; break;
      case 'End': position = row[row.length - 1]; break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const next = crystalSocketRows[rowIndex + (event.key === 'ArrowUp' ? -1 : 1)];
        if (next) {
          const centerColumn = Math.round(column + (next.length - row.length) / 2);
          position = next[Math.min(next.length - 1, Math.max(0, centerColumn))];
        }
        break;
      }
      default: return;
    }
    event.preventDefault();
    if (position !== undefined) {
      select(position);
      sockets.current[position]?.focus();
    }
  }

  return <div className="gear-presets-crystals stack">
    <div className="gear-presets-actions">
      {Object.entries(crystalSlots).map(([key, max]) => <span className="gear-presets-chip" key={key}>
        {slotNames[key as CrystalSlot]} {lines.filter(line => crystalSlot(line) === key).length}/{max}
      </span>)}
    </div>
    <p className="note">Select a socket with the mouse or arrow keys. Standard slots include 12 base and 4 unlockable slots. Outfit and Dawn require eligible gear.</p>
    <div className="gear-presets-sockets" role="group" aria-label="Crystal sockets">
      {crystalSocketRows.map((row, rowIndex) => <div key={row[0]} className={rowIndex === 5 ? 'gear-presets-dawn' : undefined}>
        {rowIndex === 5 && <strong>Dawn sockets</strong>}
        <div className="gear-presets-socket-row">
          {row.map((position, column) => {
            const item = occupied[position];
            const socketKind = crystalPositionKind(position);
            const socketLabel = crystalPositionLabel(position);
            return <button type="button" className="gear-presets-socket" key={position} data-kind={socketKind}
              data-occupied={!!item} aria-pressed={selected === position} tabIndex={selected === position ? 0 : -1}
              aria-label={socketLabel + ' · ' + (item?.name ?? 'Empty')} title={socketLabel + ' · ' + (item?.name ?? 'Empty')}
              ref={node => { sockets.current[position] = node; }}
              onClick={() => select(position)} onKeyDown={event => navigate(event, rowIndex, column)}>
              <span>{socketKind === 'outfit' ? 'Outfit' : socketLabel.split(' ')[1]}</span>
              <strong>{item?.name ?? 'Empty'}</strong>
            </button>;
          })}
        </div>
      </div>)}
    </div>
    <div className="gear-presets-item stack" key={selected}>
      <div className="gear-presets-item-head">
        <strong>{label}</strong>
        <span>{current?.name ?? 'Empty'}</span>
        {entry?.group && <small>{entry.group}{entry.limit ? ' · Limit ' + entry.limit : ''}</small>}
        {entry && <a href={entry.source} target="_blank" rel="noreferrer">Source</a>}
      </div>
      {current?.catalog && <EffectList effects={current.effects} />}
      {current && <LineFields key={current.id} line={current} update={setSocket} price />}
      <Picker label={current ? 'Replace crystal in ' + label : 'Add crystal to ' + label}
        entries={entries} groupFilter="Crystal group"
        unavailable={item => !canAddCrystal(remaining, { id: '', name: item.name, catalog: item.id, effects: item.effects })}
        choose={item => setSocket(catalogLine(item))}
        custom={() => setSocket({ ...customLine('Custom crystal'), slot: kind })} />
      {current && <div>
        <button type="button" className="btn" aria-label={'Remove ' + current.name + ' from ' + label}
          onClick={() => { setSocket(null); sockets.current[selected]?.focus(); }}>Remove crystal</button>
      </div>}
    </div>
  </div>;
}

function ItemSlot({ label, line, entries, change, price, unavailable, groupFilter }: {
  label: string;
  line?: PresetLine | null;
  entries: readonly CatalogEntry[];
  change: (line: PresetLine | null) => void;
  price?: boolean;
  unavailable?: (entry: CatalogEntry) => boolean;
  groupFilter?: string;
}) {
  const [editing, edit] = useState(false);
  return <div className="gear-presets-item stack">
    <div className="gear-presets-item-head"><strong>{label}</strong>{line && <small>{line.name}</small>}</div>
    {line?.catalog && <EffectList effects={line.effects} />}
    {line && <LineFields line={line} update={change} price={price} />}
    <div className="gear-presets-actions">
      <button type="button" className="btn" aria-expanded={editing}
        onClick={() => edit(!editing)}>{editing ? 'Close picker' : line ? 'Replace' : 'Choose'}</button>
      {line && <button type="button" className="btn" aria-label={'Clear ' + label} onClick={() => change(null)}>Clear</button>}
    </div>
    {editing && <Picker label={label} entries={entries} unavailable={unavailable} groupFilter={groupFilter}
      choose={entry => { change(catalogLine(entry)); edit(false); }}
      custom={() => { change(customLine('Custom ' + label.toLowerCase())); edit(false); }} />}
  </div>;
}

function SkillPicker({ context, skills, add }: {
  context: AddonSkillContext;
  skills: Skill[];
  add: (skill: Skill) => void;
}) {
  const [query, setQuery] = useState('');
  const [selection, select] = useState('');
  const search = query.trim().toLowerCase();
  const groups = addonSkillGroups(context).map(({ group, skills: options }) => ({
    group,
    options: options.filter(([name]) => name.toLowerCase().includes(search)).map(([name, tier]) => {
      const catalog: AddonSkillRef = { ...context, group };
      const skill = { id: group + ':' + name, name, tier, catalog, effects: [null, null] };
      return { skill, disabled: skills.some(other => duplicateAddonSkill(other, skill)) };
    }),
  }));
  const selected = groups.flatMap(group => group.options).find(({ skill }) => skill.id === selection);
  return <div className="gear-presets-picker stack">
    <div className="gear-presets-controls">
      <label className="field">Search class skills
        <input type="search" value={query} onChange={event => {
          setQuery(event.target.value);
          select('');
        }} placeholder="Search by name" />
      </label>
      <label className="field">Skill
        <select value={selected?.skill.id ?? ''} onChange={event => select(event.target.value)}>
          <option value="">{groups.some(group => group.options.length) ? 'Select a skill' : 'No matching skills'}</option>
          {groups.map(({ group, options }) => <optgroup key={group} label={group}>
            {options.map(({ skill, disabled }) => <option key={skill.id} value={skill.id} disabled={disabled}>
              {skill.name} · Tier {skill.tier}
            </option>)}
          </optgroup>)}
        </select>
      </label>
      <button className="btn" type="button" disabled={!selected || selected.disabled || skills.length >= 6} onClick={() => {
        if (!selected || selected.disabled) return;
        add({ ...selected.skill, id: crypto.randomUUID() });
        select('');
      }}>Add skill</button>
    </div>
    {!search && groups.filter(group => !group.options.length).map(({ group }) =>
      <p className="note" key={group}>No {group.toLowerCase()} skills listed for this specialization.</p>)}
    <div><a href={addonSkillSource} target="_blank" rel="noreferrer">Skill tier source</a></div>
  </div>;
}

function AddonEditor({ skills, draft, patch, change }: {
  skills: Skill[];
  draft: WorkspaceProps['draft'];
  patch: WorkspaceProps['patch'];
  change: (skills: Skill[]) => void;
}) {
  const [error, setError] = useState('');
  const context = addonSkillContext(draft);
  function update(skill: Skill) {
    change(skills.map(item => item.id === skill.id ? skill : item));
  }
  return <div className="stack">
    <div className="gear-presets-controls">
      <label className="field">Class
        <select value={context.className} onChange={event => {
          const className = event.target.value;
          const { pieces, removed } = changeClass(draft, className);
          if (removed.length && !window.confirm('Switch to ' + className + ' and unequip ' + removed.join(', ') +
            ' from the draft? Saved builds stay intact.')) return;
          const character = addonSkillSpecOptions(className)[0] === 'Default' && draft.character?.spec
            ? { ...draft.character, spec: undefined } : draft.character;
          patch({ className, pieces, character });
        }}>
          {addonSkillClasses.map(className => <option key={className}>{className}</option>)}
        </select>
      </label>
      <label className="field">Specialization
        <select value={context.specialization} disabled={context.specialization === 'Default'} onChange={event => {
          const spec = event.target.value === 'Awakening' ? 'awakening' : 'succession';
          patch({ character: { ...draft.character, spec } });
        }}>
          {addonSkillSpecOptions(context.className).map(spec => <option key={spec}>{spec}</option>)}
        </select>
      </label>
    </div>
    <SkillPicker key={context.className + ':' + context.specialization} context={context}
      skills={skills} add={skill => change([...skills, skill])} />
    <div className="gear-presets-actions"><span className="gear-presets-chip">{skills.length}/6 skill slots</span>
      <button className="btn" type="button" disabled={skills.length >= 6} onClick={() => {
        const names = new Set(skills.map(skill => skill.name.toLowerCase()));
        const index = [1, 2, 3, 4, 5, 6].find(number => !names.has('skill ' + number));
        change([...skills, { id: crypto.randomUUID(), name: 'Skill ' + index, effects: [null, null] }]);
      }}>Add custom skill</button>
    </div>
    <p className="note">Totals include the strongest instance of each effect for the current class and specialization.</p>
    {error && <p role="status">{error}</p>}
    {skills.map(skill => <article key={skill.id} className="gear-presets-item stack">
      <div className="gear-presets-controls">
        {skill.catalog ? <div className="stack">
          <strong>{skill.name}</strong>
          <small className="note">{skill.catalog.className} · {skill.catalog.specialization} · {skill.catalog.group} · Tier {addonSkillTier(skill.catalog, skill.name)}</small>
          {!activeAddonSkill(context, skill.catalog) && <small className="note">Inactive for the current class or specialization</small>}
        </div> : <>
          <label className="field">Skill name
            <input key={skill.name} defaultValue={skill.name} maxLength={120} onBlur={event => {
              const name = event.target.value.trim();
              const candidate = { ...skill, name };
              if (!name || skills.some(other => other.id !== skill.id && duplicateAddonSkill(other, candidate))) {
                setError('Enter a unique skill name.');
                event.target.value = skill.name;
              } else { setError(''); update(candidate); }
            }} />
          </label>
          <label className="field">Skill tier
            <select value={skill.tier ?? ''} onChange={event => update({
              ...skill, tier: event.target.value ? Number(event.target.value) : undefined,
            })}><option value="">Unspecified</option><option value="1">Tier 1</option><option value="2">Tier 2</option><option value="3">Tier 3</option></select>
          </label>
        </>}
        <button className="btn" type="button" onClick={() => change(skills.filter(item => item.id !== skill.id))}>Remove skill</button>
      </div>
      <div className="gear-presets-grid">
        {[0, 1].map(index => {
          const other = skill.effects[1 - index];
          const line = skill.effects[index];
          const entry = addonCatalog.find(item => item.id === line?.catalog);
          const target = line?.target ?? (Object.keys(line?.effects ?? {}).some(key => key.startsWith('target')) ? 'enemy' : 'self');
          function setEffect(next: PresetLine | null) {
            if (next && other && addonConflicts(next, other)) {
              setError('Choose two different effects for the skill.');
              return;
            }
            setError('');
            update({ ...skill, effects: [0, 1].map(i => i === index ? next : skill.effects[i]) });
          }
          return <div className="stack" key={index}>
            <ItemSlot label={'Effect ' + (index + 1)} line={line} entries={addonCatalog}
              unavailable={entry => !!other && addonConflicts({
                id: '', catalog: entry.id, name: entry.name, effects: entry.effects,
              }, other)} change={setEffect} />
            {line && <div className="gear-presets-controls">
              {line.catalog ? <span className="note">{entry?.onHit
                ? (target === 'enemy' ? 'Target effect on hit' : 'Self recovery on hit')
                : (target === 'enemy' ? 'Target debuff' : 'Self effect')}</span>
                : <label className="field">Applies to
                  <select value={target} onChange={event => setEffect({
                    ...line, target: event.target.value === 'enemy' ? 'enemy' : 'self',
                  })}><option value="self">Self</option><option value="enemy">Target</option></select>
                </label>}
              {!entry?.onHit && <label className="field">Duration (seconds)
                <input type="number" min={1} max={3600} placeholder="In-game tooltip" value={line.seconds ?? ''} onChange={event => {
                  const raw = event.target.value;
                  const seconds = Number(raw);
                  if (!raw || (Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600)) {
                    setEffect({ ...line, seconds: raw ? seconds : undefined });
                  }
                }} />
              </label>}
            </div>}
          </div>;
        })}
      </div>
    </article>)}
  </div>;
}

function setStones(entry: CatalogEntry | undefined): (PresetLine | null)[] {
  return [0, 1, 2, 3].map(index => {
    const item = lightstoneItems.find(stone => stone.id === entry?.stones?.[index]);
    return item ? catalogLine(item) : null;
  });
}

function ArtifactEditor({ preset, change }: { preset: NamedPreset; change: (preset: NamedPreset) => void }) {
  const [picking, setPicking] = useState(false);
  const artifacts = (preset.artifacts ?? [null, null]).map(line => line && canonicalPresetLine(line, artifactCatalog));
  const stones = (preset.stones ?? [null, null, null, null]).map(line => line && canonicalPresetLine(line, lightstoneItems));
  const matched = fittedSet(stones);
  const pairEquipped = !!artifacts[0] && !!artifacts[1];
  return <div className="stack">
    <div className="gear-presets-actions">
      <button type="button" className="btn" aria-expanded={picking} onClick={() => setPicking(!picking)}>Pick set</button>
      {matched && <span className="gear-presets-chip">{matched.name}{matched.amplified ? ' · Amplified' : ''}</span>}
    </div>
    {picking && <Picker label="Search lightstone sets" entries={lightstoneCatalog} sets choose={entry => {
      change({ ...preset, stones: setStones(entry), set: undefined });
      setPicking(false);
    }} />}
    {!pairEquipped && <p className="note">Equip both artifacts to activate a lightstone set.</p>}
    <div className="gear-presets-grid">
      {[0, 1].map(index => <div key={index} className="stack">
        <ItemSlot label={'Artifact ' + (index + 1)} line={artifacts[index]} entries={artifactCatalog} groupFilter="Artifact category"
          change={line => change({ ...preset, artifacts: [0, 1].map(i => i === index ? line : artifacts[i] ?? null) })} />
        {[index * 2, index * 2 + 1].map(slot => <ItemSlot key={slot} label={'Lightstone ' + (slot + 1)}
          line={stones[slot]} entries={lightstoneItems} groupFilter="Lightstone family" price
          change={line => change({ ...preset, stones: [0, 1, 2, 3].map(i => i === slot ? line : stones[i] ?? null) })} />)}
      </div>)}
    </div>
    {matched && <div className="gear-presets-item stack">
      <strong>{pairEquipped ? 'Set bonus' : 'Set bonus preview'}</strong>
      <EffectList effects={matched.effects} />
      {matched.stones?.length === 3 && <small className="note">Three matching lightstones activate this set. A fourth can be equipped.</small>}
      <a href={matched.source} target="_blank" rel="noreferrer">Source</a>
    </div>}
    {!matched && (preset.set ? <div className="gear-presets-item stack">
      <strong>Custom set bonus</strong>
      <LineFields line={preset.set} update={set => change({ ...preset, set })} />
      <button type="button" className="btn" onClick={() => change({ ...preset, set: undefined })}>Clear set bonus</button>
    </div> : <div><button type="button" className="btn" onClick={() => change({ ...preset, set: customLine('Custom set bonus') })}>Enter custom set bonus</button></div>)}
  </div>;
}

function blankPreset(kind: PresetKind, name: string): NamedPreset {
  const preset = { id: crypto.randomUUID(), name, lines: [] };
  if (kind === 'addons') return { ...preset, skills: [] };
  if (kind === 'artifacts') return { ...preset, artifacts: [null, null], stones: [null, null, null, null] };
  return preset;
}

function example(kind: PresetKind, name: string, context: AddonSkillContext): NamedPreset {
  const preset = blankPreset(kind, name);
  if (kind === 'artifacts') {
    const artifact = artifactCatalog.find(entry => entry.id === 'kabua');
    const set = lightstoneCatalog.find(entry => entry.id === 'the-wild') ?? lightstoneCatalog[0];
    return { ...preset, artifacts: [artifact ? catalogLine(artifact) : null, artifact ? catalogLine(artifact) : null],
      stones: setStones(set) };
  }
  if (kind === 'addons') {
    const group = addonSkillGroups(context).find(entry => entry.skills.length);
    const first = group?.skills[0];
    return { ...preset, skills: [{
      id: crypto.randomUUID(), name: first?.[0] ?? 'Skill 1', tier: first?.[1],
      catalog: group && first ? { ...context, group: group.group } : undefined,
      effects: [addonCatalog[0], addonCatalog[3]].map(entry => entry ? catalogLine(entry) : null),
    }] };
  }
  if (kind === 'crystals') {
    for (const id of ['corrupted', 'corrupted', 'jin-magic-crystal-viper', 'rebel']) {
      const entry = crystalCatalog.find(item => item.id === id);
      if (entry && canAddCrystal(preset.lines, { id: '', name: entry.name, catalog: id, effects: {} })) preset.lines.push(catalogLine(entry));
    }
    return preset;
  }
  for (const id of ['simple', 'frenzy', 'body-60']) {
    const entry = gearConsumableFor(id);
    if (entry) preset.lines.push({
      ...customLine(entry.name), catalog: entry.id, seconds: entry.seconds, effects: { ...entry.effects },
    });
  }
  return preset;
}

function PresetTransfer({ kind, preset, region, full, create }: {
  kind: PresetKind;
  preset?: NamedPreset;
  region: WorkspaceProps['region'];
  full: boolean;
  create: (preset: NamedPreset) => string;
}) {
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState('');
  function download() {
    if (!preset) return;
    const blob = new Blob([exportPresetJson(kind, preset, region)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = kind + '-preset.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <details className="gear-presets-disclosure">
    <summary>Import or export preset</summary>
    <div className="stack">
      <div>
        <button className="btn" type="button" disabled={!preset} onClick={download}>Download active preset</button>
      </div>
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        if (full || !raw.trim()) return;
        const imported = importPresetJson(raw, kind, region);
        if (!imported) {
          setMessage('Paste a valid ' + titles[kind].toLowerCase() + ' preset export.');
          return;
        }
        const name = create(imported.preset);
        setRaw('');
        setMessage('Imported ' + name + '.' + (imported.replaced.length
          ? ' Later entries replaced ' + imported.replaced.join(', ') + '.' : ''));
      }}>
        <label className="field">Preset JSON
          <textarea value={raw} rows={4} maxLength={presetTransferLimit} spellCheck={false}
            onChange={event => { setRaw(event.target.value); setMessage(''); }} />
        </label>
        {kind === 'consumables' && <small className="note">
          Catalog effects are restored on import. Later entries replace conflicting earlier entries.
        </small>}
        <div><button className="btn" disabled={full || !raw.trim()}>Import as new preset</button></div>
        {full && <small className="note">Remove a saved preset to make room.</small>}
        {message && <p role="status">{message}</p>}
      </form>
    </div>
  </details>;
}

function PresetComparison({ kind, active, candidates, context }: {
  kind: PresetKind;
  active: NamedPreset;
  candidates: NamedPreset[];
  context: AddonSkillContext;
}) {
  const [selection, select] = useState('');
  const preset = candidates.find(item => item.id === selection);
  const delta: Effects = {};
  if (preset) {
    const current = effectsFor(kind, active, context);
    const baseline = effectsFor(kind, preset, context);
    for (const key of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
      const amount = (current[key] ?? 0) - (baseline[key] ?? 0);
      if (amount) delta[key] = amount;
    }
  }
  return <details className="gear-presets-disclosure">
    <summary>Compare presets</summary>
    <div className="stack">
      <label className="field">Compare {active.name} with
        <select value={preset?.id ?? ''} onChange={event => select(event.target.value)}>
          <option value="">Select a preset</option>
          {candidates.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </label>
      {preset && <div className="stack" aria-live="polite">
        {Object.keys(delta).length
          ? <><small className="note">{active.name} minus {preset.name}</small><EffectList effects={delta} /></>
          : <p className="note">Both presets apply the same numeric effects.</p>}
      </div>}
    </div>
  </details>;
}

function PresetWorkspace({ draft, builds, patch, region, kind }: WorkspaceProps & { kind: PresetKind }) {
  const group = draft.presets?.[kind] ?? emptyGroup;
  const context = addonSkillContext(draft);
  const preset = activePreset(draft, kind);
  const [manage, setManage] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [importId, setImportId] = useState('');
  const sources = builds.flatMap((build, index) => (build.presets?.[kind]?.list ?? []).map(item => ({
    id: index + ':' + item.id, label: build.name + ' · ' + item.name, preset: item,
  })));
  const source = sources.find(item => item.id === importId);
  const full = group.list.length >= presetLimit;
  function save(list: NamedPreset[], active = group.active) {
    patch({ presets: { ...draft.presets, [kind]: { list, active } } });
  }
  function change(item: NamedPreset) {
    save(group.list.map(entry => entry.id === item.id ? item : entry));
  }
  function unique(base: string) {
    let candidate = base.slice(0, presetNameLimit);
    const used = new Set(group.list.map(item => item.name.toLowerCase()));
    for (let number = 2; used.has(candidate.toLowerCase()); number += 1) {
      const suffix = ' ' + number;
      candidate = base.slice(0, presetNameLimit - suffix.length) + suffix;
    }
    return candidate;
  }
  function create(item: NamedPreset) {
    save([...group.list, item], item.id);
    setError('');
    setName('');
  }
  function useName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const picked = name.trim();
    if (!picked || group.list.some(item => item.id !== preset?.id && item.name.toLowerCase() === picked.toLowerCase())) {
      setError('Enter a unique preset name.');
      return;
    }
    if (preset) change({ ...preset, name: picked });
    else if (!full) create(blankPreset(kind, picked));
    setError('');
  }
  return <section className="gear-presets stack" aria-label={titles[kind]}>
    <h2>{titles[kind]}</h2>
    <div className="gear-presets-controls">
      <label className="field">Active preset
        <select value={group.active} onChange={event => {
          save(group.list, event.target.value);
          setName(group.list.find(item => item.id === event.target.value)?.name ?? '');
          setError('');
        }}>
          <option value="">None</option>
          {group.list.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button className="btn" type="button" disabled={full} onClick={() => {
        const item = blankPreset(kind, unique('New preset'));
        create(item); setName(item.name); setManage(true);
      }}>New preset</button>
      <button className="btn" type="button" disabled={full} onClick={() => {
        const item = example(kind, unique('Example'), context);
        create(item); setName(item.name);
      }}>Use example</button>
      <button className="btn" type="button" aria-expanded={manage} onClick={() => {
        setManage(!manage); setName(preset?.name ?? ''); setError('');
      }}>Manage presets</button>
    </div>
    {manage && <div className="gear-presets-item stack">
      <form className="gear-presets-controls" onSubmit={useName}>
        <label className="field">Preset name
          <input value={name} onChange={event => setName(event.target.value)} maxLength={presetNameLimit} required />
        </label>
        <button className="btn" disabled={!preset && full}>{preset ? 'Rename' : 'Create'}</button>
        {preset && <>
          <button type="button" className="btn" disabled={full} onClick={() => {
            const copy = { ...copyPreset(kind, preset, region), name: unique(preset.name + ' copy') };
            create(copy); setName(copy.name);
          }}>Duplicate</button>
          <button type="button" className="btn" onClick={() => {
            if (!window.confirm('Remove preset “' + preset.name + '”?')) return;
            save(group.list.filter(item => item.id !== preset.id), '');
            setName('');
          }}>Remove preset</button>
        </>}
      </form>
      {sources.length > 0 && <div className="gear-presets-controls">
        <label className="field">Copy from a saved build
          <select value={source?.id ?? ''} onChange={event => setImportId(event.target.value)}>
            <option value="">Select a saved preset</option>
            {sources.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn" disabled={!source || full} onClick={() => {
          if (!source) return;
          const copy = { ...copyPreset(kind, source.preset, region), name: unique(source.preset.name) };
          create(copy); setName(copy.name); setImportId('');
        }}>Copy preset</button>
      </div>}
      <PresetTransfer kind={kind} preset={preset} region={region} full={full} create={imported => {
        const name = unique(imported.name);
        create({ ...imported, name });
        setName(name);
        return name;
      }} />
      {preset && group.list.length > 1 && <PresetComparison kind={kind} active={preset}
        candidates={group.list.filter(item => item.id !== preset.id)} context={context} />}
      {error && <p role="status">{error}</p>}
      <span className="note">{group.list.length}/{presetLimit} saved presets</span>
    </div>}
    {preset ? <>
      <div className="gear-presets-summary stack"><strong>Applied effects</strong><EffectList effects={effectsFor(kind, preset, context)} />
        {kind === 'crystals' || kind === 'artifacts' ? <OneTimeSummary preset={preset} kind={kind} /> : null}
      </div>
      <div key={preset.id} className="stack">
        {kind === 'crystals' && <CrystalEditor lines={preset.lines} change={lines => change({ ...preset, lines })} />}
        {kind === 'consumables' && <PresetConsumables lines={preset.lines} change={lines => change({ ...preset, lines })} region={region} />}
        {kind === 'addons' && <AddonEditor skills={preset.skills ?? []} draft={draft} patch={patch} change={skills => change({ ...preset, skills })} />}
        {kind === 'artifacts' && <ArtifactEditor preset={preset} change={change} />}
      </div>
    </> : <p className="note">Select a preset or create one to apply its effects to this build.</p>}
  </section>;
}

function OneTimeSummary({ preset, kind }: { preset: NamedPreset; kind: 'crystals' | 'artifacts' }) {
  const lines = kind === 'crystals' ? preset.lines : equippedStones(preset);
  if (!lines.length) return null;
  const known = lines.reduce((total, line) => total + (line.unit ?? 0), 0);
  const missing = lines.filter(line => line.unit == null).length;
  return <span className="note">One-time cost {formatSilver(known)} silver{missing ? ' · ' + missing + ' missing prices' : ''}</span>;
}

export default function PresetPanel(props: WorkspaceProps) {
  const kind = props.view as PresetKind;
  return Object.hasOwn(titles, kind) ? <PresetWorkspace {...props} key={kind} kind={kind} /> : null;
}
