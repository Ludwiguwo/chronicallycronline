import { useState } from 'react';
import { spotLoot } from '../grind/rates';
import { SPOTS } from '../grind/spots';
import { useGrind } from '../grind/summary';
import { formatSilver } from '../lib/format';
import { slots, totals, type Build } from './model';
import { monsterApCap } from './monsterCaps';
import { consumableNames, presetReplacesSlot, statName, withConsumables } from './presets';
import { effects, equipmentSets, extraCosts, type WorkspaceProps } from './workspace';
import './comparison.css';

type Hand = 'build' | 'ap' | 'aap';
type Setup = { hand: Hand; consumables: string };
type ConsumableOption = { value: string; label: string; build: Build; name: string };
type Row = [label: string, left: number | null, right: number | null, format?: (n: number) => string];

const unchanged = { hand: 'build', consumables: 'saved' } satisfies Setup;
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const rate = (n: number) => number.format(n) + '%';
const spotOrder = new Intl.Collator();

function costTotal(lines: ReturnType<typeof extraCosts>) {
  return lines.some(line => line.cost === null) ? null : lines.reduce((sum, line) => sum + (line.cost ?? 0), 0);
}

function measure(build: Build, setup: Setup, options: ConsumableOption[], region: WorkspaceProps['region']) {
  const override = options.find(option => option.value === setup.consumables);
  const scenario = override ? {
    ...build,
    presets: { ...build.presets, consumables: withConsumables(override.build, override.name).presets?.consumables },
  } : setup.consumables === 'none' ? withConsumables(build, '') : build;
  const sheet = totals(scenario);
  const extra = effects(scenario);
  const setThresholds = equipmentSets(scenario);
  const configured = extraCosts(scenario, region);
  const extraCost = costTotal(configured.filter(line => !line.label.endsWith(' / hour')));
  const hourlyCost = costTotal(configured.filter(line => line.label.endsWith(' / hour')));
  const cost = sheet.cost === null || extraCost === null ? null : sheet.cost + extraCost;
  const hand = (setup.hand === 'build'
    ? scenario.character?.spec === 'awakening' ? 'aap' : 'ap'
    : setup.hand);
  const bracket = hand === 'ap' ? sheet.main : sheet.awakening;
  const all = sheet.all + (extra.all ?? 0);
  const monster = sheet.monster + (extra.monster ?? 0);
  const dr = sheet.dr + (extra.dr ?? 0);
  const weaponAP = {
    ap: sheet.ap < 0 || sheet.main.bonus === null ? null : sheet.ap + sheet.main.bonus + all,
    aap: sheet.aap < 0 || sheet.awakening.bonus === null ? null : sheet.aap + sheet.awakening.bonus + all,
  };
  const ap = weaponAP[hand];
  const monsterAP = ap === null || bracket.monster === null ? null : ap + bracket.monster + monster;
  const manualDR = scenario.pieces.reduce((sum, piece, slot) => {
    if (piece.equipment || presetReplacesSlot(scenario, slot)) return sum;
    return sum + piece.dr;
  }, 0);
  const flatDR = sheet.dp < 0 || sheet.defense.bonus === null ? null :
    sheet.defense.bonus + manualDR + (extra.visibleDr ?? 0) + (extra.dr ?? 0) + (extra.hiddenDr ?? 0);
  const drRate = sheet.dp < 0 ? null : sheet.defense.rate.bonus;
  return { sheet, extra, setThresholds, extraCost, hourlyCost, cost, hand, all, monster, dr, weaponAP, monsterAP, flatDR, drRate };
}

type Measured = ReturnType<typeof measure>;

function BuildSelect({ label, value, builds, set }: {
  label: string; value: string; builds: Build[]; set: (value: string) => void;
}) {
  return <label className="field">{label}
    <select value={value} onChange={e => set(e.target.value)}>
      <option value="">Current draft</option>
      {builds.map(build => <option key={build.name} value={build.name}>{build.name}</option>)}
    </select>
  </label>;
}

function SetupFields({ title, setup, options, onChange, hand = true }: {
  title: string; setup: Setup; options: ConsumableOption[]; onChange: (setup: Setup) => void; hand?: boolean;
}) {
  return <fieldset className="gear-comparison-fields">
    <legend>{title}</legend>
    {hand && <label className="field">Weapon AP
      <select value={setup.hand} onChange={e => onChange({ ...setup, hand: e.target.value as Hand })}>
        <option value="build">Use build specialization</option>
        <option value="ap">Main hand AP</option>
        <option value="aap">Awakening AP</option>
      </select>
    </label>}
    <label className="field">Consumables
      <select value={setup.consumables} onChange={e => onChange({ ...setup, consumables: e.target.value })}>
        <option value="saved">Use each build’s selection</option>
        <option value="none">Without consumables</option>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  </fieldset>;
}

