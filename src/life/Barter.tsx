import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Clock3, Plus, Trash2 } from 'lucide-react';
import { useStored } from '../lib/storage';
import { Amount, duration, fmt, replace, type Props } from './controls';
import { stop, voyage } from './model';
import { itinerary, ships } from './rideSail';
import { validRoute } from './validation';
import './barter.css';

function Gauge({ value, max, problem }: { value: number; max: number; problem: boolean }) {
  const size = max ? Math.min(100, Math.max(0, 100 * value / max)) : 0;
  return <span aria-hidden="true" className={'sail-gauge ' + (problem ? 'negative' : 'positive')}>
    <span style={{ width: (problem ? 100 : size) + '%' }}/>
  </span>;
}

export function Barter({ region }: Props) {
  const [plan, save] = useStored('barter.' + region, voyage, validRoute);
  const { stops, capacity, cargo, origin } = plan;
  const { legs, minutes, parley, peak, margin, firstCargo, firstParley, net } = itinerary(plan);
  const [open, select] = useState<number | null>(stops.length === 1 ? 0 : null);
  const [confirm, remove] = useState<number | null>(null);
  const [announcement, announce] = useState('');
  const [presets, showShips] = useState(!capacity);
  const edit = (patch: Partial<typeof voyage>) => save({ ...plan, ...patch });
  const shortage = legs.some(leg => leg.shortage);
  const missingMinutes = stops.filter(s => !s.minutes).length;
  const first = stops[0];
  const empty = stops.length === 1 && !first.name && !first.load && !first.unload && !first.parley && !first.minutes;
  const name = (i: number) => stops[i].name.trim() || 'Stop ' + (i + 1);
  function focusStop(i: number, selector: string) {
    requestAnimationFrame(() => {
      const row = document.getElementById('leg-' + i);
      row?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    });
  }
  function jump(index: number) {
    if (!index) {
      document.querySelector<HTMLInputElement>('.sail-start input')?.focus();
      return;
    }
    select(index - 1);
    focusStop(index - 1, 'input');
  }
  function move(i: number, j: number) {
    const next = [...stops];
    [next[i], next[j]] = [next[j], next[i]];
    edit({ stops: next });
    remove(null);
    if (open === i) select(j);
    else if (open === j) select(i);
    announce(name(i) + ' moved to position ' + (j + 1) + '. Check sailing times.');
    focusStop(j, j === 0 || j === stops.length - 1 ? '.sail-select' : j > i ? '.sail-later' : '.sail-earlier');
  }
  function drop(i: number) {
    edit({ stops: stops.filter((_, n) => n !== i) });
    remove(null);
    if (open === i) select(null);
    else if (open !== null && open > i) select(open - 1);
    announce(name(i) + ' removed. Check sailing times.');
    focusStop(Math.min(i, stops.length - 2), '.sail-select');
  }
  return <div className="sail-plan">
    <aside className="panel stack">
      <div className="between">
        <h2>Departure</h2>
        <button className="btn small" aria-expanded={presets} onClick={() => showShips(!presets)}>
          Ship presets {presets ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}
        </button>
      </div>
      {presets && <div>
        <p className="note">Base LT for Epheria ships. Adjust for gear and crew.</p>
        <div className="sail-ships">
          {ships.map(ship => <button key={ship.id} className={'btn' + (capacity === ship.capacity ? ' active' : '')}
            aria-pressed={capacity === ship.capacity}
            onClick={() => {
            edit({ capacity: ship.capacity });
            showShips(false);
            document.querySelector<HTMLInputElement>('.sail-start input')?.focus();
          }}>
            <img src={'/bdo/life/ride-sail/' + ship.id + '.png'} alt="" width="32" height="32"
              onError={e => { e.currentTarget.hidden = true; }}/>
            <span>{ship.name} <small>{fmt(ship.capacity)} LT</small></span>
          </button>)}
        </div>
      </div>}
      <div className="sail-fields sail-start">
        <Amount label="Capacity (LT)" decimal max={1e6} value={capacity || null} placeholder="Ship limit" set={capacity => edit({ capacity })}/>
        <Amount label="Starting cargo (LT)" decimal max={1e6} value={cargo} set={cargo => edit({ cargo })}/>
        <Amount label="Available parley" max={1e8} value={plan.parley} set={parley => edit({ parley })}/>
        <label className="field">Starting port<input maxLength={60} value={origin} placeholder="Port name"
          onChange={e => edit({ origin: e.target.value })}/></label>
      </div>
      <div className="sail-fields sail-check" role="status">
        <div>
          <p className="note">Peak load</p>
          <strong className={'value ' + (firstCargo !== null ? 'negative' : '')}>{fmt(peak)} LT</strong>
          <Gauge max={capacity} value={peak} problem={firstCargo !== null}/>
          {firstCargo !== null ?
            <button className="negative" onClick={() => jump(firstCargo)}>
              {firstCargo === 0 ? 'Departure' : 'Stop ' + firstCargo} {firstCargo && legs[firstCargo - 1].shortage ? 'short' : 'overloaded'}
            </button> :
            <p className="note">{capacity ? fmt(margin) + ' LT spare' : 'Set ship limit'}</p>}
        </div>
        <div>
          <p className="note">Parley left</p>
          <strong className={'value ' + (parley < 0 ? 'negative' : '')}>{fmt(parley)}</strong>
          <Gauge max={plan.parley} value={parley} problem={parley < 0}/>
          {firstParley !== null ?
            <button className="negative" onClick={() => jump(firstParley)}>Short at stop {firstParley}</button> :
            <p className="note">{fmt(plan.parley - parley)} spent</p>}
        </div>
      </div>
      {capacity > 0 && margin < 0 && <p className="negative">Reduce peak cargo by {fmt(-margin)} LT.</p>}
      {shortage && <p className="negative">Unload less than or equal to cargo on board. Later totals are provisional.</p>}
      <details className="sail-totals">
        <summary>
          <span className="row"><Clock3 size={16}/> {minutes ? duration(minutes) : 'Sailing time'}{missingMinutes > 0 && (minutes ? ' (partial)' : ' pending')}</span>
          <strong className={net !== null && net < 0 ? 'negative' : 'gold'}>{net === null ? 'Set net silver' : fmt(net) + ' net silver'}</strong>
          <ChevronDown size={16}/>
        </summary>
        <div className="sail-fields">
          <Amount label="Total proceeds" optional value={plan.proceeds ?? null} placeholder="Silver" set={proceeds => edit({ proceeds })}/>
          <Amount label="Goods + expenses" optional value={plan.expenses ?? null} placeholder="Silver" set={expenses => edit({ expenses })}/>
        </div>
        <p className="note">Enter both totals for the voyage. Use 0 for no cost. Set sailing minutes at each stop.</p>
      </details>
    </aside>
    <section className="panel sail-stops">
      <div className="between">
        <h2>Island itinerary</h2>
        {empty ? <button className="btn primary" onClick={() => jump(1)}>Set first stop</button> :
          <button className="btn primary" disabled={stops.length >= 50} onClick={() => {
          edit({ stops: [...stops, stop] });
          select(stops.length);
          remove(null);
          focusStop(stops.length, 'input');
        }}><Plus size={16}/>Add stop</button>}
      </div>
      <p className="note">Unload before loading. Each row shows cargo, parley and elapsed time.</p>
      <p role="status" className="note">{announcement}</p>
      <ol>
        {stops.map((s, i) => {
          const leg = legs[i];
          const update = (patch: Partial<typeof stop>) => edit({ stops: replace(stops, i, { ...s, ...patch }) });
          const expanded = open === i;
          const heavy = capacity > 0 && leg.over > 0;
          const issue = !!leg.shortage || heavy || leg.parley < 0;
          return <li id={'leg-' + i} key={i} className={(expanded ? 'sail-active' : '') + (issue ? ' sail-issue' : '')}>
            <div className="sail-row">
              <button className="sail-select" aria-expanded={expanded} onClick={() => select(expanded ? null : i)}>
                <span className={'sail-number ' + (issue ? 'negative' : '')}>{i + 1}</span>
                <span>{s.name.trim() || 'Island or port'}</span>
                {expanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
              </button>
              <button className="icon-btn sail-earlier" aria-label={'Move stop ' + (i + 1) + ' earlier'} disabled={!i}
                onClick={() => move(i, i - 1)}><ArrowUp size={18}/></button>
              <button className="icon-btn sail-later" aria-label={'Move stop ' + (i + 1) + ' later'} disabled={i === stops.length - 1}
                onClick={() => move(i, i + 1)}><ArrowDown size={18}/></button>
              <button className="icon-btn" aria-label={'Remove stop ' + (i + 1)} disabled={stops.length === 1}
                onClick={() => remove(i)}><Trash2 size={16}/></button>
            </div>
            {confirm === i && <div className="row">
              Remove {name(i)}?
              <button className="btn small" onClick={() => drop(i)}>Remove</button>
              <button className="btn small" onClick={() => { remove(null); focusStop(i, '.sail-select'); }}>Cancel</button>
            </div>}
            {expanded && <div className="sail-editor">
              <p className="note">From {i ? name(i - 1) : origin.trim() || 'port'} with {fmt(leg.inbound)} LT</p>
              <div className="sail-fields">
                <label className="field">Destination<input value={s.name} maxLength={60} placeholder="Island or port"
                  onChange={e => update({ name: e.target.value })}/></label>
                <Amount label="Sail (min)" max={10080} value={s.minutes || null} placeholder="Minutes" set={minutes => update({ minutes })}/>
                <Amount label="Unload (LT)" decimal max={1e6} value={s.unload} set={unload => update({ unload })}/>
                <Amount label="Load (LT)" decimal max={1e6} value={s.load} set={load => update({ load })}/>
                <Amount label="Parley spent" max={1e8} value={s.parley} set={parley => update({ parley })}/>
              </div>
            </div>}
            <div className="sail-summary">
              <div className={heavy || leg.shortage ? 'negative' : ''}>
                {fmt(leg.cargo)} LT
                <Gauge value={leg.cargo} max={capacity} problem={heavy || !!leg.shortage}/>
              </div>
              <div className={leg.parley < 0 ? 'negative' : ''}>
                {fmt(leg.parley)} parley left
                <Gauge value={leg.parley} max={plan.parley} problem={leg.parley < 0}/>
              </div>
              <span className="note">{leg.minutes ? duration(leg.minutes) : 'Time pending'}</span>
            </div>
            {leg.shortage > 0 && <p className="negative">Short by {fmt(leg.shortage)} LT before loading.</p>}
            {heavy && <p className="negative">Overloaded by {fmt(leg.over)} LT after loading.</p>}
            {leg.parley < 0 && <p className="negative">Need {fmt(-leg.parley)} more parley.</p>}
          </li>;
        })}
      </ol>
      <p className="note">Times follow each stop when moved. Check your path, items and slots in game.</p>
    </section>
  </div>;
}
