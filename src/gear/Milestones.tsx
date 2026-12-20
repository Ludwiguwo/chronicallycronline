import { useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, X } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { EquipmentIcon } from './EquipmentIcon';
import { formatSilver } from '../lib/format';
import { DIRECTORY, SPOTS } from '../grind/spots';
import { timeToGoal } from '../grind/grindDuration';
import { useGrind } from '../grind/summary';
import { budgetGap, slots, totals, type Build, type Limits, type Piece, type Plans } from './model';
import { Amount, hasPiece, statNames, TargetLinks, title } from './PieceEditor';
import { armor, changes, crafts, exchange, faq, gifts, journals, logs, materials, origin, recipe, stones } from './rewards';
import { exchangeFor, handoff, ingredients, requirement, resolve } from './equipment';
import { linkBuild } from './estimates';
import { equipmentSearch, searchText } from './search';
import { usePrices } from './prices';
import { saleOptions } from './financing';
import ResalePreview from './ResalePreview';
import { candidates, craftCost, priceChanges, preview, priceIds, rank, type Change, type Goal } from './routes';

type Props = Pick<ToolProps, 'region' | 'params'> & {
  plans: Plans; apply: (draft: Build, fund: boolean) => void; remove: (index: number) => void;
  silverPerHour: number | null; partial: boolean; edit: (slot: number, p?: Piece) => void;
  changeLimits: (next: Limits) => void; setBudget: (n: number) => void; expanded: boolean; toggle: (show: boolean) => void;
};

function routeLabels(routes: ReturnType<typeof rank>) {
  const labels = routes.map(({ changes, cost }) => {
    // At a tie, name the piece that differs from the other routes.
    const peers = routes.filter(r => r.changes !== changes && r.cost === cost);
    const distinct = changes.find(c => peers.every(r => !r.changes.some(v => v.slot === c.slot)));
    const first = distinct ?? changes.find(c => c.estimate) ?? changes[0];
    const name = first.slot < 0 ? first.piece.name : slots[first.slot].label;
    if (changes.length > 1) return distinct ? name + ' + ' + (changes.length - 1) + ' more' : changes.length + ' changes';
    return first.estimate ? 'Enhance ' + name : name;
  });
  return labels.map((label, i) => {
    const route = routes[i];
    const peers = routes.filter((r, n) => n !== i && r.cost === route.cost && label === labels[n]);
    if (!peers.length) return label;
    const item = route.changes.find(c => peers.every(r => !r.changes.some(v => v.piece.name === c.piece.name)));
    return item ? item.piece.name : label + ' / ' + route.changes[0].source.split(' / ')[0];
  });
}

