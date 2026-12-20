import { useState } from 'react';
import { spotLoot } from '../grind/rates';
import { SPOTS } from '../grind/spots';
import { useGrind } from '../grind/summary';
import { formatSilver } from '../lib/format';
import { slots, totals, type Build } from './model';
import { capBands, defaultHand, defaultRetention, effectiveAp, monsterAp, scaledAp } from './monsterAp';
import { monsterApCap } from './monsterCaps';
import { consumableNames, presetReplacesSlot, statName, withConsumables } from './presets';
import { effects, equipmentSets, extraCosts, type WorkspaceProps } from './workspace';
import './comparison.css';

type Hand = 'build' | 'ap' | 'aap';
type Setup = { hand: Hand; consumables: string };
type ConsumableOption = { value: string; label: string; build: Build; name: string };
type Row = [
  label: string,
  left: number | null,
  right: number | null,
  format?: (n: number) => string,
  deltaFormat?: (n: number) => string,
];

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
  const hand = setup.hand === 'build' ? defaultHand(scenario) : setup.hand;
  const all = sheet.all + (extra.all ?? 0);
  const monster = sheet.monster + (extra.monster ?? 0);
  const dr = sheet.dr + (extra.dr ?? 0);
  const weaponAP = {
    ap: sheet.ap < 0 || sheet.main.bonus === null ? null : sheet.ap + sheet.main.bonus + all,
    aap: sheet.aap < 0 || sheet.awakening.bonus === null ? null : sheet.aap + sheet.awakening.bonus + all,
  };
  const monsterAP = monsterAp(scenario, hand);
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
    <tbody>{rows.map(([label, a, b, format = number.format, deltaFormat = format]) => {
      const delta = a === null || b === null ? null : b - a;
      return <tr key={label}>
        <th scope="row">{label}</th>
        <td>{a === null ? '—' : format(a)}</td>
        <td>{b === null ? '—' : format(b)}</td>
        <td>{delta === null ? '—' : (delta > 0 ? '+' : '') + deltaFormat(delta)}</td>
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

type ZoneOverride = {
  dr?: string;
  cap?: string;
  retention?: string;
  uncapped?: boolean;
};

function capGap(delta: number) {
  if (delta > 0) return '+' + number.format(delta) + ' (above)';
  if (delta < 0) return number.format(delta) + ' (below)';
  return '0 (at cap)';
}

function parseOptionalNumber(raw: string, max: number) {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

function readHandoffBuild(view: string, region: WorkspaceProps['region'], builds: Build[]): string {
  if (view !== 'pve') return '';
  const handoff = history.state?.gearCapHandoff;
  if (!handoff || handoff.region !== region || typeof handoff.build !== 'string' || !handoff.build) return '';
  return builds.some(build => build.name === handoff.build) ? handoff.build : '';
}

function PvE({ a, b, left, right, leftBuild, region, params }: Pick<WorkspaceProps, 'region' | 'params'> & {
  a: Measured; b: Measured; left: string; right: string; leftBuild: string;
}) {
  const [profile] = useGrind(region);
  const [spotId, setSpotId] = useState<string>();
  const [overrides, setOverrides] = useState<Record<string, ZoneOverride>>({});
  const spots = [...profile.custom, ...SPOTS].sort((a, b) => spotOrder.compare(a.name, b.name));
  const spot = spots.find(s => s.id === (spotId ?? params.get('spot'))) ?? spots.find(s => s.id === profile.draft.spotId) ?? spots[0];
  const species = spotLoot(spot.id)?.species?.toLowerCase();
  const bands = capBands(spot.id);
  const listedCap = bands?.cap ?? monsterApCap(spot.id);
  const listedRetention = bands?.retention ?? defaultRetention;
  const zoneOverride = overrides[spot.id];
  const uncapped = Boolean(zoneOverride?.uncapped);
  const additionalDrRaw = zoneOverride?.dr ?? '';
  const manualCapRaw = zoneOverride?.cap ?? '';
  const manualRetentionRaw = zoneOverride?.retention ?? '';

  const parsedDr = parseOptionalNumber(additionalDrRaw, 100000);
  const additionalDr = parsedDr === undefined ? 0 : parsedDr;
  const parsedManualCap = uncapped ? undefined : parseOptionalNumber(manualCapRaw, 100000);
  const effectiveCap = uncapped ? null : parsedManualCap !== undefined ? parsedManualCap : listedCap ?? null;
  const capUnknown = !uncapped && effectiveCap === null && parsedManualCap === undefined;
  const capActive = !uncapped && effectiveCap !== null;
  const parsedManualRetention = !capActive ? undefined : parseOptionalNumber(manualRetentionRaw, 100);
  const effectiveRetention = parsedManualRetention ?? listedRetention;

  const hasOverride = uncapped || Boolean(additionalDrRaw.trim()) || Boolean(manualCapRaw.trim()) || Boolean(manualRetentionRaw.trim());
  const differentManualCap = !!bands && !uncapped && parsedManualCap !== undefined && parsedManualCap !== null && parsedManualCap !== bands.cap;
  const useFullBand = !!bands && !uncapped && parsedManualCap !== null && (parsedManualCap === undefined || parsedManualCap === bands.cap);
  const inputsValid = additionalDr !== null && parsedManualCap !== null && parsedManualRetention !== null;

  function patchZone(changes: Partial<ZoneOverride>) {
    setOverrides(current => {
      const next: ZoneOverride = { ...current[spot.id], ...changes };
      if (!next.uncapped && !next.dr?.trim() && !next.cap?.trim() && !next.retention?.trim()) {
        const rest = { ...current };
        delete rest[spot.id];
        return rest;
      }
      return { ...current, [spot.id]: next };
    });
  }

  function clearZone() {
    setOverrides(current => {
      if (!Object.hasOwn(current, spot.id)) return current;
      const rest = { ...current };
      delete rest[spot.id];
      return rest;
    });
  }

  const speciesDamage = (build: Measured) => (species ? build.extra[species] ?? 0 : 0);
  const vsCap = (build: Measured) =>
    build.monsterAP === null || effectiveCap === null || parsedManualCap === null ? null : build.monsterAP - effectiveCap;
  const upperAp = (build: Measured) =>
    capUnknown || build.monsterAP === null || parsedManualCap === null || parsedManualRetention === null
      ? null
      : scaledAp(build.monsterAP, effectiveCap, effectiveRetention);
  const fullBandAp = (build: Measured) =>
    !useFullBand || !bands || build.monsterAP === null || parsedManualRetention === null
      ? null
      : effectiveAp(build.monsterAP, bands.first, bands.cap, effectiveRetention);
  const damageIndex = (apAfterCap: number | null, build: Measured) =>
    capUnknown || apAfterCap === null || additionalDr === null || !inputsValid
      ? null
      : Math.max(0, apAfterCap + speciesDamage(build) - additionalDr);

  const capsParams = new URLSearchParams({
    view: 'caps',
    spot: spot.id,
    hand: a.hand,
    region: params.get('region') ?? region,
  });
  const capsHref = '#/gear?' + capsParams;

  const retentionText = parsedManualRetention === null ? 'invalid retention' : rate(effectiveRetention) + ' above cap';
  const capStatus = uncapped
    ? 'Uncapped mode · cap scaling disabled for this zone'
    : parsedManualCap === null
      ? 'Manual cap override · invalid value'
      : differentManualCap && parsedManualCap !== undefined
        ? `Manual cap scenario (upper-cap only) · ${number.format(parsedManualCap)} AP cap · ${retentionText}`
        : useFullBand && bands
          ? parsedManualRetention !== undefined
            ? `Verified zone bands with manual retention · ${number.format(bands.cap)} AP cap · ${retentionText}`
            : `Verified zone bands active · ${number.format(bands.cap)} AP cap · ${rate(bands.retention)} above cap`
          : parsedManualCap !== undefined
            ? `Manual cap scenario (upper-cap only) · ${number.format(parsedManualCap)} AP cap · ${retentionText}`
            : listedCap !== undefined
              ? `Listed zone cap · ${number.format(listedCap)} AP cap · ${retentionText}`
              : 'Zone cap unknown · scaled AP and damage index suppressed';

  const rows: Row[] = [
    ['Sheet AP vs. recommendation', a.sheet[a.hand] - spot.ap, b.sheet[b.hand] - spot.ap],
    ['DP vs. recommendation', spot.dp === null ? null : a.sheet.dp - spot.dp, spot.dp === null ? null : b.sheet.dp - spot.dp],
    ['Total monster AP (before cap)', a.monsterAP, b.monsterAP],
    ...(!uncapped && !capUnknown ? [['Monster AP vs. cap', vsCap(a), vsCap(b), capGap, number.format] satisfies Row] : []),
    ...(capUnknown ? [] : useFullBand && bands ? [
      ['Effective AP (both bands)', fullBandAp(a), fullBandAp(b)] satisfies Row,
      [`Upper-cap AP (${parsedManualRetention === null ? 'override' : rate(effectiveRetention)} above cap only)`, upperAp(a), upperAp(b)] satisfies Row,
    ] : [
      [
        uncapped
          ? 'Monster AP (uncapped)'
          : `Upper-cap AP (${parsedManualRetention === null ? 'override' : rate(effectiveRetention)} above cap${parsedManualCap !== undefined || parsedManualRetention !== undefined ? ', manual' : ''})`,
        upperAp(a),
        upperAp(b),
      ] satisfies Row,
    ]),
    ...(species ? [[`${statName(species)} (after cap)`, speciesDamage(a), speciesDamage(b)] satisfies Row] : []),
    ...(capUnknown ? [] : useFullBand ? [
      ['Estimated damage index (both bands)', damageIndex(fullBandAp(a), a), damageIndex(fullBandAp(b), b)] satisfies Row,
      ['Estimated damage index (upper-cap)', damageIndex(upperAp(a), a), damageIndex(upperAp(b), b)] satisfies Row,
    ] : [
      [
        uncapped
          ? 'Estimated damage index (uncapped)'
          : parsedManualCap !== undefined || parsedManualRetention !== undefined
            ? 'Estimated damage index (manual upper-cap scenario)'
            : 'Estimated damage index (upper-cap)',
        damageIndex(upperAp(a), a),
        damageIndex(upperAp(b), b),
      ] satisfies Row,
    ]),
  ];

  return <>
    <div className="gear-comparison-zone">
      <label className="field gear-comparison-spot">Grind spot
        <select value={spot.id} onChange={e => setSpotId(e.target.value)}>
          {spots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <a className="btn small" href={capsHref} onClick={e => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        location.hash = capsHref;
        history.replaceState({ ...history.state, gearCapHandoff: { region, build: leftBuild } }, '');
      }}>Open in Caps</a>
    </div>
    <p className="note">Listed recommendation {spot.ap} sheet AP{spot.dp === null ? ' · DP unavailable' : ' · ' + spot.dp + ' DP'}
      {species ? ' · ' + statName(species) : ''}</p>
    <div className="gear-comparison-cap-summary">
      <div className="between">
        <p className="note"><strong>{capStatus}</strong></p>
        {hasOverride && <button className="btn small" type="button" onClick={clearZone}>Reset zone overrides</button>}
      </div>
      {bands ? <div className="gear-comparison-bands">
        {bands.first > 1 && <span>1–{number.format(bands.first - 1)} AP: <strong>2%</strong></span>}
        <span>{number.format(bands.first)}–{number.format(bands.cap)} AP: <strong>100%</strong></span>
        <span>Above {number.format(bands.cap)} AP: <strong>{useFullBand && parsedManualRetention !== null ? rate(effectiveRetention) : rate(bands.retention)}</strong>
          {useFullBand && parsedManualRetention !== undefined && parsedManualRetention !== null && parsedManualRetention !== bands.retention
            ? ` (listed ${rate(bands.retention)})` : ''}</span>
        {!useFullBand && <span className="note">Verified 2% initial band paused while a different manual cap or uncapped mode is active.</span>}
      </div> : listedCap !== undefined ? <p className="note">Listed cap {number.format(listedCap)} AP · lower 2% band unavailable for this zone.</p> :
        <p className="note">No verified PC cap is listed for this zone. Scaled AP and damage index stay hidden until you enter a manual cap or enable uncapped mode below.</p>}
    </div>
    <p className="note">Weapon AP used · {left} {a.hand === 'aap' ? 'awakening' : 'main hand'} · {right} {b.hand === 'aap' ? 'awakening' : 'main hand'}</p>
    <Results title="PvE comparison" rows={rows} left={left} right={right}/>
    <fieldset className="gear-comparison-fields">
      <legend>Scenario inputs (per zone)</legend>
      <label className="field">Additional flat DR (this zone)
        <span className="note">Added after cap; blank defaults to 0. Leave blank for full-band zones to avoid double-counting base monster DR.</span>
        <input type="number" inputMode="decimal" min={0} max={100000} step="any" placeholder="0" value={additionalDrRaw}
          aria-invalid={additionalDr === null} onChange={e => patchZone({ dr: e.target.value })}/>
      </label>
      <label className="field">Manual cap override (this zone)
        <span className="note">{listedCap !== undefined ? `Leave blank for listed cap (${number.format(listedCap)}).` : 'Enter a cap to estimate this unknown zone.'}</span>
        <input type="number" inputMode="decimal" min={0} max={100000} step="any" disabled={uncapped}
          placeholder={listedCap !== undefined ? String(listedCap) : 'Unknown'} value={manualCapRaw}
          aria-invalid={parsedManualCap === null} onChange={e => patchZone({ cap: e.target.value })}/>
      </label>
      <label className="field">Above-cap retention override (%)
        <span className="note">Leave blank for zone default ({rate(listedRetention)}).</span>
        <input type="number" inputMode="decimal" min={0} max={100} step="any" disabled={!capActive}
          placeholder={String(listedRetention)} value={manualRetentionRaw}
          aria-invalid={parsedManualRetention === null} onChange={e => patchZone({ retention: e.target.value })}/>
      </label>
      <label className="gear-comparison-toggle">
        <input type="checkbox" checked={uncapped} onChange={e => patchZone({ uncapped: e.target.checked })}/>
        Uncapped mode for this zone (ignore cap scaling)
      </label>
      {!inputsValid && <p className="note gear-comparison-input-error">Fill in the highlighted inputs within their allowed ranges.</p>}
    </fieldset>
    <details className="gear-comparison-assumptions">
      <summary>Estimate formula and assumptions</summary>
      <p>Total monster AP before cap adds the selected weapon’s sheet AP, bracket AP, monster bracket AP, and tracked all AP and monster AP, including active set bonuses.</p>
      <p>Verified zones apply three bands automatically: 2% below the first full-rate AP point, 100% through the zone cap, and the zone’s soft-cap retention rate above the cap. Changing only retention or matching the listed cap keeps the 2% initial band and updates both the full-band effective AP and the upper-cap-only AP (min(total, cap) + max(0, total − cap) × retention).</p>
      <p>Additional flat DR, manual cap overrides, retention overrides, and uncapped mode apply only to the selected zone and do not carry over when switching zones. A different manual cap uses a separate upper-cap-only scenario. Zones with an unknown cap suppress scaled AP and damage index until you enter a manual cap or enable uncapped mode.</p>
      <p>Matching species damage is added after cap scaling: Damage index = max(0, AP after cap + matching species damage − additional flat DR). Because the 2% band already reflects base monster DR, leave additional flat DR blank (0) unless testing extra DR or a manual/upper-cap scenario. Spot recommendations are sheet thresholds, and skill or encounter mechanics stay outside this estimate.</p>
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
  const [leftName, setLeft] = useState(() => readHandoffBuild(view, region, builds));
  const [rightName, setRight] = useState<string | undefined>(() =>
    readHandoffBuild(view, region, builds) ? '' : undefined);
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
      <PvE a={a} b={b} left={left} right={right} leftBuild={currentLeft?.name ?? ''} region={region} params={params}/> :
      <StatComparison a={a} b={b} left={left} right={right} base={base} candidate={candidate}/>}
    <SetBonuses a={a} b={b} left={left} right={right}/>
  </section>;
}
