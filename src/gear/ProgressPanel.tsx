import { useState } from 'react';
import { availableClassPassives, changesForJournals, currentTreasureProgress, journalEffects, journalSelection, maxManualClassPassives, passiveEffects, passiveStats,
  type ClassPassive, type PassiveStat, type Progress, type TreasureProgress } from './progress';
import { anniversary, barrier, bartaliVolumes, journalGroups, journalSources, migratedQuests, olvia,
  type JournalEntry } from './progressJournals';
import { classPassiveSource } from './progressClassPassives';
import { classPassiveRankEffects, fameTiers, guildSkills, guildSource, masterySource } from './progressPassives';
import { treasureCategories, treasureSource, treasures, type Treasure, type TreasureCategory } from './progressTreasures';
import type { Effects, WorkspaceProps } from './workspace';
import './progress.css';

const effectNames: Record<string, string> = {
  ...passiveStats, ap: 'Sheet AP', dp: 'Sheet DP', inventory: 'Inventory slots', combatExp: 'Combat EXP (%)',
  lifeExp: 'Life EXP (%)', dropRate: 'Item drop rate (%)', mastery: 'Life mastery',
  gatheringSpeed: 'Gathering speed', fishingSpeed: 'Fishing speed',
  tradeProtection: 'Trade item protection (%)', specialDamage: 'Special attack damage (%)',
  castSpeed: 'Casting speed (%)', moveSpeed: 'Movement speed (%)', critLevel: 'Critical hit level',
  hiddenDr: 'Hidden damage reduction', hiddenEvasion: 'Hidden evasion', mp: 'Max MP/WP/SP',
  hpRecovery: 'HP recovery', gatheringExp: 'Gathering EXP (%)', alchemyExp: 'Alchemy EXP (%)',
  underwaterTime: 'Underwater breathing (s)', ignoreStunResist: 'Ignore stun, stiffness and freezing resistance (%)',
};

function effectText(effects: Effects) {
  return Object.entries(effects).flatMap(([stat, amount]) =>
    amount ? [(amount > 0 ? '+' : '') + amount.toLocaleString() + ' ' + (effectNames[stat] ?? stat)] : [],
  ).join(' · ');
}

function toggle<T,>(items: readonly T[], item: T, enabled: boolean) {
  return enabled ? [...new Set([...items, item])] : items.filter(value => value !== item);
}

function Source({ href, label }: { href: string; label: string }) {
  return <a className="text-link" href={href} target="_blank" rel="noreferrer">{label}</a>;
}

function Journals({ draft, patch }: WorkspaceProps) {
  const selected = journalSelection(draft);
  const completed = journalGroups.bartali.filter(entry => selected.has(entry.id)).length;
  const questTotal = barrier.length + anniversary.length + 1;
  const questCount = [...barrier, ...anniversary].filter(entry => selected.has(entry.id)).length +
    Number(journalGroups.olvia.some(entry => selected.has(entry.id)));
  const apply = (ids: Iterable<string>) => patch(changesForJournals(draft, new Set(ids)));
  function mark(entries: JournalEntry[], enabled: boolean) {
    const ids = new Set(selected);
    for (const { id } of entries) {
      if (enabled) ids.add(id);
      else ids.delete(id);
    }
    apply(ids);
  }
  function entryControl(entry: JournalEntry, historical = false) {
    return <label className="gear-progress-check" key={entry.id}>
      <input type="checkbox" checked={selected.has(entry.id)} onChange={event => mark([entry], event.target.checked)}/>
      <span>{entry.label}<small>{historical ? 'Migrated' : effectText(entry.effects)}</small></span>
    </label>;
  }
  return <section className="panel stack gear-progress">
    <div className="between gear-progress-heading">
      <h2>Journals</h2>
      <button type="button" className="btn small"
        disabled={completed === journalGroups.bartali.length && questCount === questTotal}
        onClick={() => apply([...selected, ...journalGroups.bartali.map(entry => entry.id),
          ...barrier.map(entry => entry.id), ...anniversary.map(entry => entry.id),
          ...(journalGroups.olvia.some(entry => selected.has(entry.id)) ? [] : [olvia.id])])}>Enable all</button>
    </div>
    <p className="note">Select rewards excluded from your base stats.</p>
    <p className="gear-progress-effects" role="status">{effectText(journalEffects(selected)) || 'No journal bonuses applied'}</p>
    <section className="stack">
      <div className="between gear-progress-heading">
        <h3>Igor Bartali’s Adventure Log</h3>
        <span>{completed} / {journalGroups.bartali.length} chapters</span>
      </div>
      <progress aria-label="Bartali chapters completed" value={completed} max={journalGroups.bartali.length}/>
      <div className="gear-progress-grid">
        {bartaliVolumes.map((entries, index) => {
          const count = entries.filter(entry => selected.has(entry.id)).length;
          return <details className="gear-progress-card" key={index}>
            <summary><span>Volume {index + 1}</span> <span>{count} / {entries.length}</span></summary>
            <div className="gear-progress-body">
              <button type="button" className="btn small" onClick={() => mark(entries, count < entries.length)}>
                {count < entries.length ? 'Mark volume complete' : 'Clear volume'}
              </button>
              {entries.map(entry => entryControl(entry))}
            </div>
          </details>;
        })}
      </div>
      <span className="note"><Source href={journalSources.bartali} label="Bartali reward reference"/></span>
    </section>
    <section className="stack">
      <div className="between gear-progress-heading"><h3>Quest and event rewards</h3><span>{questCount} / {questTotal} rewards</span></div>
      <div className="gear-progress-grid">
        <div className="gear-progress-card gear-progress-body">
          <h4>Serendia Elvia</h4>
          {barrier.map(entry => entryControl(entry))}
          <Source href={journalSources.barrier} label="Barrier rewards"/>
        </div>
        <div className="gear-progress-card gear-progress-body">
          <h4>10th Anniversary · Volume 1</h4>
          {anniversary.map(entry => entryControl(entry))}
          <Source href={journalSources.anniversary} label="Anniversary rewards"/>
        </div>
        <div className="gear-progress-card gear-progress-body">
          <h4>Olvia Academy</h4>
          {entryControl(olvia)}
          <p className="note">On PC, the December 17 migration grants +2 sheet AP and +2 sheet DP once for Olvia or any completed legacy quest below.</p>
          <details>
            <summary>Legacy quest history</summary>
            {migratedQuests.map(entry => entryControl(entry, true))}
          </details>
          <Source href={journalSources.olvia} label="Olvia migration details"/>
        </div>
      </div>
    </section>
  </section>;
}