function Action({ action, region, draft, edit }: { action: Change; region: ToolProps['region']; draft: Build; edit?: Props['edit'] }) {
  const { piece, slot, source, cost } = action;
  const gear = slot >= 0 && resolve(piece.equipment);
  const old = draft.pieces[slot];
  const trade = source.startsWith('Clorince');
  const same = old && old.equipment?.id === piece.equipment?.id;
  const need = gear && !same && !ingredients(old, piece) && !trade && !action.reward && requirement(gear.item);
  return <div className="gear-action">
    {gear && <EquipmentIcon id={gear.item.id}/>}
    <div>
      <span className="note">{old ? slots[slot].label + ' / ' + (title(old) || 'Empty') : 'Family bonus'}</span>
      <strong>{title(piece)}</strong>
      {gear && gear.item.statsSource && <a className="note text-link"
        href={gear.item.statsSource + '&level=' + gear.tier.level} target="_blank" rel="noreferrer">DVG stats</a>}
      {gear && gear.item.series && (!gear.item.statsSource || gear.tier.monsterSeries || gear.step) &&
        <a className="note text-link" href={gear.item.series + '?level=' + gear.tier.level}
          target="_blank" rel="noreferrer">{!gear.item.statsSource ? 'Family estimate' :
            [gear.tier.monsterSeries && 'Monster AP', gear.step && 'Caphras'].filter(Boolean).join(' & ') + ' from family'}</a>}
      <span className="note">{source}{cost !== null ? ' \u00b7 ' + cost.toLocaleString() + ' silver' : ''}</span>
      {trade && <a className="text-link note" href={exchange} target="_blank" rel="noreferrer">Requires Clorince's Experiment and Slumbering Ancient Darkness. Hand over the accessory in Edania. No extra silver listed.</a>}
      {action.reward?.startsWith('alustin') && <div className="row note">
        {materials.map(m => <a key={m.id} className="text-link" href={'#/market?id=' + m.id + '&sid=0&region=' + region}>{m.count} x {m.name}</a>)}
      </div>}
      {need && !edit && <a className="text-link note" href={need.url} target="_blank" rel="noreferrer">{need.text}</a>}
      {gear && !edit && <div className="row note">
        {action.id && <a className="text-link" href={'#/market?id=' + action.id + '&sid=' + action.sid + '&region=' + region}>Market</a>}
        {(!same || piece.equipment?.level !== old.equipment?.level) && !trade && !action.reward && !ingredients(old, piece) &&
          <TargetLinks region={region} item={gear.item} tier={gear.tier} slot={slot} revision={draft.revision}/>}
      </div>}
    </div>
    {edit && gear && <button className="btn small" onClick={() => edit(slot, piece)}>{cost === null ? 'Price' : 'Edit'}</button>}
  </div>;
}

function RewardChoices({ draft, limits, update, cost }: {
  draft: Build; limits: Limits; update: (limits: Limits) => void; cost: ReturnType<typeof craftCost>;
}) {
  const enabled = limits.available.filter(id => !draft.claimed?.includes(id));
  function mark(id: string) {
    return <input type="checkbox" checked={enabled.includes(id)} onChange={event => update({
      ...limits, available: event.target.checked ? [...enabled, id] : enabled.filter(v => v !== id),
    })}/>;
  }
  return <details>
    <summary>One-time rewards &middot; {enabled.length} available</summary>
    <div className="stack">
      <p className="note">Include only eligible, unused rewards outside your sheet. Check PC NA/EU eligibility in game.</p>
      <label className="gear-reward">
        <input type="checkbox" checked={limits.includeEmpty} onChange={event => update({ ...limits, includeEmpty: event.target.checked })}/>
        Include empty slots outside my base stats
      </label>
      {[...gifts, ...journals].map(r => !draft.claimed?.includes(r.id) &&
        <label key={r.id} className="gear-reward">{mark(r.id)}<span>{r.name}
          {'ap' in r && 'dp' in r && ' \u00b7 +' + r.ap + ' AP / +' + r.dp + ' DP'}
          <small className="note">{r.need}</small></span></label>)}
      <div>
        <strong>PEN Kharazad / Alustin</strong>
        <p className="note">After Your First Steps In, Velia. Each quest costs 10 Essence of Dawn and 50 Sharp Black Crystal Shards. <a className="text-link" href={recipe} target="_blank" rel="noreferrer">Recipe</a></p>
      </div>
      {enabled.some(id => id.startsWith('alustin')) && <p className="note">
        {cost ? cost.cost.toLocaleString() + ' silver each' + (cost.stock ? '' : ' / order needed') :
          'Waiting for both exact material prices.'}
      </p>}
      <div className="row">
        {crafts.map(r => !draft.claimed?.includes(r.id) &&
          <label key={r.id} className="gear-reward">{mark(r.id)}{r.name}</label>)}
      </div>
      <div>
        <strong>Slumbering Origin</strong>
        <p className="note">300 AP to accept. Calamity 1 or higher, then claim the Boss Storybook Calamity 1 Journal reward. DR gloves and shoes only.</p>
      </div>
      <div className="row">
        {armor.map((r, i) => !draft.claimed?.includes(r.id) &&
          <label key={r.id} className="gear-reward">{mark(r.id)}{r.name} / {slots[i + 3].label}</label>)}
      </div>
      <p className="note">After Emma Bartali's Journal, Cliff gives two stones. Each guarantees DUO to TRI Slumbering Origin or heats into 1,000 Crons.</p>
      <div className="row">
        {stones.map(r => !draft.claimed?.includes(r.id) &&
          <label key={r.id} className="gear-reward">{mark(r.id)}{r.name}</label>)}
      </div>
      <p className="note">Silent Crystals protect TRI to TET against downgrade only. Four sequential quests, 2,000 monsters per quest. After each clear the next opens Thursday at 00:00 server time.</p>
      <div className="row note">
        <a className="text-link" href="#/tasks?period=weekly&amp;q=HYPERBOOST">Track steps</a>
        <a className="text-link" href={faq} target="_blank" rel="noreferrer">Hyperboost</a>
        <a className="text-link" href={origin} target="_blank" rel="noreferrer">Origin quests</a>
        <a className="text-link" href={logs} target="_blank" rel="noreferrer">Family stats</a>
        <a className="text-link" href={changes} target="_blank" rel="noreferrer">Dec 17 changes</a>
      </div>
    </div>
  </details>;
}

function NextSteps({ offers, edit, region, draft }: {
  offers: Change[]; edit: Props['edit']; region: ToolProps['region']; draft: Build;
}) {
  const [query, search] = useState('');
  const [show, filter] = useState('all');
  const unavailable = offers.filter(v => v.cost === null);
  const filterBy = equipmentSearch(query);
  const results = (show === 'all' ? offers : unavailable).filter(o => {
    const gear = resolve(o.piece.equipment);
    const text = searchText([slots[o.slot]?.label, title(o.piece), o.source].join(' '));
    if (!gear) return filterBy.contains(text) && (!filterBy.level || text.includes(filterBy.level));
    return filterBy.matches(gear.item, text) && (!filterBy.level || filterBy.requested(gear.item) === gear.tier);
  });
  return <details>
    <summary>{offers.length} choices &middot; {unavailable.length} unpriced or excluded</summary>
    <div className="stack">
      <div className="gear-route-fields">
        <input type="search" value={query} aria-label="Find upgrade" placeholder="Slot or item" onChange={e => search(e.target.value)}/>
        <select aria-label="Show choices" value={show} onChange={e => filter(e.target.value)}>
          <option value="all">All choices</option>
          <option value="missing">Excluded</option>
        </select>
      </div>
      <div className="gear-picker" key={query + show}>
        {results.map((action, i) => <Action key={i} action={action} region={region} draft={draft} edit={edit}/>)}
        {!results.length && <p className="note">No eligible matches. Open a slot to compare a different item.</p>}
      </div>
    </div>
  </details>;
}

export default function Milestones({ plans, params, region, apply, edit, silverPerHour, partial,
  setBudget, changeLimits, remove, expanded, toggle }: Props) {
  const { draft, budget, options = [] } = plans;
  const stats = totals(draft);
  const [profile] = useGrind(region);
  const spots = [...profile.custom, ...SPOTS];
  const requested = params.get('spot') || params.get('target') || 'ap';
  const recognized = ['ap', 'aap', 'dp', 'rate'].includes(requested) || spots.some(s => s.id === requested);
  const [target, choose] = useState(recognized ? requested : 'ap');
  const [hand, setHand] = useState<'ap' | 'aap'>(params.get('hand') === 'aap' ? 'aap' : 'ap');
  const [choice, select] = useState(0);
  const [priceSlot, setPriceSlot] = useState(0);
  const limits = useMemo(() => draft.limits ?? { includeEmpty: false, locks: [], available: [], stock: false }, [draft.limits]);
  function setLimits(next: Limits) {
    select(0);
    changeLimits(next);
  }
  const spot = spots.find(s => s.id === target);
  const next = target === 'dp' ? stats.defense.next : target === 'rate' ? stats.defense.rate.next :
    target === 'aap' ? stats.awakening.next : stats.main.next;
  const attack = spot?.ap ?? (target === 'ap' || target === 'aap' ? next?.[0] ?? 0 : 0);
  const defense = spot?.dp ?? (target === 'dp' || target === 'rate' ? next?.[0] ?? 0 : 0);
  const active = spot ? hand : target === 'aap' ? 'aap' : 'ap';
  const goal = useMemo<Goal>(() => ({ attack, defense, hand: active }), [attack, defense, active]);
  const unit = statNames[active];
  const gap = Math.max(0, attack - stats[active]);
  const dp = Math.max(0, defense - stats.dp);
  const goalText = [attack && attack + ' ' + unit, defense && defense + ' DP'].filter(Boolean).join(' / ');
  const actions = useMemo(() => expanded ? candidates(plans, goal, limits) : [], [expanded, plans, goal, limits]);
  const ids = priceIds(actions);
  if (expanded && limits.available.some(id => id.startsWith('alustin'))) ids.push(...materials.map(m => m.id));
  const quotes = usePrices(region, ids);
  const offers = useMemo(() => priceChanges(actions, draft, quotes.prices, region, limits.stock),
    [actions, draft, quotes.prices, region, limits.stock]);
  const routes = useMemo(() => quotes.pending ? [] : rank(draft, goal, offers, limits.available),
    [draft, goal, offers, limits.available, quotes.pending]);
  const selected = routes[choice] ?? routes[0];
  const alternatives = routeLabels(routes);
  const after = selected && preview(draft, selected);
  const projected = after && totals(after);
  const funding = selected && budgetGap(selected.cost, budget, silverPerHour);
  const resale = selected ? saleOptions(draft, selected.changes) : [];
  const resaleKey = selected && resale.length ? JSON.stringify([region, draft, target, active, selected.cost,
    selected.changes.map(({ slot, piece, reward, marketEquipment, estimate }) => [slot, piece, reward, marketEquipment, estimate])]) : undefined;
  function setTarget(v: string, h = hand) {
    choose(v);
    setHand(h);
    select(0);
    const query = new URLSearchParams(location.hash.split('?')[1]);
    if (query.has('price')) return;
    query.delete('spot');
    query.delete('target');
    if (spots.some(s => s.id === v)) {
      query.set('spot', v); query.set('hand', h);
    } else query.set('target', v);
    history.replaceState(null, '', '#/gear?' + query);
  }

  return <section className={'gear-milestones' + (expanded ? ' panel stack' : '')}>
    <div className="between">
      <button className={'btn small' + (expanded ? ' active' : '')} aria-expanded={expanded} onClick={() => toggle(!expanded)}>
        {expanded ? 'Hide upgrades' : 'Find upgrades'} <ArrowRight size={14}/>
      </button>
      <span className="note">{spot?.name ?? 'Next bracket'} &middot; {goalText || 'No further threshold'}</span>
    </div>
    {expanded && <>
      {!recognized && <p className="note">This milestone is unavailable in the current region. Choose another target.</p>}
      <div className="gear-route-fields">
        <label className="field">Milestone
          <select value={target} onChange={e => setTarget(e.target.value)}>
            <option value="ap">Next AP bracket</option>
            <option value="aap">Next AAP bracket</option>
            <option value="dp">Next DR bracket</option>
            <option value="rate">Next DR rate</option>
            <optgroup label="Grind spots">
              {spots.map(s => <option key={s.id} value={s.id}>{s.name} &middot; {s.ap} / {s.dp ?? '?'}</option>)}
            </optgroup>
          </select>
        </label>
        {spot && <label className="field">Hand
          <select value={hand} onChange={e => setTarget(target, e.target.value === 'aap' ? 'aap' : 'ap')}>
            <option value="ap">Main</option><option value="aap">Awakening</option>
          </select>
        </label>}
        <Amount label="Available silver" value={budget} max={900_000_000_000_000} set={setBudget}/>
      </div>
      {spot && <p className="note"><a className="text-link" href={'#/spots?spot=' + spot.id}>View zone</a>
        {' / '}{spot.id.startsWith('custom-') ? 'Your targets' : <a className="text-link" href={DIRECTORY} target="_blank" rel="noreferrer">Sheet recommendations</a>}
        {spot.dp === null && ' \u00b7 DP unknown. Checking attack only.'}</p>}
      {gap + dp > 0 && <div className="between">
        <strong>Need {[gap && '+' + gap + ' ' + unit, dp && '+' + dp + ' DP'].filter(Boolean).join(' / ')}</strong>
        <span className="note">{region.toUpperCase()} &middot; {quotes.pending ? 'Checking Arsha...' : quotes.at ?
          (quotes.stale ? 'Cached ' : 'Checked ') + new Date(quotes.at).toLocaleTimeString() : 'No live prices'}
          {!!quotes.failed && ' \u00b7 Partial or offline'}
          <button className="icon-btn" title="Refresh upgrade prices" onClick={quotes.retry}><RefreshCw size={15}/></button>
        </span>
      </div>}
      {!goalText ? <p>No higher listed threshold. Choose another milestone.</p> :
        !(gap || dp) ? <p className="positive">Sheet target reached{spot?.dp === null ? ' for attack' : ''}.</p> :
        stats.missing.length ? <div className="row">
          <span>Price or mark owned first</span>
          {stats.missing.map(i => <button className="btn small" key={i} onClick={() => edit(i)}>{slots[i].label}</button>)}
        </div> : quotes.pending ? <p role="status">Comparing exact tiers and materials. Manual costs are available in each slot.</p> :
        selected && funding ? <div className="stack gear-preview">
          <div className="between">
            <div>
              <p className="note">{selected === routes[0] ? 'Lowest priced total' : 'Alternative total'} &middot; Preview</p>
              <strong className="value gold">{selected.cost.toLocaleString()} silver</strong>
            </div>
            <span className="note">{!funding.shortfall ? 'Within budget' :
              formatSilver(funding.shortfall) + ' short' + (funding.hours === null ? ' \u00b7 Log runs for hours' :
                ' \u00b7 ' + timeToGoal(funding.hours) + ' at ' + formatSilver(silverPerHour) + '/h' + (partial ? ' (partial)' : ''))}</span>
          </div>
          {routes.length > 1 && <div className="gear-alternatives" role="group" aria-label="Compare routes">
            {routes.map((r, i) => <button key={i} aria-pressed={selected === r} className={'btn small' + (selected === r ? ' active' : '')}
              onClick={() => select(i)}><span>{alternatives[i]}</span><strong>{formatSilver(r.cost)} silver</strong></button>)}
          </div>}
          <div className="gear-stats">
            {(['ap', 'aap', 'dp', 'monster', 'all', 'dr'] as const).map(k =>
              (k === 'ap' || k === 'aap' || k === 'dp' || projected[k] !== stats[k]) &&
              <span key={k}>{statNames[k]} <b>{stats[k]} &rarr; {projected[k]}</b></span>)}
          </div>
          <div>{selected.changes.map(action => <Action key={action.slot} action={action} region={region} draft={draft}/>)}</div>
          {!!resale.length && <ResalePreview key={resaleKey} draft={draft} options={resale} purchase={selected.cost}
            budget={budget} region={region} prices={quotes.prices}/>}
          <div className="row">
            <button className="btn primary" onClick={() => apply(after, false)}>Apply to draft</button>
            {selected.cost > 0 && <button className="btn" onClick={() => apply(after, true)}>Apply &amp; fund</button>}
            <button className="btn ghost" onClick={() => toggle(false)}>Cancel</button>
          </div>
        </div> : <p className="note">{actions.length ? 'No fully priced route reaches this target. Enter missing costs or unlock other slots.' :
          'Equip your items, add an alternative or choose eligible rewards. Empty slots are excluded by default.'}</p>}
      <div className="gear-settings">
        {draft.pieces.some(p => p.equipment) && <details>
          <summary>Enhance or exchange equipped gear</summary>
          <p className="note">Compare a one-level average from Enhancement. Fill in missing material, repair and recovery costs there before returning.</p>
          {draft.pieces.map((piece, i) => {
            const gear = resolve(piece.equipment);
            if (!gear || gear.step || limits.locks.includes(i)) return null;
            const trade = exchangeFor(piece, i, draft.className ?? 'Warrior');
            const tier = gear.item.tiers[gear.tier.level + 1];
            if (!tier && !trade) return null;
            const query = tier && linkBuild(handoff(region, gear.item, tier.level), i, draft.revision, target, hand);
            return <div key={i} className="gear-action">
              <EquipmentIcon id={gear.item.id}/>
              <div>
                <span className="note">{slots[i].label} / {title(piece)}</span>
                {trade && <button className="text-link" onClick={() => edit(i, trade)}>{trade.name} / exchange</button>}
                {tier && <div className="row">
                  <a className="text-link" href={'#/enhance?' + query}>Estimate {tier.label}</a>
                  <a className="text-link" href={'#/crons?' + query}>Crons</a>
                </div>}
              </div>
            </div>;
          })}
        </details>}
        <details>
          <summary>Slots &amp; prices</summary>
          <div className="stack">
            <label className="gear-reward"><input type="checkbox" checked={limits.includeEmpty}
              onChange={e => setLimits({ ...limits, includeEmpty: e.target.checked })}/>Fill empty slots excluded from my base stats</label>
            <label className="gear-reward"><input type="checkbox" checked={limits.stock}
              onChange={e => setLimits({ ...limits, stock: e.target.checked })}/>Require enough stock for the whole route</label>
            <span className="note">Keep these slots unchanged</span>
            <div className="row">
              {slots.slice(0, 14).map((slot, i) => <button key={i} className={'btn small' + (limits.locks.includes(i) ? ' active' : '')}
                aria-pressed={limits.locks.includes(i)} onClick={() => setLimits({ ...limits,
                  locks: limits.locks.includes(i) ? limits.locks.filter(n => n !== i) : [...limits.locks, i] })}>{slot.label}</button>)}
            </div>
          </div>
        </details>
        <RewardChoices cost={craftCost(quotes.prices)} draft={draft} limits={limits} update={setLimits}/>
        <NextSteps offers={offers} edit={edit} region={region} draft={draft}/>
        <details>
          <summary>Your alternatives &middot; {options.length}</summary>
          <p className="note">Select an item, set its full cost or mark a spare owned, then choose Compare upgrade. Each price applies to its slot, class and exact tier.</p>
          <div className="row">
            <label className="field">Slot to price or compare
              <select value={priceSlot} onChange={e => setPriceSlot(Number(e.target.value))}>
                {slots.map((slot, i) => <option key={i} value={i}>{slot.label}</option>)}
              </select>
            </label>
            <button type="button" className="btn small" onClick={() => edit(priceSlot)}>Edit price / compare</button>
          </div>
          {options.map((o, i) => <div key={i} className="between">
            <span className="note">{o.className} / {slots[o.slot].label} / {title(o.piece)} {o.estimate ? '/ Enhancement average' : ''} &middot; {formatSilver(o.piece.cost)}</span>
            <button className="icon-btn" title={'Remove ' + title(o.piece)} onClick={() => remove(i)}><X size={15}/></button>
          </div>)}
        </details>
        <details className="note">
          <summary>How totals work</summary>
          <p>Compares equipped families, selected combat gear, exact Caphras steps, eligible reforms and your alternatives. One change per slot with no sheet loss. Monster AP and bonus DR can fall. Activated buffs and set effects excluded.</p>
          <p>Uses Arsha regional base prices, which can lag 30 minutes. Orders may wait. Use the stock filter for immediate supply. Purchase totals include unchanged draft costs and determine ranking and funding. The optional resale estimate shows the upfront amount with extraction fees and the net cost after sales. Materials add to the existing slot cost. Other choices replace it. Enter all-in costs for crafts or enhancement, including repairs and failures.</p>
          <p>PC NA/EU reference &middot; Dec 19, 2026. Other servers can differ. Check the linked item pages and your in-game rewards.</p>
        </details>
      </div>
      {!draft.pieces.some(hasPiece) && <button className="btn" onClick={() => edit(0)}>Choose equipment</button>}
    </>}
  </section>;
}
