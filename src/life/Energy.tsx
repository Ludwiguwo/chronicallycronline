import { useEffect, useState } from 'react';
import { ArrowUpRight, BedSingle, Moon, Play, SlidersHorizontal, Square, Sun, Zap } from 'lucide-react';
import { useStored } from '../lib/storage';
import { Amount, duration, fmt, type Props } from './controls';
import { LifeIcon } from './LifeIcon';
import { energy, recovery } from './model';
import { validEnergy } from './validation';
import './life.css';

const modes = [
  { label: 'Active', gain: 1, interval: 3, icon: Sun },
  { label: 'Offline', gain: 1, interval: 60, icon: Moon },
  { label: 'Crafted bed', gain: 2, interval: 3, icon: BedSingle },
  { label: 'Pearl bed', gain: 3, interval: 3, icon: BedSingle },
];
const potions = [
  { id: 586, amount: 10, name: 'Small' },
  { id: 587, amount: 20, name: 'Medium' },
  { id: 588, amount: 30, name: 'Large' },
  { id: 589, amount: 50, name: 'Extra Large' },
];

function Timing({ label, ms, now }: { label: string; ms: number; now: number }) {
  const local = new Date(now + ms).toLocaleString(undefined,
    { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return <div>
    <p>{label}</p>
    <strong className={ms ? 'value gold' : 'value positive'}>{ms ? duration(Math.ceil(ms / 60000)) : 'Ready'}</strong>
    <p className="note">{ms ? local : 'Now'}</p>
  </div>;
}

export function Energy({ region }: Props) {
  const [plan, save] = useStored('energy.' + region, recovery, validEnergy);
  const { current, maximum, gain, interval, target, potion, start } = plan;
  const mode = modes.find(m => m.gain === gain && m.interval === interval);
  const dose = potions.find(p => p.amount === potion);
  const [custom, changeMode] = useState(!mode);
  const [now, update] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => update(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const result = energy(plan, now);
  const edit = (patch: Partial<typeof recovery>) => save({ ...plan, ...patch });
  const nextTick = Math.ceil((interval * 60000 - Math.max(now - start, 0) % (interval * 60000)) / 1000);
  const problem = !maximum ? 'Enter your maximum energy to see recovery times.' :
    current > maximum ? 'Starting energy exceeds your maximum.' :
    target > maximum ? 'Lower your target to fit your maximum.' : 'Use a positive gain and interval.';
  const running = !!start;
  const goal = target || maximum;
  function startOrCancel() {
    const time = Date.now();
    update(time);
    if (!start) edit({ start: time });
    else {
      const elapsed = energy({ ...plan, target: 0 }, time);
      edit({ start: 0, current: elapsed?.amount ?? current, potion: 0 });
    }
  }

  return <div className="energy-plan">
    <section className="panel stack">
      {running ? <div className="between">
        <h2 className="row"><Zap size={18} className="gold"/>Estimated energy</h2>
        <span className="note">{result?.fullMs ? 'Recovering' : result ? 'Full' : 'Check timer'}</span>
      </div> : <div className="energy-inputs">
        <Amount label="Current" max={10000} value={current} set={current => edit({ current })}/>
        <Amount label="Maximum" max={10000} value={maximum || null} placeholder="Max" set={maximum => edit({ maximum })}/>
        <Amount label="Target" max={10000} value={target || null} placeholder="Full" set={target => edit({ target })}/>
      </div>}
      <div className="energy-gauge">
        <div className="between">
          <strong className="row value"><Zap size={21} className="gold"/>{fmt(result?.amount ?? current)} / {maximum ? fmt(maximum) : '?'}</strong>
          {result && <span className={goal <= result.amount ? 'positive' : 'gold'} role="status">
            {goal <= result.amount ? 'Target reached' : fmt(goal - result.amount) + ' to target'}
          </span>}
        </div>
        <div className="energy-bar">
          <progress aria-label="Estimated energy" max={maximum || 1} value={result?.amount ?? 0}/>
          {result && <span style={{ left: 100 * goal / maximum + '%' }}/>}
        </div>
        {result ? <div className="between energy-times">
          <Timing label={'Target ' + fmt(goal)} ms={result.targetMs} now={now}/>
          <Timing label={'Full ' + fmt(maximum)} ms={result.fullMs} now={now}/>
        </div> : <p className={maximum ? 'negative' : 'note'} role="status">{problem}</p>}
      </div>
      {running && !!result?.fullMs && <p className="between energy-next">
        <span>Next +{fmt(Math.min(gain, maximum - result.amount))} energy</span>
        <strong>{Math.floor(nextTick / 60)}m {String(nextTick % 60).padStart(2, '0')}s</strong>
      </p>}
      {result && result.wasted > 0 && <p className="negative">{fmt(result.wasted)} potion energy exceeds your maximum.</p>}
      <button className={running ? 'btn' : 'btn primary'} disabled={!running && !result?.fullMs}
        onClick={startOrCancel}>{running ? <><Square size={16}/> Cancel timer</> : <><Play size={16}/> Start timer</>}</button>
      {running && <p className="note">Cancel to keep the current estimate and change the recovery rate.</p>}
    </section>
    <section className="panel stack">
      {running ? <>
        <h2>Recovery timer</h2>
        <p>Started at {fmt(current)} energy / {mode?.label || 'Custom'} +{fmt(gain)} every {fmt(interval)} min</p>
        {dose && <p className="row"><LifeIcon id={dose.id}/>Energy Potion ({dose.name}) +{dose.amount} at start</p>}
        <Amount label="Target" max={10000} value={target || null} placeholder="Full" set={target => edit({ target })}/>
      </> : <>
        <div className="between">
          <h2>Recovery rate</h2>
          <button className="btn small" aria-pressed={custom} onClick={() => changeMode(true)}><SlidersHorizontal size={15}/>Custom</button>
        </div>
        <div className="energy-modes">
          {modes.map(m => {
            const estimate = energy({ ...plan, gain: m.gain, interval: m.interval }, now);
            return <button key={m.label} aria-pressed={!custom && mode === m} onClick={() => {
              changeMode(false);
              edit({ gain: m.gain, interval: m.interval });
            }}>
              <span className="row"><m.icon size={16}/>{m.label}</span>
              <span className="note">+{m.gain} / {m.interval} min</span>
              {estimate && <strong>{estimate.targetMs ? duration(estimate.targetMs / 60000) : 'Ready'}</strong>}
            </button>;
          })}
        </div>
        {custom && <div className="fields energy-custom">
          <Amount label="Energy per tick" max={10000} value={gain} set={gain => edit({ gain })}/>
          <Amount label="Minutes per tick" max={1440} value={interval} set={interval => edit({ interval })}/>
        </div>}
        <div className="between energy-section">
          <h2>Energy Potion at start</h2>
          {dose && <a className="btn small" href={'#/market?id=' + dose.id + '&sid=0'}>Market <ArrowUpRight size={14}/></a>}
        </div>
        <div className="energy-doses">
          <button aria-pressed={!dose} onClick={() => edit({ potion: 0 })}>None</button>
          {potions.map(p => <button key={p.id} aria-pressed={potion === p.amount}
            aria-label={p.name + ' Energy Potion +' + p.amount} onClick={() => edit({ potion: p.amount })}>
            <LifeIcon id={p.id} size={32}/>+{p.amount}
          </button>)}
        </div>
      </>}
      <p className="note">Local time. Assumes complete ticks at a constant rate. {' '}
        <a className="text-link" href="https://www.blackdesertfoundry.com/energy-guide/">BDO Foundry</a></p>
    </section>
  </div>;
}