function Passives({ draft, patch }: WorkspaceProps) {
  const progress = draft.progress ?? {};
  const update = (changes: Partial<Progress>) => patch({ progress: { ...progress, ...changes } });
  const className = draft.className ?? 'Warrior';
  const definitions = availableClassPassives(draft);
  const allRows = progress.classPassives?.[className] ?? [];
  const manualRows = allRows.filter(row => !row.skill);
  const rows: ClassPassive[] = [...definitions.map(({ id, name }) => allRows.find(row => row.skill === id) ??
    { skill: id, name, rank: 0, enabled: false, effects: {} }), ...manualRows];
  function saveRows(next: ClassPassive[]) {
    const hidden = allRows.filter(row => row.skill && !definitions.some(skill => skill.id === row.skill));
    const saved = next.filter(row => !row.skill || row.rank > 0);
    update({ classPassives: { ...progress.classPassives, [className]: [...saved, ...hidden] } });
  }
  function enableSkills() {
    saveRows(rows.map(row => {
      const definition = definitions.find(skill => skill.id === row.skill);
      if (!definition) return { ...row, enabled: row.rank > 0 };
      if (!definition.maxRank) return row;
      return { ...row, rank: Math.max(definition.maxRank, row.rank), enabled: true };
    }));
  }
  function changeRow(index: number, changes: Partial<ClassPassive>) {
    saveRows(rows.map((row, i) => i === index ? { ...row, ...changes } : row));
  }
  const fame = progress.fame ?? 0;
  const fameSkillIds = fameTiers.filter(tier => 'stat' in tier).map(tier => tier.points);
  const guildRanks = progress.guild ?? {};
  return <section className="panel stack gear-progress">
    <h2>Passives &amp; Fame</h2>
    <p className="gear-progress-effects" role="status">{effectText(passiveEffects(draft)) || 'No passive bonuses applied'}</p>
    <div className="gear-progress-grid gear-progress-passives">
      <section className="gear-progress-card gear-progress-body">
        <div className="between gear-progress-heading">
          <h3>Guild passives</h3>
          <button type="button" className="btn small"
            disabled={guildSkills.every(skill => guildRanks[skill.id] === skill.values.length)}
            onClick={() => update({ guild: Object.fromEntries(guildSkills.map(skill => [skill.id, skill.values.length])) })}>
            Enable all
          </button>
        </div>
        {guildSkills.map(skill => {
          const rank = guildRanks[skill.id] ?? 0;
          return <label className="gear-progress-rank" key={skill.id}>
            <span>{skill.label}<small>{rank ? effectText({ [skill.stat]: skill.values[rank - 1] }) : 'Inactive'}</small></span>
            <select value={rank} onChange={event => update({ guild: { ...guildRanks, [skill.id]: Number(event.target.value) } })}>
              <option value={0}>Off</option>
              {skill.values.map((_, index) => <option key={index} value={index + 1}>Rank {index + 1}</option>)}
            </select>
          </label>;
        })}
      </section>
      <section className="gear-progress-card gear-progress-body">
        <div className="between gear-progress-heading">
          <h3>Guild fame</h3>
          <button type="button" className="btn small" disabled={fame >= 900_000 && progress.fameSkills?.length === fameSkillIds.length}
            onClick={() => update({ fame: Math.max(fame, 900_000), fameSkills: fameSkillIds })}>Enable all</button>
        </div>
        <label className="field">Accumulated fame
          <input type="number" step={1} min={-2_000_000} value={progress.fame ?? ''} onChange={event => {
            const amount = event.target.valueAsNumber;
            if (event.target.value === '') update({ fame: undefined });
            else if (Number.isSafeInteger(amount) && amount >= -2_000_000) update({ fame: amount });
          }}/>
        </label>
        <p className="note">Select the unlocked passive skills your guild has learned.</p>
        <ul className="gear-progress-fame">
          {fameTiers.map(tier => <li key={tier.points}>
            {'stat' in tier ? <label className="gear-progress-check">
              <input type="checkbox" disabled={fame < tier.points}
                checked={fame >= tier.points && (progress.fameSkills?.includes(tier.points) ?? false)}
                onChange={event => update({ fameSkills: toggle(progress.fameSkills ?? [], tier.points, event.target.checked) })}/>
              <span><b>{tier.points.toLocaleString()}</b> {tier.label}</span>
            </label> : <span><b>{tier.points.toLocaleString()}</b> {tier.label}</span>}
          </li>)}
        </ul>
        <Source href={guildSource} label="Guild skill and fame reference"/>
      </section>
    </div>
    <section className="gear-progress-card gear-progress-body">
      <div className="between gear-progress-heading">
        <h3>{className} passives</h3>
        <button type="button" className="btn small" onClick={enableSkills}>Enable all eligible ranks</button>
      </div>
      <p className="note">Ranks follow character level and specialization. For custom skills, enter the learned rank and total effects from the in-game description.</p>
      {rows.map((row, index) => {
        const definition = definitions.find(skill => skill.id === row.skill);
        const rank = definition ? Math.min(row.rank, definition.maxRank) : row.rank;
        return <details className="gear-progress-card" key={index}>
          <summary><span>{definition?.name ?? (row.name || 'Custom passive')}</span>
            <span>{rank ? 'Rank ' + rank : 'Unlearned'}</span></summary>
          <div className="gear-progress-body">
            {!definition && <label className="field">Skill name
              <input value={row.name} maxLength={80}
                onChange={event => changeRow(index, { name: event.target.value })}/>
            </label>}
            <div className="row">
              <label className="field">Rank
                {definition ? <select value={rank} disabled={!definition.maxRank} onChange={event => {
                  const value = Number(event.target.value);
                  changeRow(index, { rank: value, enabled: value > 0 });
                }}>
                  <option value={0}>Unlearned</option>
                  {definition.ranks.slice(0, definition.maxRank).map(([level], i) =>
                    <option key={i} value={i + 1}>Rank {i + 1} · Lv. {level}</option>)}
                </select> : <input type="number" min={0} step={1} max={99} value={rank}
                  onChange={event => {
                    const value = event.target.value === '' ? 0 : event.target.valueAsNumber;
                    if (Number.isInteger(value) && value >= 0 && value <= 99) {
                      changeRow(index, { rank: value, enabled: value > 0, effects: {} });
                    }
                  }}/>}
              </label>
              <label className="gear-progress-check">
                <input type="checkbox" checked={rank > 0 && row.enabled} disabled={!rank}
                  onChange={event => changeRow(index, { enabled: event.target.checked })}/> Apply to build
              </label>
              {!definition && <button type="button" className="btn small"
                onClick={() => saveRows(rows.filter((_, i) => i !== index))}>Remove skill</button>}
            </div>
            {definition && <p className="note">{rank ? effectText(classPassiveRankEffects(definition, rank)) :
              'Available from Lv. ' + definition.ranks[0][0]}</p>}
            {!definition && rank > 0 && <div className="gear-progress-grid">
              {(Object.entries(passiveStats) as [PassiveStat, string][]).map(([stat, label]) => <label className="field" key={stat}>
                {label}
                <input type="number" min={-100_000} max={100_000} step="any" value={row.effects[stat] ?? ''}
                  onChange={event => {
                    const amount = event.target.valueAsNumber;
                    const effects = { ...row.effects };
                    if (event.target.value === '') delete effects[stat];
                    else if (Number.isFinite(amount) && Math.abs(amount) <= 100_000) effects[stat] = amount;
                    else return;
                    changeRow(index, { effects });
                  }}/>
              </label>)}
            </div>}
          </div>
        </details>;
      })}
      <div><button type="button" className="btn small" disabled={manualRows.length >= maxManualClassPassives}
        onClick={() => saveRows([...rows, { name: '', rank: 0, enabled: false, effects: {} }])}>Add a class passive</button></div>
      <div className="row note">
        <Source href={masterySource} label="Infinite Mastery update"/>
        <Source href={classPassiveSource} label="Class rank reference"/>
      </div>
    </section>
  </section>;
}

