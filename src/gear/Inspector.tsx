import { useState } from 'react';
import { BarChart3, Coins, Search, Shield, SlidersHorizontal } from 'lucide-react';
import { lifeSkills, rankMastery } from './character';
import { resolve } from './equipment';
import { slots, totals, type Build } from './model';
import { monsterAp } from './monsterAp';
import { hasPiece, title } from './PieceEditor';
import { presetReplacesSlot, statName } from './presets';
import { searchText } from './search';
import { effects, equipmentSets, extraCosts, type WorkspaceProps } from './workspace';
import './inspector.css';

const tabs = [
  ['Stats', BarChart3],
  ['Silver', Coins],
  ['Caps', Shield],
] as const;
type Tab = typeof tabs[number][0];
const statSections = [
  ['all', 'All'],
  ['offense', 'Offense'],
  ['defense', 'Defense'],
  ['combat', 'Combat'],
  ['life', 'Life'],
] as const;
type StatSection = typeof statSections[number][0];
const species = [
  ['human', 'Human'], ['kamasylvia', 'Kamasylvian'], ['demihuman', 'Demihuman'],
  ['normal', 'Normal'], ['edania', 'Edania'],
] as const;
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

type StatRow = [label: string, value: number | null | undefined, unit?: string];
type StatGroup = [label: string, rows: StatRow[], section?: Exclude<StatSection, 'all'>];

function show(value: StatRow[1], unit = '') {
  return value == null ? '—' : number.format(value) + unit;
}

function readout(draft: Build) {
  const sheet = totals(draft);
  const extra = effects(draft);
  const all = sheet.all + (extra.all ?? 0);
  const monster = sheet.monster + (extra.monster ?? 0);
  const adventurer = extra.pvp ?? extra.adventurer ?? extra.adventure;
  const offense = (hand: 'ap' | 'aap', ap: number, bracket: typeof sheet.main, unit: string): StatRow[] => {
    const total = ap < 0 || bracket.bonus === null ? null : ap + bracket.bonus + all;
    const pve = monsterAp(draft, hand);
    return [
      ['Total ' + unit, total],
      ['Adventure ' + unit, total === null ? null : total + (adventurer ?? 0)],
      ['Monster ' + unit, pve],
      ...species.map(([key, label]): StatRow => [label + ' ' + unit, pve === null ? null : pve + (extra[key] ?? 0)]),
    ];
  };
  return { sheet, extra, all, monster, adventurer,
    succession: offense('ap', sheet.ap, sheet.main, 'AP'),
    awakening: offense('aap', sheet.aap, sheet.awakening, 'AAP'),
  };
}

function StatList({ groups }: { groups: StatGroup[] }) {
  return groups.map(([label, rows]) => <section key={label} className="gear-inspector-group">
    <h3>{label}</h3>
    <dl>{rows.map(([name, value, unit]) => <div key={name}>
      <dt>{name}</dt><dd className={value == null ? 'gear-inspector-empty' : undefined}>{show(value, unit)}</dd>
    </div>)}</dl>
  </section>);
}