function Results({ title, rows, left, right }: { title: string; rows: Row[]; left: string; right: string }) {
  return <table className="gear-comparison-table">
    <caption>{title}</caption>
    <thead><tr><th scope="col">Metric</th><th scope="col">{left}</th><th scope="col">{right}</th>
      <th scope="col">Change</th></tr></thead>
    <tbody>{rows.map(([label, a, b, format = number.format]) => {
      const delta = a === null || b === null ? null : b - a;
      return <tr key={label}>
        <th scope="row">{label}</th>
        <td>{a === null ? '—' : format(a)}</td>
        <td>{b === null ? '—' : format(b)}</td>
        <td>{delta === null ? '—' : (delta > 0 ? '+' : '') + format(delta)}</td>
      </tr>;
    })}</tbody>
  </table>;
}

function StatComparison({ a, b, left, right, base, candidate }: {
  a: Measured; b: Measured; left: string; right: string; base: Build; candidate: Build;
}) {
  const keys = [...new Set([...Object.keys(a.extra), ...Object.keys(b.extra)])]
    .filter(key => !['all', 'monster', 'dr', 'accuracy', 'evasion', 'visibleDr'].includes(key));
  const rows: Row[] = [
    ['Main hand AP', a.sheet.ap, b.sheet.ap],
    ['Awakening AP', a.sheet.aap, b.sheet.aap],
    ['DP', a.sheet.dp, b.sheet.dp],
    ['Gear score', Math.floor((a.sheet.ap + a.sheet.aap) / 2) + a.sheet.dp,
      Math.floor((b.sheet.ap + b.sheet.aap) / 2) + b.sheet.dp],
    ['All AP outside sheet', a.all, b.all],
    ['Monster AP outside brackets', a.monster, b.monster],
    ['Legacy and configured DR (includes monster DR)', a.dr, b.dr],
    ['Visible item DR', a.extra.visibleDr ?? null, b.extra.visibleDr ?? null],
    ['Accuracy', a.extra.accuracy ?? null, b.extra.accuracy ?? null],
    ['Evasion', a.extra.evasion ?? null, b.extra.evasion ?? null],
    ...keys.map((key): Row => [statName(key).replace(/ \(%\)$/, ''), a.extra[key] ?? null, b.extra[key] ?? null,
      statName(key).endsWith('(%)') ? rate : undefined]),
  ];
  const costs: Row[] = [
    ['Gear slots', a.sheet.cost, b.sheet.cost, formatSilver],
    ['Configured extras', a.extraCost, b.extraCost, formatSilver],
    ['One-time silver total', a.cost, b.cost, formatSilver],
    ['Consumables silver per hour', a.hourlyCost, b.hourlyCost, formatSilver],
  ];
  const changed = slots.flatMap((slot, i) => {
    const before = base.pieces[i];
    const after = candidate.pieces[i];
    return before.name !== after.name ? [{ slot: slot.label, before: before.name, after: after.name }] : [];
  });
  return <>
    <Results title="Stats" rows={rows} left={left} right={right}/>
    <Results title="Planned costs" rows={costs} left={left} right={right}/>
    {[a.cost, b.cost, a.hourlyCost, b.hourlyCost].includes(null) && <p className="note">Enter missing prices to compare costs.</p>}
    <p className="note">Extra stats show partial tracked contributions. A dash means no contribution is available in the tracked data.</p>
    {!!changed.length && <table className="gear-comparison-table">
      <caption>Equipment changes</caption>
      <thead><tr><th scope="col">Slot</th><th scope="col">{left}</th><th scope="col">{right}</th></tr></thead>
      <tbody>{changed.map(({ slot, before, after }) => <tr key={slot}>
        <th scope="row">{slot}</th><td>{before || 'Empty'}</td><td>{after || 'Empty'}</td>
      </tr>)}</tbody>
    </table>}
  </>;
}