function complete(treasure: Treasure, entry?: TreasureProgress) {
  return !!(entry?.collected || entry?.enhancement ||
    (treasure.pieces.length && entry?.pieces?.length === treasure.pieces.length));
}

function TreasureTracker({ draft, patch }: WorkspaceProps) {
  const [category, setCategory] = useState<TreasureCategory | 'All'>('All');
  const [hideCompleted, setHideCompleted] = useState(false);
  const progress = draft.progress ?? {};
  const savedEntries = progress.treasures ?? {};
  const entryFor = (id: string) => currentTreasureProgress(id, savedEntries[id]);
  const tracked = treasures.filter(treasure => treasure.category !== 'Other');
  const completed = tracked.filter(treasure => complete(treasure, entryFor(treasure.id))).length;
  const visible = treasures.filter(treasure => (category === 'All' || category === treasure.category) &&
    (!hideCompleted || !complete(treasure, entryFor(treasure.id))));
  function update(id: string, change: Partial<TreasureProgress>) {
    patch({ progress: { ...progress, treasures: { ...savedEntries, [id]: { ...entryFor(id), ...change } } } });
  }
  return <section className="panel stack gear-progress">
    <div className="between gear-progress-heading">
      <h2>Treasure tracker</h2>
      <span role="status">{completed} / {tracked.length} main treasures</span>
    </div>
    <progress aria-label="Main treasures collected" value={completed} max={tracked.length}/>
    <div className="between gear-progress-heading">
      <div className="row" role="group" aria-label="Treasure category">
        {(['All', ...treasureCategories] as const).map(item => <button type="button" className="btn small"
          aria-pressed={category === item} key={item} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <label className="gear-progress-check"><input type="checkbox" checked={hideCompleted}
        onChange={event => setHideCompleted(event.target.checked)}/> Hide completed</label>
    </div>
    {!visible.length && <p className="note">No unfinished treasures in this category.</p>}
    {treasureCategories.map(group => {
      const groupItems = visible.filter(treasure => treasure.category === group);
      return groupItems.length > 0 && <section className="stack" key={group}>
        <h3>{group}</h3>
        <div className="gear-progress-grid">
          {groupItems.map(treasure => {
            const entry = entryFor(treasure.id);
            const done = complete(treasure, entry);
            return <details key={treasure.id} className="gear-progress-card">
              <summary><span>{treasure.name}</span>
                <span>{done ? 'Collected' : treasure.pieces.length ? (entry?.pieces?.length ?? 0) + ' / ' + treasure.pieces.length : 'Missing'}</span>
              </summary>
              <div className="gear-progress-body">
                {treasure.id === 'trina' ? <label className="field">Enhancement
                  <select value={entry?.enhancement ?? ''} onChange={event => {
                    const value = event.target.value;
                    update(treasure.id, { enhancement: value === 'TET' || value === 'PEN' ? value : undefined });
                  }}>
                    <option value="">Missing</option><option>TET</option><option>PEN</option>
                  </select>
                </label> : <label className="gear-progress-check">
                  <input type="checkbox" checked={entry?.collected ?? false}
                    onChange={event => update(treasure.id, { collected: event.target.checked })}/>
                  <span>{treasure.pieces.length ? 'Already collected the full item or set' : 'Collected'}</span>
                </label>}
                {treasure.pieces.map((piece, index) => <label key={piece} className="gear-progress-check">
                  <input type="checkbox" checked={entry?.pieces?.includes(index) ?? false}
                    onChange={event => update(treasure.id, { pieces: toggle(entry?.pieces ?? [], index, event.target.checked) })}/>
                  <span>{piece}</span>
                </label>)}
              </div>
            </details>;
          })}
        </div>
      </section>;
    })}
    <span className="note"><Source href={treasureSource} label="Treasure roster reference"/></span>
  </section>;
}

export default function ProgressPanel(props: WorkspaceProps) {
  if (props.view === 'treasures') return <TreasureTracker {...props}/>;
  if (props.view === 'journals') return <Journals {...props}/>;
  return <Passives {...props}/>;
}
