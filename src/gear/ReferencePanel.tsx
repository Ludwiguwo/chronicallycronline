import { useMemo, useState } from 'react';
import { SPOTS, filterSpots } from '../grind/spots';
import { formatSilver } from '../lib/format';
import { attack, defense } from './brackets';
import { requirement, resolve } from './equipment';
import { slots, totals, type Limits } from './model';
import { monsterApCap, monsterApCapCount } from './monsterCaps';
import { title } from './PieceEditor';
import { usePrices } from './prices';
import { candidates, priceChanges, priceIds, type Goal } from './routes';
import type { WorkspaceProps } from './workspace';
import './reference.css';

const bracketSource = 'https://bdoatlas.com/brackets/';
const extendedBracketSource = 'https://garmoth.com/character/default/brackets';
const monsterSource = 'https://orbit-games.com/en/black-desert-en/equipment-bdo-en/gear-bonuses-ap-thresholds/';
const rateSource = 'https://www.blackdesertfoundry.com/ap-and-dp-brackets-guide/';
const zoneSource = 'https://garmoth.com/grind-tracker/monster-ap-caps';
const patchSource = 'https://bdx.gg/patches/2026-12-17/';

type Hand = Goal['hand'];
const unit = { ap: 'AP', aap: 'AAP' };
const monsterMaxAp = 450;
const referenceMaxAp = 500;
const plannerMaxDp = 531;
const referenceMaxDrDp = 700;
const referenceMaxRateDp = 999;

function range(start: number, end: number) {
  return start === end ? String(start) : start + '–' + end;
}

function thresholds(read: (value: number) => { next?: [number, number] }) {
  const starts = [0];
  for (let next = read(0).next; next; next = read(next[0]).next) starts.push(next[0]);
  return starts;
}

type Bracket = { bonus: number | null; next?: [number, number] };

function readExtended(value: number, read: (value: number) => Bracket, steps: [number, number][]): Bracket {
  const first = steps[0];
  if (value < first[0]) {
    const current = read(value);
    return { bonus: current.bonus, next: current.next ?? first };
  }
  return {
    bonus: steps.findLast(([start]) => start <= value)?.[1] ?? null,
    next: steps.find(([start]) => start > value),
  };
}

// These additional steps are for the reference view. The planner uses brackets.ts.
const extraApSteps = Array.from({ length: 25 }, (_, index): [number, number] => [451 + 2 * index, 299 + 2 * index]);
const extraDrSteps = Array.from({ length: 34 }, (_, index): [number, number] => [531 + 5 * index, 101 + index]);
const referenceAp = (value: number) => readExtended(value, attack, extraApSteps);
const referenceDr = (value: number) => readExtended(value, defense, extraDrSteps);
const referenceRate = (value: number) => defense(Math.min(value, plannerMaxDp)).rate;

const apStarts = thresholds(referenceAp);
const drStarts = thresholds(referenceDr);
const rateStarts = thresholds(referenceRate);

function HandSelect({ hand, set }: { hand: Hand; set: (hand: Hand) => void }) {
  return <label className="field">Weapon
    <select value={hand} onChange={event => set(event.target.value === 'aap' ? 'aap' : 'ap')}>
      <option value="ap">Main hand (AP)</option>
      <option value="aap">Awakening (AAP)</option>
    </select>
  </label>;
}

type Sheet = Record<'ap' | 'aap' | 'dp', number | null>;
type SheetField = keyof Sheet;

const sheetFields = [
  { key: 'ap', label: 'Main hand AP', inputMax: referenceMaxAp },
  { key: 'aap', label: 'Awakening AP', inputMax: referenceMaxAp },
  { key: 'dp', label: 'DP', inputMax: referenceMaxRateDp },
] as const;

const bracketRows = [
  { key: 'ap', label: 'Main hand AP', suffix: ' AP', read: referenceAp, max: referenceMaxAp },
  { key: 'aap', label: 'Awakening AP', suffix: ' AP', read: referenceAp, max: referenceMaxAp },
  { key: 'dp', label: 'DP · Flat DR', suffix: ' DR', read: referenceDr, max: referenceMaxDrDp },
  { key: 'dp', label: 'DP · DR rate', suffix: ' pp', read: referenceRate, max: referenceMaxRateDp },
] as const;

function sheetValue(raw: string, max: number) {
  return /^\d+$/.test(raw) && Number(raw) <= max ? Number(raw) : null;
}

function readBracket(row: typeof bracketRows[number], value: number | null) {
  return value !== null && value >= 0 && value <= row.max ? row.read(value) : undefined;
}