function SetBonuses({ a, b, left, right }: { a: Measured; b: Measured; left: string; right: string }) {
  if (!a.setThresholds.length && !b.setThresholds.length) return null;
  return <section>
    <h3>Equipment set thresholds</h3>
    <p className="note">Active bonuses contribute once to applicable stats and estimates.</p>
    <div className="gear-comparison-pair">
      <div><h4>{left}</h4><SetThresholds sets={a.setThresholds}/></div>
      <div><h4>{right}</h4><SetThresholds sets={b.setThresholds}/></div>
    </div>
  </section>;
}

function SetThresholds({ sets }: { sets: Measured['setThresholds'] }) {
  if (!sets.length) return <p className="note">No known equipment sets.</p>;
  const families = new Map<string, Measured['setThresholds']>();
  for (const set of sets) {
    const rows = families.get(set.name);
    if (rows) rows.push(set);
    else families.set(set.name, [set]);
  }
  return <ul>{[...families].map(([name, rows]) => {
    const active = rows.filter(row => row.active);
    const required = Math.max(...rows.map(row => row.required));
    return <li key={name}>
      <strong>{name}</strong> · {rows[0].pieces} of {required} pieces
      {active.length ? <ul>{active.map(row => <li key={row.required}>
        {row.required}-piece · {Object.entries(row.effects)
          .map(([key, amount]) => statName(key) + ' +' + amount).join(', ')}
      </li>)}</ul> : <p className="note">No threshold reached.</p>}
    </li>;
  })}</ul>;
}

type NumberInput = { label: string; initial: string; max: number; min?: number; whole?: boolean; optional?: boolean; hint?: string; disabled?: boolean };

function parse(raw: string, field: NumberInput) {
  if (field.disabled) return 0;
  if (!raw.trim()) return field.optional ? 0 : null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= (field.min ?? 0) && n <= field.max && (!field.whole || Number.isInteger(n)) ? n : null;
}

function ScenarioFields({ fields, values, set }: {
  fields: NumberInput[]; values: string[]; set: (values: string[]) => void;
}) {
  return <fieldset className="gear-comparison-fields">
    <legend>Scenario inputs</legend>
    {fields.map((field, i) => <label key={field.label} className="field">{field.label}
      {field.hint && <span className="note">{field.hint}</span>}
      <input type="number" inputMode={field.whole ? 'numeric' : 'decimal'} min={field.min ?? 0} max={field.max}
        step={field.whole ? 1 : 'any'} disabled={field.disabled} value={values[i]} aria-invalid={parse(values[i], field) === null}
        onChange={e => set(values.map((value, j) => j === i ? e.target.value : value))}/>
    </label>)}
    {fields.some((field, i) => parse(values[i], field) === null) &&
      <p className="note gear-comparison-input-error">Fill in the highlighted inputs within their allowed ranges.</p>}
  </fieldset>;
}

const pveFields: NumberInput[] = [
  { label: 'Target flat DR', initial: '0', max: 100000 },
  { label: 'Monster AP cap (optional)', initial: '', max: 100000, optional: true },
  { label: 'AP retained above cap (%)', initial: '100', max: 100 },
];

