import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MapPin, ChevronDown, RotateCcw, Save, Target } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { formatSilver } from '../lib/format';
import { useGrind } from './summary';
import { readStored, useStored } from '../lib/storage';
import { sale } from '../market/tax';
import { bonusPercent } from './quotes';
import { defaults, validBonus } from '../market/validation';
import { initial, totals } from '../gear/model';
import { validators as gearValidators } from '../gear/validation';
import { identified } from '../gear/identity';
import { gearGoal } from '../gear/quote';
import {
  MAX_LINES, findSpot, repeatReason, repeatRun, saveSession, sessionName, needsDuration, MAX_SILVER, profit, rate, summarize, unpriced,
  type Draft, type Profile, type Session,
} from './model';
import { DIRECTORY, filterSpots, PATCH, SPOTS, type Spot } from './spots';
import { applyBuffs, atSpot, dropDefaults, forPlanning, tentLevel, type DropSetup } from './dropBuffs';
import { editPlan } from './buffPreview';
import { useDropPrices, useEventWindow, usePool } from './useForecast';
import { estimate, personalRates } from './forecast';
import { benchmark, allDrops, matchesDrop, GARMOTH } from './rates';
import Explorer from './Explorer';
import { Amount, amount } from './Amount';
import { LootIcon } from './LootIcon';
import { DropIcon, LootFields } from './LootFields';
import History from './History';
import { ImportLoot } from './ImportLoot';
import { grindDuration as clock, timeToGoal } from './grindDuration';
import { incomplete, shortSilver } from './receipt';
import { Sharing } from './Sharing';
import { SupplyPicker } from './SupplyPicker';
import { setDuration, supplyTotals } from './supplies';
import { Receipt, ExactReceipt } from './GrindReceipt';
import { useSupplyPricing } from './useSupplyPricing';
import { Duration } from './Duration';
import './grind.css';
import './history-supplies.css';

function Picks({ profile, select, region }: {
  profile: Profile; select: (spot: Spot) => void; region: ToolProps['region'];
}) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const source = profile.forecast ?? 'Reference';
  const { pool } = usePool(region, source);
  const { prices } = useDropPrices(region);
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const current = { ...dropDefaults, ...profile.draft.buffs, camp: tentLevel(profile.draft.supplies) };
  const now = useEventWindow();
  const [gear] = useStored('gear.' + region, initial, gearValidators['gear.' + region]);
  const { ap, aap, dp } = totals(gear.draft);
  const all = [...profile.custom, ...SPOTS];
  const recent = [...new Set(profile.history.map(sessionName))].slice(0, 5);
  const suitable = filterSpots(all, '', '', Math.max(ap, aap, 0), Math.max(0, dp));
  const options = filterSpots(all, query, '', 0, 0);
  const preferred = [
    ...recent,
    ...profile.custom.map(s => s.name),
    ...(ap || aap || dp
      ? suitable.sort((a, b) => (benchmark(b.id)?.silver ?? 0) - (benchmark(a.id)?.silver ?? 0))
      : SPOTS.filter(s => [100, 140, 180, 260, 310, 340, 420].includes(s.ap))
        .filter((s, i, zones) => zones.findIndex(z => s.ap === z.ap) === i)
    ).map(s => s.name),
  ];
  const score = (name: string) => preferred.includes(name) ? preferred.indexOf(name) : Infinity;
  options.sort((a, b) => score(a.name) - score(b.name));
  return <section className="stack grind-picks">
    <div className="between">
      <h2>{recent.length ? 'Recent and suggested zones' : 'Choose a destination'}</h2>
      <a className="btn small ghost" href="#/spots"><MapPin size={15}/> Compare spots</a>
    </div>
    <input type="search" value={query} aria-label="Find zone or loot" placeholder="Find a zone or loot" onChange={e => setQuery(e.target.value)}/>
    <div className="grind-choices">
      {options.slice(0, expanded || query ? undefined : 7).map(s => {
        const setup = atSpot({ setup: current, spot: profile.draft.spotId }, s.id, region, now);
        const sample = source === 'My runs' ? personalRates(s, profile.history) : pool?.spots.find(p => p.spot === s.id);
        const { rows, total } = estimate(s, setup, bonus, source, prices, sample);
        const first = rows.find(d => matchesDrop(d, query)) ?? rows[0];
        return <button key={s.id} aria-pressed={s.id === profile.draft.spotId} onClick={() => select(s)}>
          {first ? <LootIcon id={first.id} size={36}/> : <MapPin size={28}/>}
          <span><strong>{s.name}</strong><small>{s.ap} AP / {s.dp ?? '?'} DP{recent.includes(s.name) && ' / Recent'}</small></span>
          <span>{total != null && <><strong>~{formatSilver(total)}/h</strong><small>{source}</small></>}</span>
        </button>;
      })}
      {options.length > 7 && !query && <button className="btn small ghost" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show fewer' : 'All ' + options.length + ' zones'}
      </button>}
      {!options.length && <div className="between"><span>No matching zones.</span><button className="btn small" onClick={() => setQuery('')}>Clear search</button></div>}
    </div>
  </section>;
}