function Stats({ data, draft, query, setQuery }: {
  data: ReturnType<typeof readout>; draft: Build; query: string; setQuery: (query: string) => void;
}) {
  const { sheet, extra, all, monster, adventurer, succession, awakening } = data;
  const [section, setSection] = useState<StatSection>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [headline, setHeadline] = useState('totals');
  const [showAdventure, setShowAdventure] = useState(true);
  const [showMonster, setShowMonster] = useState(true);
  const [showSpecies, setShowSpecies] = useState('all');
  const [life, setLife] = useState('all');
  const offenseRows = (rows: StatRow[]) => rows.filter((_, i) => {
    if (i === 0) return true;
    if (i === 1) return showAdventure;
    if (i === 2) return showMonster;
    return showMonster && (showSpecies === 'all' || species[i - 3][0] === showSpecies);
  });
  const labels = new Set(['all', 'monster', 'dr', 'adventurer', 'adventure', 'pvp', ...species.map(([key]) => key)]);
  const tracked = (key: string, label: string, unit?: string): StatRow => {
    labels.add(key);
    return [label, extra[key], unit];
  };
  const statGroups: StatGroup[] = [
    ...(headline === 'score' ? [['Gear score', [
      ['Gear score', Math.floor((sheet.ap + sheet.aap) / 2) + sheet.dp],
    ], 'offense'] as StatGroup] : []),
    ['Succession' + (draft.character?.spec === 'succession' ? ' · Selected' : ''), offenseRows(succession), 'offense'],
    ['Awakening' + (draft.character?.spec === 'awakening' ? ' · Selected' : ''), offenseRows(awakening), 'offense'],
    ['Attack', [
      ['Sheet AP', sheet.ap], ['Sheet AAP', sheet.aap],
      ['Bonus AP', sheet.main.bonus], ['Bonus AAP', sheet.awakening.bonus],
      ['Hidden / All AP', all], ['Extra monster AP', monster],
      ['Succession monster bracket AP', sheet.main.monster], ['Awakening monster bracket AP', sheet.awakening.monster],
      ['Extra AP against adventurers', adventurer], tracked('accuracy', 'Accuracy'), tracked('hiddenAccuracy', 'Hidden accuracy'),
    ], 'offense'],
    ['Defense', [
      ['Sheet DP', sheet.dp], ['Bracket damage reduction (DR)', sheet.defense.bonus], ['DR rate', sheet.defense.rate.bonus, '%'],
      tracked('visibleDr', 'Visible item damage reduction'),
      ['Extra damage reduction (DR)', sheet.dr + (extra.dr ?? 0)],
      tracked('hiddenDr', 'Hidden DR'), tracked('monsterDr', 'Additional monster DR'),
      tracked('evasion', 'Evasion'), tracked('hiddenEvasion', 'Hidden evasion'),
    ], 'defense'],
    ['Character', [
      tracked('hp', 'Health (HP)'), tracked('mp', 'MP / WP / SP'), tracked('stamina', 'Stamina'),
      tracked('weight', 'Weight limit', ' LT'), tracked('inventory', 'Inventory slots'),
    ], 'defense'],
    ['Resistance', [
      tracked('allResistance', 'All resistance', '%'), tracked('stunResist', 'Stun / stiffness / freezing resistance', '%'),
      tracked('grappleResist', 'Grapple resistance', '%'), tracked('knockdownResist', 'Knockdown / bound resistance', '%'),
      tracked('knockbackResist', 'Knockback / floating resistance', '%'), tracked('ignoreResist', 'Ignore resistance', '%'),
    ], 'combat'],
    ['Combat effects', [
      tracked('critRate', 'Critical hit chance', '%'), tracked('critDamage', 'Critical hit damage', '%'),
      tracked('backDamage', 'Back attack damage', '%'), tracked('downDamage', 'Down attack damage', '%'),
      tracked('airDamage', 'Air attack damage', '%'), tracked('bsrRecovery', 'Black Spirit Rage recovery', '%'),
      tracked('attackSpeed', 'Attack speed', '%'), tracked('castSpeed', 'Casting speed', '%'),
      tracked('moveSpeed', 'Movement speed', '%'), tracked('dropRate', 'Item drop rate', '%'),
      tracked('attackSpeedLevel', 'Attack speed level'), tracked('castSpeedLevel', 'Casting speed level'),
    ], 'combat'],
    ['Life skills', [
      tracked('lifeMastery', 'Global life mastery bonus'), tracked('lifeExp', 'Life EXP', '%'),
      tracked('gatheringTime', 'Gathering time', ' s'),
    ], 'life'],
  ];
  for (const skill of lifeSkills) labels.add(skill.toLowerCase() + 'Mastery');
  const other: StatRow[] = Object.entries(extra).filter(([key]) => !labels.has(key))
    .map(([key, value]) => [statName(key), value]);
  if (other.length) statGroups.push(['Other effects', other, 'combat']);
  const setGroups = new Map<string, { pieces: number; required: number; rows: StatRow[] }>();
  for (const set of equipmentSets(draft)) {
    const group = setGroups.get(set.name) ?? { pieces: set.pieces, required: 0, rows: [] as StatRow[] };
    group.required = Math.max(group.required, set.required);
    if (set.active) {
      for (const [key, value] of Object.entries(set.effects)) {
        group.rows.push([set.required + '-piece · ' + statName(key), value]);
      }
    }
    setGroups.set(set.name, group);
  }
  for (const [name, { pieces, required, rows }] of setGroups) {
    if (rows.length) statGroups.push([name + ' · ' + pieces + ' of ' + required + ' pieces', rows, 'combat']);
  }
  const terms = query.trim().split(/\s+/).map(searchText).filter(Boolean);
  const matches = (label: string) => {
    const text = searchText(label);
    return terms.every(term => text.includes(term));
  };
  const sectionActive = (groupSection?: Exclude<StatSection, 'all'>) =>
    section === 'all' || groupSection === section;
  const groups = statGroups
    .filter(([, , groupSection]) => sectionActive(groupSection))
    .map(([group, rows, groupSection]): StatGroup => [group, rows.filter(([label]) => {
      return matches(group + ' ' + label);
    }), groupSection]).filter(([, rows]) => rows.length);
  const visibleLife = !sectionActive('life') ? [] : lifeSkills.flatMap<{ skill: typeof lifeSkills[number]; rank: string; mastery: string }>(skill => {
    const progress = draft.character?.life?.[skill];
    const rank = progress ? progress.rank + ' ' + progress.level : 'Rank unentered';
    if ((life !== 'all' && life !== skill) || !matches('life skill progress mastery ' + skill + ' ' + rank)) return [];
    if (skill === 'Bartering') return [{ skill, rank, mastery: 'Mastery unavailable' }];
    const skillBonus = extra[skill.toLowerCase() + 'Mastery'];
    const bonus = (extra.lifeMastery ?? 0) + (skillBonus ?? 0);
    const mastery = progress
      ? 'Mastery ' + show(rankMastery(draft, skill) + bonus)
      : extra.lifeMastery !== undefined || skillBonus !== undefined ? 'Tracked bonus ' + show(bonus) : 'Mastery —';
    return [{ skill, rank, mastery }];
  });

  return <>
    <div className="gear-inspector-controls">
      <div className="gear-inspector-search-row">
        <div className="gear-inspector-search">
          <Search size={14} aria-hidden="true"/>
          <input type="search" aria-label="Search stats" placeholder="Search stats..."
            value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <button type="button" className={'btn small gear-inspector-filter-btn' + (showFilters ? ' active' : '')}
          aria-expanded={showFilters} aria-label="Display filters" title="Display filters"
          onClick={() => setShowFilters(open => !open)}>
          <SlidersHorizontal size={13} aria-hidden="true"/>
        </button>
      </div>
      <div className="gear-inspector-sections" role="group" aria-label="Filter stat sections">
        {statSections.map(([id, label]) => <button key={id} type="button"
          className={'btn small' + (section === id ? ' active' : '')}
          aria-pressed={section === id} onClick={() => setSection(id)}>
          {label}
        </button>)}
      </div>
      {showFilters && <div className="gear-inspector-options gear-inspector-options-body">
        <label className="field">Summary
          <select value={headline} onChange={event => setHeadline(event.target.value)}>
            <option value="totals">Attack totals</option><option value="score">Gear score and attack totals</option>
          </select>
        </label>
        <label><input type="checkbox" checked={showAdventure} onChange={event => setShowAdventure(event.target.checked)} /> Adventure AP</label>
        <label><input type="checkbox" checked={showMonster} onChange={event => setShowMonster(event.target.checked)} /> Monster and species AP</label>
        {showMonster && <label className="field">Species
          <select value={showSpecies} onChange={event => setShowSpecies(event.target.value)}>
            <option value="all">All species</option><option value="none">None</option>
            {species.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>}
        <label className="field">Life skill progress
          <select value={life} onChange={event => setLife(event.target.value)}>
            <option value="all">All skills</option>
            {lifeSkills.map(skill => <option value={skill} key={skill}>{skill}</option>)}
          </select>
        </label>
      </div>}
    </div>
    <StatList groups={groups} />
    {!groups.length && !visibleLife.length && <p role="status" className="note">
      No matching stats.{section !== 'all' && <> <button type="button" className="text-link" onClick={() => setSection('all')}>Show all sections</button></>}
    </p>}
    {!!visibleLife.length &&
      <section className="gear-inspector-group">
        <h3>Life skill progress</h3>
        <dl>{visibleLife.map(({ skill, rank, mastery }) => <div key={skill}>
          <dt>{skill}</dt><dd>{mastery}<small>{rank}</small></dd>
        </div>)}</dl>
      </section>}
    <details className="gear-inspector-notes">
      <summary>Notes &amp; data scope</summary>
      <p className="note">Tracked build contributions include active armor set bonuses. A dash means a value is unavailable. Monster and species AP are shown before zone caps. Life mastery combines rank and current build bonuses.</p>
    </details>
  </>;
}

function Silver({ draft, region }: Pick<WorkspaceProps, 'draft' | 'region'>) {
  const equipment = draft.pieces.flatMap((piece, index) => {
    if (presetReplacesSlot(draft, index) || !hasPiece(piece)) return [];
    const quote = piece.market;
    const missing = quote === 'reprice' || (quote && quote.region !== region);
    const resolved = resolve(piece.equipment);
    const label = title(piece) || slots[index].label;
    const source = missing ? '' : quote ? region.toUpperCase() + ' market quote'
      : piece.cost ? 'Recorded cost' : 'Owned / zero cost';
    const materials = [resolved?.step && show(resolved.step.total) + ' Caphras Stones',
      resolved?.item.reform].filter(Boolean).join(' · ');
    const group = index === 14 || index === 15 ? 'Artifacts' : slots[index].group;
    return [{ label, quantity: 1, cost: missing ? null : piece.cost, group,
      source: [label !== slots[index].label && slots[index].label, source, materials].filter(Boolean).join(' · ') }];
  });
  const extras = extraCosts(draft, region).map(line => ({
    ...line, group: line.label.endsWith(' / hour') ? 'Consumables per hour' : 'Other', source: '',
    label: line.label.replace(/ \/ hour$/, ''),
  }));
  const lines = [...equipment, ...extras.filter(line => line.group !== 'Consumables per hour')];
  const hourly = extras.filter(line => line.group === 'Consumables per hour');
  const known = lines.reduce((sum, line) => sum + (line.cost ?? 0), 0);
  const missing = lines.filter(line => line.cost === null).length;
  const groups = new Map<string, typeof lines>();
  for (const line of [...lines, ...hourly]) {
    const group = groups.get(line.group);
    if (group) group.push(line);
    else groups.set(line.group, [line]);
  }
  const emptySlots = slots.filter((_, index) => !presetReplacesSlot(draft, index) && !hasPiece(draft.pieces[index]));

  return <>
    <StatList groups={[[missing ? 'Known subtotal (' + region.toUpperCase() + ')' : 'Planned total (' + region.toUpperCase() + ')', [
      ['Silver', known], ...(missing ? [['Unpriced lines', missing] as StatRow] : []),
    ]]]} />
    {!groups.size && <p className="note">Equip gear or add a priced preset to see costs.</p>}
    {[...groups].map(([group, rows]) => <section key={group} className="gear-inspector-group">
      <h3>{group}</h3>
      <dl>{rows.map(({ label, source, quantity, cost }, index) => <div key={index}>
        <dt>{label}{source && <small>{source}</small>}</dt>
        <dd>×{show(quantity)}<small>{cost === null ? 'Price needed' : show(cost)}
          {group !== 'Consumables per hour' && !missing && known > 0 && cost !== null && cost > 0 &&
            ' · ' + show(cost / known * 100, '%')}</small></dd>
      </div>)}</dl>
    </section>)}
    {!!emptySlots.length && <details className="gear-inspector-notes">
      <summary>Empty slots ({emptySlots.length})</summary>
      <p className="note">{emptySlots.map(slot => slot.label).join(' · ')}</p>
    </details>}
    <details className="gear-inspector-notes">
      <summary>Notes &amp; pricing scope</summary>
      <p className="note">{region.toUpperCase()} planned costs in silver. Equipment prices include any recorded Caphras and reform costs.</p>
    </details>
  </>;
}

const capNames = ['Tier 1', 'Tier 2', 'Siege'] as const;

const capLimits: [string, number[], string?][] = [
  ['Total AP', [395, 680, 560]], ['Total AAP', [395, 680, 560]],
  ['Melee evasion', [738, 908, 768]], ['Ranged evasion', [738, 908, 768]], ['Magic evasion', [738, 908, 768]],
  ['Melee DR', [335, 530, 410]], ['Ranged DR', [335, 530, 410]], ['Magic DR', [335, 530, 410]],
  ['Damage reduction rate', [20, 30, 20], '%'], ['Accuracy', [650, 820, 680]],
  ['Health (HP)', [6500, 11000]], ['HP recovery per hit', [5]], ['Stamina', [2100]],
  ['Black Spirit Rage', [100], '%'], ['Black Spirit Rage recovery', [0.15], '%'],
  ['Critical hit chance', [20], '%'], ['Critical hit damage', [20], '%'],
  ['Back attack damage', [20], '%'], ['Down attack damage', [20], '%'], ['Air attack damage', [20], '%'],
];

function Caps({ data }: { data: ReturnType<typeof readout> }) {
  const [cap, setCap] = useState(0);
  const tracked: Record<string, number | null | undefined> = {
    'Total AP': data.succession[0][1], 'Total AAP': data.awakening[0][1],
    'Damage reduction rate': data.sheet.defense.rate.bonus,
  };
  const { extra } = data;
  const evasion = extra.evasion === undefined && extra.hiddenEvasion === undefined
    ? undefined : (extra.evasion ?? 0) + (extra.hiddenEvasion ?? 0);
  const reduction = extra.visibleDr === undefined && extra.hiddenDr === undefined
    ? undefined : (extra.visibleDr ?? 0) + (extra.hiddenDr ?? 0);
  const partial: Record<string, number | undefined> = {
    'Melee evasion': evasion, 'Ranged evasion': evasion, 'Magic evasion': evasion,
    'Melee DR': reduction, 'Ranged DR': reduction, 'Magic DR': reduction,
    Accuracy: extra.accuracy, 'Health (HP)': extra.hp, Stamina: extra.stamina,
    'Critical hit chance': extra.critRate, 'Critical hit damage': extra.critDamage,
    'Back attack damage': extra.backDamage, 'Down attack damage': extra.downDamage, 'Air attack damage': extra.airDamage,
    'Black Spirit Rage recovery': extra.bsrRecovery,
  };
  const rows = capLimits.map(([label, limits, unit]) => ({
    label, limit: limits[cap] as number | undefined, yours: tracked[label], unit,
  }));
  const comparable = rows.filter(row => row.limit != null && row.yours != null);
  const met = comparable.filter(row => row.yours != null && row.limit != null && row.yours >= row.limit).length;
  return <>
    <div className="gear-inspector-cap-bar">
      <select aria-label="Node War & Siege limits" value={cap} onChange={event => setCap(Number(event.target.value))}>
        {capNames.map((name, index) => <option key={name} value={index}>{name}</option>)}
      </select>
      <span className="note">{met} / {comparable.length} at cap</span>
    </div>
    <table className="gear-inspector-caps">
      <thead><tr><th scope="col">Stat</th><th scope="col">Limit</th><th scope="col">Build</th></tr></thead>
      <tbody>{rows.map(({ label, limit, yours, unit }) => <tr key={label}>
        <th scope="row">{label}</th><td>{show(limit, unit)}</td>
        <td className={yours == null ? 'gear-inspector-empty' : undefined}>{show(yours, unit)}
          {limit != null && yours != null && yours >= limit && <small className="positive">At cap</small>}
          {yours == null && partial[label] != null && <small>Tracked partial {show(partial[label], unit)}</small>}
        </td>
      </tr>)}</tbody>
    </table>
    <details className="gear-inspector-notes">
      <summary>Notes &amp; source</summary>
      <p className="note">A dash means a limit or full build stat is unavailable. Reference limits from <a className="text-link" href="https://garmoth.com/character/default">Garmoth Gear Builder</a>.</p>
    </details>
  </>;
}

export default function Inspector({ draft, region }: WorkspaceProps) {
  const [tab, setTab] = useState<Tab>('Stats');
  const [query, setQuery] = useState('');
  const data = readout(draft);
  return <section className="panel gear-inspector" aria-label="Build inspector">
    <div className="gear-inspector-tabs" role="group" aria-label="Inspect build">
      {tabs.map(([name, Icon]) => <button key={name} type="button" className={'gear-inspector-tab' + (tab === name ? ' active' : '')}
        aria-pressed={tab === name} onClick={() => setTab(name)}>
        <Icon size={13} aria-hidden="true"/><span>{name}</span>
      </button>)}
    </div>
    <div hidden={tab !== 'Stats'} className="gear-inspector-view" role="region" aria-label="Stats" tabIndex={0}>
      <Stats data={data} draft={draft} query={query} setQuery={setQuery} />
    </div>
    {tab === 'Silver' && <div className="gear-inspector-view" role="region" aria-label="Silver" tabIndex={0}>
      <Silver draft={draft} region={region} />
    </div>}
    <div hidden={tab !== 'Caps'} className="gear-inspector-view" role="region" aria-label="Caps" tabIndex={0}>
      <Caps data={data} />
    </div>
  </section>;
}