function PvE({ a, b, left, right, region, params }: Pick<WorkspaceProps, 'region' | 'params'> & {
  a: Measured; b: Measured; left: string; right: string;
}) {
  const [profile] = useGrind(region);
  const [spotId, setSpotId] = useState<string>();
  const [values, setValues] = useState(() => pveFields.map(field => field.initial));
  const spots = [...profile.custom, ...SPOTS].sort((a, b) => spotOrder.compare(a.name, b.name));
  const spot = spots.find(s => s.id === (spotId ?? params.get('spot'))) ?? spots.find(s => s.id === profile.draft.spotId) ?? spots[0];
  const species = spotLoot(spot.id)?.species?.toLowerCase();
  const listedCap = monsterApCap(spot.id);
  const [targetDR, cap, retention] = pveFields.map((field, i) => parse(values[i], field));
  function estimate(build: Measured) {
    if (build.monsterAP === null || targetDR === null || cap === null || retention === null) return null;
    const capped = cap ? Math.min(cap, build.monsterAP) + Math.max(0, build.monsterAP - cap) * retention / 100 : build.monsterAP;
    return Math.max(0, capped + (species ? build.extra[species] ?? 0 : 0) - targetDR);
  }
  return <>
    <label className="field gear-comparison-spot">Grind spot
      <select value={spot.id} onChange={e => setSpotId(e.target.value)}>
        {spots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
    <p className="note">Listed recommendation {spot.ap} sheet AP{spot.dp === null ? ' · DP unavailable' : ' · ' + spot.dp + ' DP'}</p>
    <div className="between">
      <p className="note">Listed monster AP cap {listedCap === undefined ? 'unknown' : number.format(listedCap)}</p>
      {listedCap !== undefined && <button className="btn small" type="button"
        onClick={() => setValues(([dr, , retained]) => [dr, String(listedCap), retained])}>
        Use listed cap
      </button>}
    </div>
    <p className="note">Weapon AP used · {left} {a.hand === 'aap' ? 'awakening' : 'main hand'} · {right} {b.hand === 'aap' ? 'awakening' : 'main hand'}</p>
    <Results title="PvE comparison" rows={[
      ['Sheet AP vs. recommendation', a.sheet[a.hand] - spot.ap, b.sheet[b.hand] - spot.ap],
      ['DP vs. recommendation', spot.dp === null ? null : a.sheet.dp - spot.dp, spot.dp === null ? null : b.sheet.dp - spot.dp],
      ['Total monster AP', a.monsterAP, b.monsterAP],
      ...(species ? [[statName(species), a.extra[species] ?? 0, b.extra[species] ?? 0] satisfies Row] : []),
      ['Estimated damage index', estimate(a), estimate(b)],
    ]} left={left} right={right}/>
    <ScenarioFields fields={pveFields} values={values} set={setValues}/>
    <details className="gear-comparison-assumptions">
      <summary>Estimate formula and assumptions</summary>
      <p>Total monster AP adds the selected weapon’s sheet AP, bracket AP, monster bracket AP, and tracked all AP and monster AP, including applicable set bonuses. A listed or manual cap uses the above-cap retention entered in the scenario.</p>
      <p>Damage index = max(0, AP after cap + matching species damage − target DR). The estimate treats one point of species damage as one point in the index. Spot recommendations are sheet thresholds. Cap and DR come from scenario inputs. The index omits skill and encounter mechanics.</p>
    </details>
  </>;
}

const pvpFields: NumberInput[] = [
  { label: 'Attacker full accuracy (optional)', initial: '', max: 100000, optional: true },
  { label: 'Defender full evasion (optional)', initial: '', max: 100000, optional: true },
  { label: 'Hit rate override (%)', initial: '', max: 100, optional: true },
  { label: 'Effective critical chance (%)', initial: '0', max: 100 },
  { label: 'Effective critical multiplier (%)', initial: '100', max: 10000 },
  { label: 'Special attack damage bonus (%)', initial: '0', max: 10000 },
  { label: 'Defender HP (optional)', initial: '', min: 1, max: 1000000, optional: true },
  { label: 'Defender additional flat DR', initial: '0', max: 100000 },
  { label: 'Defender flat DR override', initial: '', max: 100000, optional: true },
  { label: 'Defender DR rate override (%)', initial: '', max: 100, optional: true },
  { label: 'Skill damage per hit (%)', initial: '100', max: 100000 },
  { label: 'Hit count', initial: '1', max: 1000, whole: true },
  { label: 'Skill PvP multiplier (%)', initial: '100', max: 10000 },
  { label: 'Class matchup multiplier (%)', initial: '100', max: 10000 },
  { label: 'Additional damage reduction (%)', initial: '0', max: 100 },
];

type SkillType = 'succession' | 'awakening' | 'absolute';
type SpecialAttack = 'none' | 'back' | 'down' | 'air';

function trackedHint(visible?: number, hidden?: number) {
  return visible === undefined && hidden === undefined ? 'Partial tracked value unavailable' :
    'Partial tracked value ' + number.format((visible ?? 0) + (hidden ?? 0));
}

function PvP({ attacker, defender }: { attacker: Measured; defender: Measured }) {
  const [values, setValues] = useState(() => pvpFields.map(field => field.initial));
  const [selectedSkill, setSkill] = useState<SkillType>();
  const [specialAttack, setSpecialAttack] = useState<SpecialAttack>('none');
  const skillType = selectedSkill ?? (attacker.hand === 'aap' ? 'awakening' : 'succession');
  const hand = skillType === 'awakening' ? 'aap' : 'ap';
  const baseAP = attacker.weaponAP[hand];
  const attack = baseAP === null ? null : baseAP + (attacker.extra.human ?? 0) +
    (attacker.extra.adventurer ?? attacker.extra.adventure ?? attacker.extra.pvp ?? 0);

  const hints = [
    trackedHint(attacker.extra.accuracy, attacker.extra.hiddenAccuracy),
    trackedHint(defender.extra.evasion, defender.extra.hiddenEvasion),
    'Leave blank to use the calculated rate.',
    'Enter the final chance including buffs.',
    'Enter the full multiplier including buffs.',
    'Enter the full bonus for the selected attack.',
    trackedHint(defender.extra.hp),
    'Add damage reduction missing from the tracked stats.',
    'Leave blank to use tracked DR and target DR effects.',
    'Leave blank to use the bracket DR rate.',
  ];
  const fields = pvpFields.map((field, i) => ({
    ...field, hint: hints[i], disabled: i === 5 && specialAttack === 'none',
  }));
  const inputs = fields.map((field, i) => field.optional && !values[i].trim() ? undefined : parse(values[i], field));
  const [accuracy, evasion, hitOverride, crit, critMultiplier, special, hp, bonusDR, flatOverride, rateOverride,
    skill, hits, pvp, matchup, reduction] = inputs;
  const computedHit = accuracy == null || evasion == null ? null :
    Math.max(10, Math.min(100, 67 + 0.25 * (accuracy - evasion)));
  const hitRate = hitOverride === null ? null : hitOverride ?? computedHit ?? 100;
  const trackedDR = defender.flatDR === null || bonusDR == null ? null :
    Math.max(0, defender.flatDR + bonusDR + (attacker.extra.targetDr ?? 0));
  const defense = flatOverride === undefined ? trackedDR : flatOverride;
  const drRate = rateOverride === undefined ? defender.drRate : rateOverride;
  const critical = crit == null || critMultiplier == null ? null : 1 + crit / 100 * (critMultiplier / 100 - 1);
  const position = specialAttack === 'none' ? 1 : special == null ? null : 1 + special / 100;
  const expected = inputs.includes(null) || attack === null || defense === null || drRate === null ||
    hitRate === null || critical === null || position === null || skill == null || hits == null ||
    pvp == null || matchup == null || reduction == null ? null :
    Math.max(0, attack - defense) * skill / 100 * hits * hitRate / 100 * critical *
    position * pvp / 100 * matchup / 100 * (1 - drRate / 100) * (1 - reduction / 100);
  const hpShare = expected === null || hp == null ? null : expected / hp * 100;
  return <>
    <dl className="gear-comparison-pvp">
      <div><dt>Expected skill damage index</dt><dd>{expected === null ? '—' : number.format(expected)}</dd></div>
      {hpShare !== null && <div><dt>Estimated share of defender HP</dt><dd>{rate(hpShare)}</dd></div>}
      <div><dt>Attacker PvP AP + human damage ({hand === 'aap' ? 'awakening' : 'main hand'})</dt><dd>{attack === null ? '—' : number.format(attack)}</dd></div>
      <div><dt>Calculated hit rate</dt><dd>{computedHit === null ? '—' : rate(computedHit)}</dd></div>
      <div><dt>Hit rate used {hitOverride != null ? '(override)' : computedHit === null ? '(neutral)' : ''}</dt>
        <dd>{hitRate === null ? '—' : rate(hitRate)}</dd></div>
      <div><dt>Defender flat DR {flatOverride != null ? '(override)' : '(tracked)'}</dt><dd>{defense === null ? '—' : number.format(defense)}</dd></div>
      <div><dt>Defender DR rate {rateOverride != null ? '(override)' : '(bracket)'}</dt><dd>{drRate === null ? '—' : rate(drRate)}</dd></div>
    </dl>
    <div className="gear-comparison-pair">
      <label className="field">Skill type
        <select value={skillType} onChange={e => setSkill(e.target.value as SkillType)}>
          <option value="awakening">Awakening</option>
          <option value="succession">Succession</option>
          <option value="absolute">Absolute</option>
        </select>
      </label>
      <label className="field">Special attack
        <select value={specialAttack} onChange={e => setSpecialAttack(e.target.value as SpecialAttack)}>
          <option value="none">None</option>
          <option value="back">Back</option>
          <option value="down">Down</option>
          <option value="air">Air</option>
        </select>
      </label>
    </div>
    <ScenarioFields fields={fields} values={values} set={setValues}/>
    <details className="gear-comparison-assumptions">
      <summary>Estimate formula and assumptions</summary>
      <p>Hit rate (%) = clamp(67 + 0.25 × (full accuracy − full evasion), 10, 100). A valid override takes priority. With neither a calculated rate nor an override, the estimate assumes 100% hit rate. Tracked accuracy, evasion, and HP are partial and serve as input hints.</p>
      <p>Damage index = max(0, attack − flat DR) × skill coefficient × hits × hit rate × expected critical multiplier × special attack multiplier × PvP multiplier × matchup multiplier × remaining damage after DR rate × remaining damage after additional reduction.</p>
      <p>Awakening uses awakening AP. Succession and Absolute use main hand AP. Attack adds bracket AP, all AP, PvP AP, and human damage to the selected sheet AP. Each point of human damage contributes one point to the index. Tracked DR includes bracket DR, visible and hidden DR, other all-purpose DR, any additional flat DR, and the attacker’s target DR adjustment. Flat DR and DR rate overrides replace their own bases.</p>
      <p>Expected critical multiplier = 1 + critical chance × (effective critical multiplier − 1). The special attack multiplier is 1 + the entered bonus for Back, Down, or Air and 1 for None. Percentages are fractions in the formula. Enter the full effective values, including applicable buffs. Entered HP converts the index to an approximate share of defender HP. Mode caps are outside this model.</p>
      <p><a href="https://garmoth.com/character/default/compare/pvp-damage">Garmoth PvP damage calculator reference</a></p>
    </details>
  </>;
}

export default function ComparisonPanel({ draft, builds, region, params, view }: WorkspaceProps) {
  const [leftName, setLeft] = useState('');
  const [rightName, setRight] = useState<string>();
  const [linked, setLinked] = useState(true);
  const [leftSetup, setLeftSetup] = useState<Setup>(() => {
    const hand = params.get('hand');
    return { ...unchanged, hand: hand === 'ap' || hand === 'aap' ? hand : 'build' };
  });
  const [rightSetup, setRightSetup] = useState<Setup>(unchanged);
  const currentLeft = builds.find(b => b.name === leftName);
  const currentRight = builds.find(b => b.name === (rightName ?? builds[0]?.name));
  const base = currentLeft ?? draft;
  const candidate = currentRight ?? draft;
  const left = currentLeft?.name ?? 'Draft';
  const right = currentRight?.name ?? 'Draft';
  const sources = base === candidate
    ? [{ build: base, role: 'baseline', label: left }]
    : [{ build: base, role: 'baseline', label: left }, { build: candidate, role: 'comparison', label: right }];
  const options = sources.flatMap(({ build, role, label }) => consumableNames(build).map(name => ({
    value: JSON.stringify([role, build.name, name]), label: name + ' · ' + label, build, name,
  }))).sort((a, b) => spotOrder.compare(a.label, b.label));
  const available = (setup: Setup) => setup.consumables !== 'none' &&
    !options.some(option => option.value === setup.consumables) ? { ...setup, consumables: 'saved' } : setup;
  const first = available(leftSetup);
  const second = linked ? first : available(rightSetup);
  const a = measure(base, first, options, region);
  const b = measure(candidate, second, options, region);
  const pvp = view === 'pvp';

  return <section className="panel gear-comparison" aria-label={pvp ? 'PvP calculator' : view === 'pve' ? 'PvE comparison' : 'Build comparison'}>
    <div className="gear-comparison-pair">
      <BuildSelect label={pvp ? 'Attacker' : 'Baseline build'} value={currentLeft?.name ?? ''} builds={builds} set={setLeft}/>
      <BuildSelect label={pvp ? 'Defender' : 'Comparison build'} value={currentRight?.name ?? ''} builds={builds} set={setRight}/>
    </div>
    {!builds.length && <p className="note">Save a build to compare it with your draft.</p>}
    <label className="gear-comparison-link">
      <input type="checkbox" checked={linked} onChange={e => {
        if (!e.target.checked) setRightSetup(first);
        setLinked(e.target.checked);
      }}/> Link build settings
    </label>
    <div className={linked ? undefined : 'gear-comparison-pair'}>
      <SetupFields title={linked ? 'Both builds' : pvp ? 'Attacker settings' : 'Baseline settings'}
        setup={first} options={options} onChange={setLeftSetup} hand={view === 'pve'}/>
      {!linked && <SetupFields title={pvp ? 'Defender settings' : 'Comparison settings'}
        setup={second} options={options} onChange={setRightSetup} hand={view === 'pve'}/>}
    </div>
    {pvp ? <PvP attacker={a} defender={b}/> : view === 'pve' ?
      <PvE a={a} b={b} left={left} right={right} region={region} params={params}/> :
      <StatComparison a={a} b={b} left={left} right={right} base={base} candidate={candidate}/>}
    <SetBonuses a={a} b={b} left={left} right={right}/>
  </section>;
}
