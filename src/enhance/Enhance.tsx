import { useState } from 'react';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import { formatSilver } from '../lib/format';
import { compareCrons, cronRate, forecast, presets, startingCrons, startingPlan } from './model';
import { validCrons, validPlan } from './validation';
import { reviewYield } from './offer';
import { Art, Goal, Input, Preview, number, percent, silver } from './shared';
import Caphras from './Caphras';
import Crons from './Crons';
import './enhance.css';

const items = [
  ['Blackstar weapon', 'tools/715001.png'],
  ['Sovereign weapon', 'gear/new_step_1_item_1.webp'],
  ['Kharazad necklace', 'gear/11697.png'],
  ['Custom', null],
] as const;

function Probabilities({ outcomes, attempts }: {
  outcomes: ReturnType<typeof forecast>['outcomes']; attempts: number;
}) {
  const count = outcomes.length;
  if (count < 2) return null;
  const gap = count <= 60 ? 0.12 : 0;
  return <div className="enh-chart" aria-hidden="true">
    <div><span>100%</span><span>50%</span><span>0%</span></div>
    <svg viewBox={`0 0 ${count} 100`} preserveAspectRatio="none">
      {[0, 50, 100].map(y => <line key={y} x2={count} y1={y} y2={y} stroke="var(--border-2)" />)}
      {outcomes.map(({ step, cumulative }) =>
        <rect key={step} x={step - 1 + gap / 2} width={1 - gap}
          y={100 * (1 - cumulative)} height={100 * cumulative}
          fill={step <= attempts ? 'var(--accent)' : 'var(--ink-3)'}>
          <title>Try {step}: {percent(cumulative)} cumulative</title>
        </rect>)}
    </svg>
    <div className="between"><span>Try 1</span><span>Try {count}</span></div>
  </div>;
}