function monsterBonus(value: number | null) {
  return value !== null && value >= 0 && value <= monsterMaxAp ? attack(value).monster : null;
}

function signed(delta: number) {
  return (delta > 0 ? '+' : '') + delta;
}

function Summary({ row, value }: { row: typeof bracketRows[number]; value: number | null }) {
  const bracket = readBracket(row, value);
  const suffix = row.suffix === ' pp' ? '% DR rate' : row.suffix;
  const bonus = bracket?.bonus;
  const next = bracket?.next;
  return <div className="gear-ref-summary">
    <strong>{row.label}</strong>
    <div>{value === null ? 'Sheet value unavailable' : value + ' sheet'} · {bonus == null ? 'Bonus unknown' : '+' + bonus + suffix}</div>
    <small className="note">{next && value !== null
      ? 'Next at ' + next[0] + ' (+' + (next[0] - value) + ' sheet) for +' + next[1] + suffix
      : bonus == null ? 'Outside reference range or missing value' : 'Final listed bracket'}</small>
  </div>;
}

function GoalComparison({ name, current, target }: { name: string; current: Sheet; target: Sheet }) {
  return <div className="gear-ref-summary">
    <strong>{name}</strong>
    <table className="gear-ref-table">
      <thead><tr><th scope="col">Stat</th><th scope="col">Sheet target</th><th scope="col">Sheet change</th>
        <th scope="col">Target bonus</th><th scope="col">Bonus change</th></tr></thead>
      <tbody>{bracketRows.map(row => {
        const value = target[row.key];
        const from = current[row.key];
        const oldBonus = readBracket(row, from)?.bonus;
        const newBonus = readBracket(row, value)?.bonus;
        const suffix = row.suffix === ' pp' ? '%' : row.suffix;
        return <tr key={row.label}>
          <th scope="row">{row.label}</th>
          <td>{value ?? '—'}</td>
          <td>{value === null || from === null ? '—' : signed(value - from)}</td>
          <td>{newBonus == null ? value === null ? '—' : 'Unknown' : '+' + newBonus + suffix}</td>
          <td>{oldBonus == null || newBonus == null ? '—' : signed(newBonus - oldBonus) + row.suffix}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function ReferenceTable({ heading, sheet, bonus, starts, last, step, current, goal, suffix }: {
  heading: string; sheet: string; bonus: string; starts: number[]; last: number;
  step: (value: number) => number | null; current: number[]; goal?: number[]; suffix?: string;
}) {
  return <details className="gear-ref-details">
    <summary>{heading}</summary>
    <table className="gear-ref-table">
      <thead><tr><th scope="col">{sheet}</th><th scope="col">{bonus}</th><th scope="col">Reference</th></tr></thead>
      <tbody>{starts.map((start, index) => {
        const end = (starts[index + 1] ?? last + 1) - 1;
        const here = (n: number) => n >= start && n <= end;
        const draft = current.some(here);
        const target = goal?.some(here);
        return <tr key={start} className={draft || target ? 'gear-ref-highlight' : undefined}>
          <th scope="row">{range(start, end)}</th><td>+{step(start)}{suffix}</td>
          <td>{[draft && 'Current', target && 'Goal'].filter(Boolean).join(' · ') || '—'}</td>
        </tr>;
      })}</tbody>
    </table>
  </details>;
}

function BracketReference({ draft, builds, params, region }: WorkspaceProps) {
  const stats = totals(draft);
  const [currentInput, setCurrentInput] = useState<Partial<Record<SheetField, string>>>({});
  const [targetInput, setTargetInput] = useState<Partial<Record<SheetField, string>>>({});
  const [goalName, setGoal] = useState('');
  const [zoneId, setZone] = useState(params.get('spot') ?? '');
  const goalBuild = builds.find(build => build.name === goalName);
  const spot = SPOTS.find(zone => zone.id === zoneId);
  const current: Sheet = { ap: stats.ap, aap: stats.aap, dp: stats.dp };
  const numericTarget: Sheet = { ap: null, aap: null, dp: null };
  for (const { key, inputMax } of sheetFields) {
    const raw = currentInput[key];
    current[key] = raw ? sheetValue(raw, inputMax) : stats[key];
    numericTarget[key] = sheetValue(targetInput[key] ?? '', inputMax);
  }
  const goals = [
    ...(Object.values(numericTarget).some(n => n !== null) ? [{ id: 'numeric', name: 'Numeric goal', sheet: numericTarget }] : []),
    ...(goalBuild ? [{ id: 'build', name: goalBuild.name + ' · Saved build', sheet: totals(goalBuild) }] : []),
    ...(spot ? [{ id: 'spot', name: spot.name + ' · Recommended sheet stats', sheet: { ap: spot.ap, aap: spot.ap, dp: spot.dp } }] : []),
  ];
  const targetAp = goals.flatMap(({ sheet }) => [sheet.ap, sheet.aap]).filter(n => n !== null);
  const targetDp = goals.map(({ sheet }) => sheet.dp).filter(n => n !== null);
  const target = params.get('target');
  const hand = params.get('hand') === 'aap' || target === 'aap' ? 'aap' : 'ap';
  const find = new URLSearchParams(spot
    ? { spot: spot.id, hand, region }
    : { target: target === 'dp' || target === 'rate' ? target : hand, region });

  return <section className="panel stack gear-ref">
    <h2>AP and DP brackets</h2>
    <p className="note">Current fields start from the draft. Clearing a current field restores its draft value. Reference edits are temporary.
      {' '}Reference coverage goes through 500 AP/AAP, 700 DP for flat DR, and 999 DP for DR rate.
      The planner and Find upgrades use the original ranges through 450 AP/AAP and 531 DP.</p>
    <div className="gear-ref-controls">
      {sheetFields.map(({ key, label, inputMax }) => {
        const raw = currentInput[key] ?? String(stats[key]);
        return <label className="field" key={key}>Current {label}
          <input type="number" min={0} max={inputMax} step={1} value={raw} placeholder={String(stats[key])} inputMode="numeric"
            aria-invalid={!!currentInput[key] && current[key] === null}
            onChange={event => setCurrentInput({ ...currentInput, [key]: event.target.value })}/>
        </label>;
      })}
    </div>
    <div className="gear-ref-grid">
      {bracketRows.map(row => <Summary key={row.label} row={row} value={current[row.key]}/>)}
    </div>
    <div className="gear-ref-controls">
      {sheetFields.map(({ key, label, inputMax }) => <label className="field" key={key}>Target {label}
        <input type="number" min={0} max={inputMax} step={1} value={targetInput[key] ?? ''} inputMode="numeric"
          aria-invalid={!!targetInput[key] && numericTarget[key] === null}
          onChange={event => setTargetInput({ ...targetInput, [key]: event.target.value })}/>
      </label>)}
    </div>
    <div className="gear-ref-controls">
      <label className="field">Grind spot goal
        <select value={spot?.id ?? ''} onChange={event => setZone(event.target.value)}>
          <option value="">No spot selected</option>
          {SPOTS.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
        </select>
      </label>
      {!!builds.length && <label className="field">Saved build goal
        <select value={goalBuild?.name ?? ''} onChange={event => setGoal(event.target.value)}>
          <option value="">No build selected</option>
          {builds.map(build => <option key={build.name}>{build.name}</option>)}
        </select>
      </label>}
    </div>
    {goals.map(goal => <GoalComparison key={goal.id} name={goal.name} current={current} target={goal.sheet}/>)}
    <div className="gear-ref-grid">
      <ReferenceTable heading="Bonus AP table" sheet="Sheet AP or AAP" bonus="Bonus AP" starts={apStarts}
        last={referenceMaxAp} step={n => referenceAp(n).bonus} current={[current.ap, current.aap].filter(n => n !== null)} goal={targetAp}/>
      <ReferenceTable heading="Flat DR table" sheet="Sheet DP" bonus="Bonus DR" starts={drStarts}
        last={referenceMaxDrDp} step={n => referenceDr(n).bonus} current={current.dp === null ? [] : [current.dp]} goal={targetDp}/>
      <ReferenceTable heading="DR rate table" sheet="Sheet DP" bonus="DR rate" starts={rateStarts}
        last={referenceMaxRateDp} step={n => referenceRate(n).bonus} current={current.dp === null ? [] : [current.dp]} goal={targetDp} suffix="%"/>
    </div>
    <p className="note">Bracket monster AP · Main {monsterBonus(current.ap) ?? 'unknown'} ·
      {' '}Awakening {monsterBonus(current.aap) ?? 'unknown'}.
      {' '}From 310 through 400 sheet AP, add 8 monster AP per point. From 401 through 450, add 16 per point. Monster AP is unknown above 450 sheet AP.</p>
    <div className="row">
      <a className="text-link" href={'#/gear?' + find}>{spot ? 'Find upgrades for this spot' : 'Find upgrades for the next draft bracket'}</a>
      <a className="text-link" href={bracketSource}>Base brackets (BDO Atlas)</a>
      <a className="text-link" href={extendedBracketSource}>Extended brackets (Garmoth)</a>
      <a className="text-link" href={rateSource}>DR rate (BDO Foundry)</a>
      <a className="text-link" href={monsterSource}>Monster AP formula</a>
    </div>
  </section>;
}

const revisedZones = new Set(['honglim-base', 'gyfin-rhasia-temple-underground', 'orzekea-elvia', 'jade-starlight-forest']);

function MonsterCaps({ params, region }: WorkspaceProps) {
  const [search, setSearch] = useState('');
  const [zoneId, setZone] = useState(params.get('spot') ?? '');
  const [manualTotal, setTotal] = useState('');
  const zones = filterSpots(SPOTS, search, '', 0, 0).sort((a, b) => a.name.localeCompare(b.name));
  const zone = SPOTS.find(spot => spot.id === zoneId);
  const cap = zone && monsterApCap(zone.id);
  const current = /^\d{1,5}$/.test(manualTotal) ? Number(manualTotal) : null;
  const delta = current !== null && cap !== undefined ? cap - current : null;

  return <section className="panel stack gear-ref">
    <h2>Monster zone AP caps</h2>
    <div className="gear-ref-controls">
      <label className="field">Search zones
        <input type="search" value={search} onChange={event => setSearch(event.target.value)}/>
      </label>
      <label className="field">Monster zone
        <select value={zone?.id ?? ''} onChange={event => setZone(event.target.value)}>
          <option value="">{zones.length ? 'Select a zone' : 'No matching zones'}</option>
          {zone && !zones.includes(zone) && <option value={zone.id}>{zone.name}</option>}
          {zones.map(spot => <option key={spot.id} value={spot.id}>{spot.name} · {spot.area}</option>)}
        </select>
      </label>
      <label className="field">Your in-game total AP (manual)
        <input value={manualTotal} inputMode="numeric" maxLength={5} aria-invalid={!!manualTotal && current === null}
          onChange={event => setTotal(event.target.value)} />
      </label>
    </div>
    {zone && <div className="gear-ref-grid" aria-live="polite">
      <div className="gear-ref-summary">
        <strong>Recommended sheet stats</strong>
        <div>{zone.ap} AP / {zone.dp === null ? 'DP unknown' : zone.dp + ' DP'}</div>
      </div>
      <div className="gear-ref-summary">
        <strong>Max total AP limit</strong>
        <div>{cap?.toLocaleString() ?? 'Unknown for this zone'}</div>
        {delta !== null && <small className="note">{delta > 0 ? delta + ' AP below the limit' :
          delta < 0 ? -delta + ' AP above the limit' : 'At the limit'}</small>}
      </div>
    </div>}
    <p className="note">Enter the relevant total AP shown in game with your intended buffs. Separate zone bonuses and
      scaling can affect damage. Cap data covers {monsterApCapCount} PC zones and was checked 19 Dec 2026.</p>
    <div className="row">
      {zone && <a className="text-link" href={'#/grind?spot=' + zone.id + '&setup=1&region=' + region}>Open grind setup</a>}
      <a className="text-link" href={zone && revisedZones.has(zone.id) ? patchSource : zoneSource}>Cap source</a>
    </div>
  </section>;
}

const defaultLimits: Limits = { includeEmpty: false, locks: [], available: [], stock: false };
const pageSize = 20;
type Sort = 'ap' | 'dp' | 'cost';

function UpgradePath({ draft, builds, params, region }: WorkspaceProps) {
  const stats = totals(draft);
  const [hand, setHand] = useState<Hand>(params.get('hand') === 'aap' || params.get('target') === 'aap' ? 'aap' : 'ap');
  const [slot, setSlot] = useState('');
  const [sort, setSort] = useState<Sort>('ap');
  const [count, setCount] = useState(pageSize);
  const limits = draft.limits ?? defaultLimits;
  const actions = useMemo(() => {
    const goal = { hand, attack: stats[hand] + 1, defense: stats.dp + 1 };
    return candidates({ draft, builds, budget: 0, compare: '' }, goal, limits)
      .filter(change => change.slot >= 0 && (slot === '' || change.slot === Number(slot)));
  }, [draft, builds, hand, limits, slot, stats.ap, stats.aap, stats.dp]);
  const quotes = usePrices(region, priceIds(actions));
  const rows = useMemo(() => {
    const offered = priceChanges(actions, draft, quotes.prices, region, limits.stock);
    function rating(change: typeof offered[number]) {
      const points = sort === 'ap' ? change.attack : change.defense;
      if (change.cost === null || (sort !== 'cost' && points <= 0)) return Infinity;
      return sort === 'cost' ? change.cost : change.cost / points;
    }
    return offered.sort((a, b) => rating(a) - rating(b) || a.slot - b.slot || a.piece.name.localeCompare(b.piece.name));
  }, [actions, draft, quotes.prices, region, limits.stock, sort]);
  const find = new URLSearchParams({ target: sort === 'dp' ? 'dp' : hand, region });

  return <section className="panel stack gear-ref">
    <div className="between">
      <h2>Upgrade path</h2>
      <a className="btn small" href={'#/gear?' + find}>Find upgrades for a goal</a>
    </div>
    <div className="gear-ref-controls">
      <HandSelect hand={hand} set={value => { setHand(value); setCount(pageSize); }}/>
      <label className="field">Slot
        <select value={slot} onChange={event => { setSlot(event.target.value); setCount(pageSize); }}>
          <option value="">All eligible slots</option>
          {slots.slice(0, 14).map(({ label }, index) => <option value={index} key={label}>{label}</option>)}
        </select>
      </label>
      <label className="field">Sort by
        <select value={sort} onChange={event => {
          const value = event.target.value;
          setSort(value === 'dp' || value === 'cost' ? value : 'ap');
          setCount(pageSize);
        }}>
          <option value="ap">Silver per {unit[hand]}</option><option value="dp">Silver per DP</option>
          <option value="cost">Piece cost</option>
        </select>
      </label>
    </div>
    <p className="note">Each row changes one piece. Silver per point divides the route’s piece cost by the sheet gain.
      Costs include prior investment for upgrades that keep the item. Missing prices and zero gains have no ratio.</p>
    <div className="between">
      <span className="note" role="status">{quotes.pending ? 'Loading regional prices…' :
        quotes.at ? `${region.toUpperCase()} market · ${quotes.stale ? 'Cached · ' : ''}${new Date(quotes.at).toLocaleString()}` :
          actions.length ? 'No regional prices available' : ''}{quotes.failed ? ' · Some quotes unavailable' : ''}</span>
      {!!quotes.failed && <button className="btn small" onClick={quotes.retry}>Retry prices</button>}
    </div>
    {rows.length ? <>
      <div className="gear-ref-scroll" role="region" aria-label="Per-piece upgrade comparison" tabIndex={0}>
        <table className="gear-ref-table gear-ref-upgrades">
          <thead><tr><th scope="col">Upgrade</th><th scope="col">{unit[hand]} after</th><th scope="col">DP after</th>
            <th scope="col">Piece cost</th><th scope="col">Silver / {unit[hand]}</th><th scope="col">Silver / DP</th></tr></thead>
          <tbody>{rows.slice(0, count).map(change => {
            const before = draft.pieces[change.slot];
            const gear = resolve(change.piece.equipment);
            const prerequisite = gear && before.equipment?.id !== gear.item.id && !change.reward &&
              !change.source.startsWith('Clorince') && requirement(gear.item);
            const cost = change.cost;
            return <tr key={JSON.stringify([change.slot, change.piece.name, change.piece.equipment, change.reward, change.estimate, change.source])}>
              <th scope="row">
                <small className="note">{slots[change.slot].label} · {title(before) || 'Empty'}</small>
                <span>{title(change.piece)}</span>
                {prerequisite && <a className="text-link note" href={prerequisite.url}>{prerequisite.text}</a>}
              </th>
              <td>{stats[hand] + change.attack} <small className="note">(+{change.attack})</small></td>
              <td>{stats.dp + change.defense} <small className="note">(+{change.defense})</small></td>
              <td>{cost === null ? quotes.pending ? 'Pending' : 'Unknown' : formatSilver(cost)}
                <small className="note">{change.source}</small>
                {change.id && change.sid !== undefined && !change.reward && <a className="text-link note"
                  href={`#/market?id=${change.id}&sid=${change.sid}&region=${region}`}>Exact tier or material</a>}
                {cost !== null && <small className="note">{cost.toLocaleString()} silver</small>}</td>
              <td>{cost !== null && change.attack > 0 ? formatSilver(cost / change.attack) : '—'}</td>
              <td>{cost !== null && change.defense > 0 ? formatSilver(cost / change.defense) : '—'}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {rows.length > count && <button className="btn small gear-ref-more" onClick={() => setCount(value => value + pageSize)}>
        Show more upgrades ({count} of {rows.length})
      </button>}
    </> : <p className="note">No eligible upgrades for these filters. Add equipment or check slot locks and reward choices in Find upgrades.</p>}
  </section>;
}

export default function ReferencePanel(props: WorkspaceProps) {
  if (props.view === 'caps') return <MonsterCaps key={props.region} {...props}/>;
  if (props.view === 'upgrades') return <UpgradePath key={props.region} {...props}/>;
  if (props.view === 'brackets') return <BracketReference key={props.region} {...props}/>;
  return null;
}