function consumeRequest() {
  window.history.replaceState(window.history.state, '', '#/grind');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function Log({ region, params }: ToolProps) {
  const [profile, save] = useGrind(region);
  const { draft, history, goal, opening } = profile;
  const [newRun, setNewRun] = useState<Session>();
  const [feedback, setFeedback] = useState('');
  const [saveError, setSaveError] = useState('');
  const key = 'gear.' + region;
  const [gear] = useStored(key, initial, gearValidators[key]);
  const fromGear = params.getAll('from').includes('gear');
  const offer = fromGear ? gearGoal(params, region, gear.draft)
    : !params.has('region') || params.get('region') === region ? amount(params.get('goal')) : 0;
  const equipment = params.getAll('equipment');
  const levels = params.getAll('level');
  const goalItem = !fromGear && equipment.length === 1 && levels.length === 1 &&
    /^[1-9]\d*$/.test(equipment[0]) && /^\d+$/.test(levels[0]) && params.get('region') === region
      ? identified(Number(equipment[0])) : undefined;
  const targetTier = goalItem?.labels[Number(levels[0])];
  const canTransfer = fromGear && !!offer && !opening && !history.length && gear.budget > 0;
  const [transfer, setTransfer] = useState(0);
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const showDrop = params.has('drop');
  const item = params.get('name')?.trim().slice(0, 80);
  const quote = Number(params.get('price'));
  const count = params.get('quantity') ?? '1';
  const units = Number(count);
  const id = params.has('id') ? Number(params.get('id')) : undefined;
  const sid = params.has('sid') ? Number(params.get('sid')) : undefined;
  const validListing = (id === undefined || /^[1-9]\d{0,8}$/.test(params.get('id')!)) &&
    (sid === undefined || (id && /^\d{1,2}$/.test(params.get('sid')!)));
  const drop = validListing && params.get('region') === region && item && quote > 0 && quote <= MAX_SILVER
    ? sale(quote, 1, 0, 0, bonusPercent(bonus))
    : null;
  const handled = useRef(false);
  const [request, setRequest] = useState(params.get('spot'));
  const suggestion = request ? findSpot(profile, request) : null;
  const { saved, hasDraft, silverPerHour, partial } = summarize(profile);
  const net = profit(draft);
  const remaining = goal - saved;
  const spot = findSpot(profile, draft.spotId)!;
  const patch = (change: Partial<Draft>) => {
    save(p => ({ ...p, draft: { ...p.draft, ...change } }));
    setFeedback('');
  };

  const [changing, setChanging] = useState(false);
  const [showGoal, setShowGoal] = useState(!!goal || !!opening);
  const protectedDraft = hasDraft || draft.price !== spot.price;
  const supplies = draft.supplies ?? [];
  const pricing = useSupplyPricing(region, supplies, edit => {
    save(p => {
      if (!p.draft.supplies?.length) return p;
      return { ...p, draft: { ...p.draft, supplies: edit(p.draft.supplies) } };
    });
  });
  const ready = !needsDuration(draft) && Number.isSafeInteger(net);
  const pricingPending = pricing.loading && supplyTotals(supplies).partial;
  const pending = draft.drops.findIndex(d => d.item === item && !d.unitNet && !d.kept && (!d.id || d.id === id) &&
    (d.sid === undefined || d.sid === sid));
  const validCount = !!drop && /^\d+$/.test(count) && units > 0 && units <= 1_000_000 &&
    units * drop.received <= MAX_SILVER;
  const items = allDrops(spot.id);
  const now = useEventWindow();
  const plan = profile.plan && atSpot(profile.plan, spot.id, region, now);
  const effects = draft.buffs && forPlanning(draft.buffs, region, now);
  const transferPlan = !protectedDraft && params.get('setup') === '1' && params.get('region') === region;
  function changeZone(target: Spot) {
    const buffs = transferPlan
      ? (profile.plan ? atSpot(profile.plan, target.id, region) : { ...dropDefaults, scroll: 2 })
      : draft.buffs && atSpot({ setup: draft.buffs, spot: spot.id }, target.id, region);
    return { spotId: target.id, price: target.price,
      ...(transferPlan && buffs ? applyBuffs(buffs, [], draft.banked) : { buffs }) };
  }
  function changeBuffs(buffs: DropSetup) {
    save(p => {
      const updated = applyBuffs(buffs, p.draft.supplies ?? [], p.draft.banked);
      return { ...p, draft: { ...p.draft, ...updated }, plan: editPlan(p.plan ?? { spot: '', setup: dropDefaults }, p.draft.spotId, updated.buffs) };
    });
  }
  function changeSupplies(lines: NonNullable<Draft['supplies']>) {
    save(p => {
      const camp = tentLevel(lines);
      const draft = { ...p.draft, supplies: lines };
      if (camp === tentLevel(p.draft.supplies)) return { ...p, draft };
      const buffs = { ...(draft.buffs ?? dropDefaults), camp };
      return { ...p, draft: { ...draft, buffs }, plan: editPlan(p.plan ?? { spot: '', setup: dropDefaults }, draft.spotId, buffs) };
    });
  }

  useEffect(() => {
    if (!suggestion || handled.current) return;
    if (suggestion.id !== spot.id && protectedDraft) return;
    handled.current = true;
    if (suggestion.id !== spot.id || transferPlan) {
      save(p => JSON.stringify(p.draft) === JSON.stringify(draft)
        ? { ...p, draft: { ...p.draft, ...changeZone(suggestion) } } : p);
    }
    consumeRequest();
  }, [suggestion, spot.id, protectedDraft, save]);

  function selectSpot(target: Spot) {
    if (changing && protectedDraft && target.id !== spot.id &&
        !window.confirm('Move this session to ' + target.name + ' and replace its trash value? Duration and loot will stay.')) return;
    setRequest(null);
    setChanging(false);
    if (target.id !== spot.id) patch(changeZone(target));
    if (params.has('spot')) consumeRequest();
    window.scrollTo(0, 0);
  }
  function addQuote(priceOnly: boolean) {
    if (!item || !drop) return;
    if (priceOnly && pending >= 0) {
      patch({ drops: draft.drops.map((d, i) => i === pending ? { ...d, id, sid, unitNet: drop.received } : d) });
    } else if (validCount) {
      patch({ drops: [...draft.drops, { id, sid, item, quantity: units, unitNet: drop.received }] });
    } else {
      return;
    }
    consumeRequest();
  }
  function replaceDraft(next: Draft) {
    let accepted = false;
    save(p => {
      if (JSON.stringify(p.draft) !== JSON.stringify(draft)) return p;
      accepted = true;
      return { ...p, draft: next };
    });
    if (accepted) {
      setFeedback('');
      setChanging(false);
      if (params.size) consumeRequest();
      window.scrollTo(0, 0);
    }
    return accepted;
  }
  function repeat(index: number) {
    const run = history[index];
    let next: Draft | undefined;
    save(p => {
      if (JSON.stringify(p.history[index]) !== JSON.stringify(run) ||
          JSON.stringify(p.draft) !== JSON.stringify(draft)) return p;
      const updated = repeatRun(p, run, region);
      if (updated !== p) next = updated.draft;
      return updated;
    });
    if (!next) {
      setSaveError('The draft or saved run changed. Review it before starting again.');
      return;
    }
    const expired = (run.buffs?.ball && !next.buffs?.ball) || (run.buffs?.dellus && !next.buffs?.dellus);
    setFeedback('Setup loaded. Enter a new duration and loot.' + (expired ? ' Unavailable event buffs were removed.' : ''));
    setNewRun(undefined);
    setSaveError('');
    setChanging(false);
    setRequest(null);
    if (params.size) consumeRequest();
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.grind-duration input')?.focus({ preventScroll: true }));
  }
  function saveRun() {
    let saved: Session | undefined;
    save(p => {
      if (JSON.stringify(p.draft) !== JSON.stringify(draft)) return p;
      const next = saveSession(p, Date.now(), region);
      if (next !== p) saved = next.history[0];
      return next;
    });
    if (!saved) {
      setSaveError('The draft changed or contains an invalid amount. Check this run before saving.');
      return;
    }
    setSaveError('');
    setNewRun(saved);
    setFeedback('Session saved to history.');
    setChanging(false);
    setRequest(null);
    if (params.has('spot')) consumeRequest();
    window.scrollTo(0, 0);
  }
  return <div className="stack grind-log">
    {showDrop && <div className="panel between">
      {drop && item ? <>
        <div className="row">
          <DropIcon drop={{ item, id }}/>
          <div>
            <strong>{validCount && units.toLocaleString() + ' x '}{item} / {drop.received.toLocaleString()} net silver each</strong>
            {validCount && units > 1 && <p className="gold">{(units * drop.received).toLocaleString()} net silver total</p>}
            <p className="note">Base price {quote.toLocaleString()} / {drop.percentKept}% retained after tax, rounded down per item.</p>
          </div>
        </div>
        {pending >= 0 && draft.drops[pending].quantity * drop.received <= MAX_SILVER &&
          <button className="btn" onClick={() => addQuote(true)}>Apply price to drop ({draft.drops[pending].quantity} owned)</button>}
        {!validCount ? <span role="alert">Return to Market and enter a whole quantity from 1 to {Math.min(1_000_000,
          Math.floor(MAX_SILVER / (drop.received || 1))).toLocaleString()}.</span> : draft.drops.length < MAX_LINES
          ? <button className="btn primary" onClick={() => addQuote(false)}>Add drop to session</button>
          : <span>Remove a drop before adding another.</span>}
      </> : <p>Invalid quote or different region. <a className="text-link" href="#/market">Find a price</a></p>}
      <button className="btn small" onClick={consumeRequest}>Dismiss</button>
    </div>}
    {request && !suggestion && <p role="alert">Spot unavailable in this region. Select a spot below.</p>}
    {suggestion && protectedDraft && suggestion.id !== draft.spotId && <div className="panel between">
      <span>Move your current run to {suggestion.name}? Its trash value will replace the current price. Duration and loot stay.</span>
      <div className="row">
        <button className="btn primary" onClick={() => selectSpot(suggestion)}>Move session</button>
        <button className="btn" onClick={consumeRequest}>Keep {spot.name}</button>
      </div>
    </div>}
    {offer > 0 && offer === goal && !canTransfer && <div className="between grind-offer">
      <strong>Already targeting {goal.toLocaleString()} silver.</strong>
      <button className="btn small" onClick={consumeRequest}>Dismiss</button>
    </div>}
    {offer > 0 && (offer !== goal || canTransfer) && <div className="between grind-offer">
      <div>
        <strong className="gold">Proposed silver goal</strong>
        {targetTier && goalItem && <p>{targetTier} {goalItem.name}</p>}
        {canTransfer ? <label className="row">
          <input type="checkbox" checked={transfer === gear.budget} onChange={event => setTransfer(event.target.checked ? gear.budget : 0)}/>
          Use {gear.budget.toLocaleString()} from Gear as starting balance
        </label> : fromGear && <p className="note">Your existing balance and sessions count toward this total.</p>}
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => {
          if (fromGear) {
            const latest = readStored(key, initial, gearValidators[key]);
            if (gearGoal(params, region, latest.draft) !== offer || latest.budget !== gear.budget) return;
          }
          save(p => ({ ...p, goal: offer,
            opening: canTransfer && transfer === gear.budget && !p.opening && !p.history.length ? gear.budget : p.opening }));
          consumeRequest();
          requestAnimationFrame(() => document.getElementById('grind-target')?.focus());
        }}>Use {offer.toLocaleString()} target</button>
        <button className="btn small" onClick={consumeRequest}>Dismiss</button>
      </div>
    </div>}
    {params.has('goal') && !offer && <div role="alert" className="between panel">
      {fromGear && params.get('region') === region
        ? <span>This gear budget changed or needs a price. <a className="text-link" href="#/gear">Check Gear</a></span>
        : <span>Invalid target or different region. Switch back or set a local goal.</span>}
      <button className="btn small" onClick={consumeRequest}>Dismiss</button>
    </div>}
    {saveError && <p role="alert">{saveError}</p>}
    {!hasDraft && history[0] && <div role="status" className="grind-offer between">
      <div><strong>{feedback || 'Last saved session'}</strong><div>{history[0].spot} / {clock(history[0].durationMs)}</div>
        {unpriced(history[0]) && <p className="gold note">{incomplete(history[0])}</p>}</div>
      <strong className={profit(history[0]) < 0 ? 'negative' : ''}>{profit(history[0]).toLocaleString()} net / {shortSilver(rate(profit(history[0]), history[0].durationMs))}/h</strong>
      <div className="row">
      {repeatReason(profile, history[0]) ? <span className="note">{repeatReason(profile, history[0])}</span> :
        <button className="btn small" onClick={() => repeat(0)}><RotateCcw size={15}/>Run again</button>}
      <button className="btn small ghost" onClick={() => {
        const history = document.getElementById('grind-history');
        history?.querySelector('summary')?.focus({ preventScroll: true });
        history?.scrollIntoView();
      }}>Review history</button>
      </div>
    </div>}
    {hasDraft && feedback && <p className="note" role="status">{feedback}</p>}
    <Sharing key={region} region={region}
      run={!hasDraft && newRun && JSON.stringify(newRun) === JSON.stringify(history[0]) ? newRun : undefined}/>
    <div className="panel grind-workspace">
      <section className={'grind-entry' + (hasDraft ? ' has-draft' : '')}>
        <button type="button" className="grind-selected" aria-expanded={changing}
          onClick={() => setChanging(!changing)}>
          {items[0] ? <LootIcon id={items[0].id} size={38}/> : <MapPin size={24}/>}
          <span><strong>{spot.name}</strong><small>{changing ? 'Keep zone' : 'Change zone'}</small></span>
          <ChevronDown size={16}/>
        </button>
        <Receipt loot={draft} durationMs={needsDuration(draft) ? 0 : draft.banked}/>
        <div className="grind-commit">
          {!needsDuration(draft) && <span className="grind-recorded">{clock(draft.banked)}</span>}
          <button className="btn primary" disabled={!ready || pricingPending} onClick={saveRun}><Save size={16}/>Save session</button>
        </div>
      </section>
      {changing && <Picks profile={profile} region={region} select={selectSpot}/>}
      <section className="stack grind-form">
        <Duration value={draft.banked} recovered={draft.started !== null}
          set={banked => patch({ banked, started: null, supplies: setDuration(supplies, banked) })}/>
        {draft.buffs && ((draft.buffs.ball && !effects?.ball) || (draft.buffs.dellus && !effects?.dellus)) &&
          <p className="note">An event buff is unavailable here or has ended. This log excludes it.</p>}
        <LootFields region={region} loot={{ ...draft, buffs: effects }} patch={patch} spot={spot.id}
          supplies={<SupplyPicker spotId={spot.id} buffs={effects} plan={plan} defaultOpen={false}
            setBuffs={changeBuffs} lines={supplies} durationMs={draft.banked} onChange={changeSupplies}
            pricing={pricing} presets={profile.presets} last={history[0]?.supplies}
            savePreset={preset => save(p => ({ ...p, presets: [
              ...(p.presets ?? []).filter(s => s.slot !== preset.slot), preset,
            ] }))}/>}
          fileAction={!region.startsWith('console_') && <ImportLoot region={region} profile={profile}
            protectedDraft={protectedDraft} replace={replaceDraft}/>}/>
        {hasDraft && <ExactReceipt loot={draft} durationMs={needsDuration(draft) ? 0 : draft.banked}/>}
        {!Number.isSafeInteger(net) && <span role="alert">Total exceeds the supported silver range. Reduce loot values.</span>}
      </section>
    </div>
    <div className="between">
      <button className="btn ghost" aria-expanded={showGoal} onClick={() => setShowGoal(!showGoal)}>
        <Target size={16}/>{goal ? shortSilver(saved) + ' of ' + shortSilver(goal) + (partial ? ' (partial)' : '') : 'Set silver goal'}
      </button>
      {hasDraft && !!history.length && <button className="btn small" onClick={() => document.getElementById('grind-history')?.scrollIntoView()}>History ({history.length})</button>}
      {showGoal && <a href="#/gear" className="btn small ghost">Plan gear <ArrowRight size={14}/></a>}
    </div>
    {showGoal && <section className="panel stack grind-summary">
        <div className="fields">
          <Amount id="grind-target" title="Target silver" value={goal} set={goal => save(p => ({ ...p, goal }))}/>
          <Amount title="Starting balance" value={opening} set={opening => save(p => ({ ...p, opening }))}/>
        </div>
        <div className="grind-savings">
          <div className="between">
            <strong className="value" title={saved.toLocaleString()}>{shortSilver(saved)} saved{partial && ' (partial)'}</strong>
            <span className={goal ? remaining > 0 ? 'gold' : 'positive' : 'muted'}>{goal ? remaining > 0 ? shortSilver(remaining) + ' left' : partial ? 'Check partial runs' : 'Goal reached' : 'No target set'}</span>
          </div>
          {goal > 0 && <progress aria-label="Silver goal progress" value={Math.max(0, saved)} max={goal}/>}
          <p className="note">Starting balance plus every saved run in this region.{partial && ' ' + incomplete(...history) + '.'}</p>
        </div>
        <p className="note">{silverPerHour === null ? 'Save a run to estimate time to goal.' :
          <>{partial ? 'Partial average' : 'Average'} {shortSilver(silverPerHour)} silver/h
            {goal > 0 && remaining > 0 && silverPerHour > 0 &&
              ' / About ' + timeToGoal(remaining / silverPerHour) + ' to goal'}</>}</p>
    </section>}
    {!!history.length && <div id="grind-history"><History region={region} sessions={history}
      repeat={repeat} blocked={run => repeatReason(profile, run)} update={(index, entry) => {
      setFeedback('');
      save(p => {
        if (JSON.stringify(p.history[index]) !== JSON.stringify(history[index])) return p;
        return {
          ...p, history: entry ? p.history.map((s, i) => i === index ? entry : s) : p.history.filter((_, i) => index !== i),
        };
      });
    }}/></div>}
    <p className="note">PC estimates checked Dec 19, 2026 / <a className="text-link" href={DIRECTORY}>BDOGT</a> / <a className="text-link" href={GARMOTH}>Garmoth</a> / <a className="text-link" href={PATCH}>Patch notes</a>. Other regions and console may differ.</p>
  </div>;
}

export default function Grind(props: ToolProps) {
  return props.tool === 'spots' ? <Explorer {...props}/> : <Log {...props}/>;
}