function Plan({ region, params }: ToolProps) {
  const [saved, save] = useStored('enhance.' + region, startingPlan, validPlan);
  const [preview, setPreview] = useState(() => {
    const preset = params.get('gear');
    if (!preset || !Object.hasOwn(presets, preset) || params.get('region') !== region) return null;
    if (preset === saved.preset) return saved;
    const [cap, stones] = presets[preset];
    return { ...startingPlan, unit: saved.unit, preset, cap, stones };
  });
  const plan = preview ?? saved;
  const [savedCrons] = useStored('crons.' + region, startingCrons, validCrons);
  const crons = reviewYield(savedCrons);
  const [confirmed, setConfirmed] = useState(false);
  const patch = (change: Partial<typeof plan>) => {
    setConfirmed(false);
    if (preview) setPreview({ ...preview, ...change });
    else save(prev => ({ ...prev, ...change }));
  };
  const [item, tier] = plan.preset.split(' / ');
  const pick = (preset: string) => {
    if (preset === plan.preset) return;
    if (preset === 'Custom') return patch({ preset });
    const [cap, stones] = presets[preset];
    patch({ preset, cap, stones, accrued: 0 });
  };
  const applied = params.get('region') === region && params.get('rate') === String(plan.unit);
  const r = forecast(plan);
  const maxSteps = r.outcomes.length;
  const quantile = (p: number) => r.outcomes.find(row => row.cumulative >= p)!.step;
  const next = r.outcomes[0];
  const protect = plan.protected !== false && !!plan.stones;
  const omitted = [
    !plan.materials && 'materials', maxSteps > 1 && !plan.repair && 'recovery',
    !!r.maxCrons && !plan.unit && 'Cron price',
  ].filter(Boolean);
  const illustrative = plan.chance === startingPlan.chance;
  const one = plan.materials + (r.maxCrons ? plan.unit * plan.stones : 0);
  const purchase = compareCrons(crons);
  const currentStep = Math.min(plan.attempts, maxSteps);

  return <div className="stack enhance">
    {preview ? <Preview title={plan.preset} back="#/enhance" accept={() => save(plan)}/> :
      params.has('gear') && <p role="alert">This gear target is unavailable for this region. Showing your saved plan.</p>}
    {applied && <div className="enh-preview" role="status">
      <strong>Using {silver(plan.unit)} silver per Cron</strong>
      {crons.confirmed !== false && cronRate(crons) === plan.unit && <p>{crons.name || (crons.price ? 'Outfit' : 'Vendor')} / {number(crons.target)} target / {silver(purchase.offer?.best ?? purchase.vendorCost)} silver to buy after inventory.</p>}
      <div className="between">
        <p className="note">{plan.preset} / {protect ? 'Replacement cost per stone consumed.' : 'Protection is off.'}</p>
        <button className="btn small" onClick={() => document.getElementById('enh-budget')?.focus()}>Silver budget</button>
      </div>
    </div>}
    <div className="enh-pair">
      <section className="panel stack">
        <div className="enh-choices">
          {items.map(([name, file]) => {
            const desired = name + ' / ' + tier;
            return <button key={name} aria-pressed={name === item}
              onClick={() => pick(name === 'Custom' ? name : Object.hasOwn(presets, desired) ? desired : name + ' / PEN')}>
              {file ? <Art file={file}/> : <SlidersHorizontal size={34} aria-hidden/>}
              <strong>{name}</strong>
            </button>;
          })}
        </div>
        {item !== 'Custom' && <div className="enh-tiers" role="group" aria-label="Target level">
          {Object.keys(presets).filter(name => name.startsWith(item + ' / ')).map(name =>
            <button type="button" className={'btn small' + (plan.preset === name ? ' active' : '')}
              key={name} aria-pressed={plan.preset === name} onClick={() => pick(name)}>{name.split(' / ')[1]}</button>)}
        </div>}
        <div className="enh-total">
          <div><span className="note">{next.guaranteed ? 'Anvil ready' : illustrative ? 'Example chance' : 'Next chance'}</span>
            <p className="value positive">{percent(next.probability)}</p></div>
          <div><span className="note">Next try / silver</span>
            <p className="value gold" title={silver(one)}>{formatSilver(one)}</p>
          </div>
        </div>
        <div className="enh-spend">
          <div className="between"><strong>Expected silver</strong><strong className="gold">{silver(r.total)}</strong></div>
          <div className="between"><span>Guaranteed by try {maxSteps}</span><strong>{silver(r.worst)}</strong></div>
          {!!omitted.length && <span className="note">Excluded at zero / {omitted.join(', ')}</span>}
        </div>
        <div>
          <div className="between">
            <h2>Ancient Anvil</h2><strong>{plan.accrued} / {plan.cap} essence</strong>
          </div>
          <progress aria-label="Pity progress" max={plan.cap} value={plan.accrued}/>
          <div className="between">
            <span className="note">{plan.cap - plan.accrued} {plan.cap - plan.accrued === 1 ? 'failure' : 'failures'} to pity</span>
            <button type="button" className="btn small" disabled={next.probability === 1}
              onClick={() => patch({ accrued: plan.accrued + 1, chance: Math.min(100, plan.chance + plan.gain) })}>
              Record failure
            </button>
          </div>
        </div>
        <div className="fields">
          <Input label="Success chance (%)" value={plan.chance} decimal max={100} set={chance => patch({ chance })}/>
          <Input label="Agris Essence held" value={plan.accrued} max={plan.cap} set={accrued => patch({ accrued })}/>
        </div>
        <p className="note">Use the chance shown in game. 4.2% is an example. Changing tiers resets held essence.</p>
        <div className="between enh-protect">
          <label className="row">
            <input type="checkbox" checked={protect} disabled={!plan.stones}
              onChange={e => patch({ protected: e.target.checked })}/>
            <Art file="tools/cron-stone.png" size={30}/> Cron protection
          </label>
          <strong>{!plan.stones ? 'Set Crons below' : !protect ? 'Off' : !r.maxCrons ? 'Guaranteed' : number(plan.stones) + ' per try'}</strong>
        </div>
        <div className="fields">
          <Input label="Materials per try" value={plan.materials} max={1e12} set={materials => patch({ materials })}/>
          <Input label="Recovery per fail" value={plan.repair} max={1e12} set={repair => patch({ repair })}/>
        </div>
        <details open={item === 'Custom' || !plan.unit}>
          <summary>Adjust Crons, essence and chance gain</summary>
          <div className="fields">
            <Input label="Crons per attempt" value={plan.stones} max={100_000}
              set={stones => patch({ stones, preset: 'Custom', protected: !!stones })}/>
            <Input label="Silver per Cron" value={plan.unit} max={50_000_000} set={unit => patch({ unit })}/>
            <Input label="Essence required" value={plan.cap} min={Math.max(1, plan.accrued)} max={1000}
              set={cap => patch({ cap, preset: 'Custom' })}/>
            <Input label="Gain per fail (pp)" value={plan.gain} decimal max={100} set={gain => patch({ gain })}/>
          </div>
          <p className="note">Changing counts creates a custom plan. Gain adds percentage points per failure up to 100%, without stack soft caps. Include repairs and regrades in recovery.</p>
        </details>
      </section>
      <section className="panel stack">
        <div className="between">
          <h2 tabIndex={-1} id="enh-budget">Silver budget</h2>
          <a className="text-link" href="#/gear">Gear planner</a>
        </div>
        {omitted.length > 0 && <div className="enh-note">
          <strong>Missing costs</strong> / {omitted.join(', ')}.
          {r.total > 0 && <label className="row">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> Use partial cost for my goal
          </label>}
        </div>}
        <div className="row">
          {(!omitted.length || confirmed) && <Goal region={region} amount={r.total} primary/>}
          {!!r.maxCrons && <a className="btn small" href={'#/crons?target=' + r.maxCrons + '&region=' + region}>
            Compare Cron sources <ArrowRight size={14}/></a>}
        </div>
        <details>
          <summary>Expected costs and assumptions</summary>
          <dl className="enh-results">
            <div><dt>Materials</dt><dd>{silver(r.supplies)}</dd></div>
            <div><dt>Protection ({number(r.crons)} Crons)</dt><dd>{silver(r.protection)}</dd></div>
            <div><dt>Recovery</dt><dd>{silver(r.restoration)}</dd></div>
            <div><dt>Next try</dt><dd>{silver(one)}</dd></div>
          </dl>
          <p className="note">Totals cover all attempts until success at your rates. A guaranteed try costs materials only. The goal uses expected spending.</p>
        </details>
        <div className="between">
          <h2>Success by try {currentStep}</h2>
          <strong className="value gold">{percent(r.within)}</strong>
        </div>
        <Probabilities outcomes={r.outcomes} attempts={plan.attempts}/>
        <div className="enh-slider">
          <Input label="Planned attempts" value={plan.attempts} min={1} max={1001} set={attempts => patch({ attempts })}/>
          <input type="range" min={1} max={maxSteps} step={1} disabled={maxSteps === 1} aria-label="Cumulative odds by attempt"
            value={currentStep} onChange={e => patch({ attempts: Number(e.target.value) })}/>
        </div>
        <dl className="enh-results">
          <div><dt>Expected attempts</dt><dd>{number(r.expected)}</dd></div>
          <div><dt>Tries for 50% / 90%</dt><dd>{quantile(.5)} / {quantile(.9)}</dd></div>
          <div><dt>Chance of reaching Anvil</dt><dd>{percent(r.anvil)}</dd></div>
        </dl>
        <details>
          <summary>Attempt probabilities</summary>
          <div className="scroll enh-odds">
            <table className="data-table">
              <thead><tr><th>Try</th><th>Chance</th><th>By this try</th></tr></thead>
              <tbody>{r.outcomes.map(row =>
                <tr key={row.step} className={row.step === currentStep ? 'gold' : undefined}><td>{row.step}{row.guaranteed && ' (Anvil)'}</td>
                  <td>{percent(row.probability)}</td><td>{percent(row.cumulative)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
    <p className="note">PC presets from <a className="text-link" href="https://bdodb.wiki/items/blackstar-amulet?level=20" target="_blank" rel="noreferrer">BDO Database</a>, Dec 2026. Verify regional values in game.</p>
  </div>;
}

export default function Enhance(props: ToolProps) {
  if (props.tool === 'crons') return <Crons {...props}/>;
  if (props.tool === 'caphras') return <Caphras {...props}/>;
  return <Plan {...props}/>;
}
