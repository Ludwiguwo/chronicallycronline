import { useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { readStored, useStored } from '../lib/storage';
import { agentPatch } from '../gear/catalog';
import { sources } from '../gear/equipment';
import { startingPlan } from './model';
import { limits, validPlan, validTarget, type Target } from './validation';
import { evaluate, example, origin, resolveTarget, targetFromLink, targetLink, type Selection } from './target';
import { Art, Input, number, silver } from './shared';
import { EquipmentPicker } from './EquipmentPicker';
import { Budget } from './Budget';
import { Odds } from './Odds';
import Crons from './Crons';

type Patch = (p: Partial<Target>) => void;

function Hyperboost({ plan, patch }: { plan: Target; patch: Patch }) {
  return <div className="enh-note enh-spend">
    <strong>HYPERBOOST / Slumbering Origin</strong>
    {plan.level === 3 ? <>
      <label className="field">Distorted Black Stone of Origin
        <select value={plan.stone ? 'use' : String(plan.heat ?? 0)}
          onChange={e => patch(e.target.value === 'use' ? { stone: 1, heat: undefined } :
            { stone: undefined, heat: Number(e.target.value) })}>
          <option value="0">Keep stones</option>
          <option value="use">Use one to guarantee III</option>
          <option value="1">Heat one for 1,000 Crons</option>
          <option value="2">Heat both for 2,000 Crons</option>
        </select>
      </label>
      <p className="note">Cliff gives two after Emma Bartali's Journal. Choose only unused stones.
        {!!plan.heat && ' Heating reduces the purchase quantity only. Leave those Crons out of owned inventory.'}</p>
    </> : <>
      <Input label="Silent Crystals of Origin to use first" max={limits.crystals} value={plan.crystals ?? 0}
        set={crystals => patch({ crystals, off: 0 })}/>
      <p className="note">Each protects one III to IV attempt without guaranteeing success. Then use Crons. Quests I to IV award four each, with the next quest opening Thursday at 00:00. No resale value included.</p>
    </>}
    <div className="between">
      <a className="text-link" href="#/tasks?period=weekly&q=HYPERBOOST">Check weekly tasks</a>
      <a href={origin} className="text-link" target="_blank" rel="noreferrer">Dec 17 Asia update</a>
    </div>
  </div>;
}

type Projection = ReturnType<typeof evaluate>;
function Evidence({ selection, projection }: { selection: Selection; projection: Projection }) {
  const { item, tier, family } = selection;
  const { gain, stacked, protection, result } = projection;
  const proof = family === 'apeiron' || family === 'ekleta'
    ? 'https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438'
    : family === 'edana' || family === 'kharazad' || family === 'sovereign' ? sources[family]
      : 'https://www.blackdesertfoundry.com/enchanting-and-sockets-guide/';
  return <details>
    <summary>Rates and assumptions / PC, Dec 19, 2026</summary>
    <div className="enh-spend">
      {!!tier.chance && <p>Base {tier.chance}%. {stacked && ('Each stack adds 10% of base' +
        (tier.softCap ? ' up to ' + number(tier.softCap) + ' stacks and 2% of base after, capped at 90%.' :
          '. No soft cap listed. Estimates stop above 70%.'))}</p>}
      {stacked && <p>Assuming +{gain} stack{gain === 1 ? '' : 's'} per {protection && 'protected '}failure and one Agris Essence. Enter current stacks including all bonuses. Prior failures are already in your stacks.</p>}
      <p>Attempts are for this step only. Assume recovery to the same starting tier before retrying. {result?.freeAttempts ? 'Silent Crystals are modeled with the same stack gain as Crons. ' : ''}
        Verify your patch in game, especially on console.</p>
      <div className="row">
        <a href={(item.series ?? item.source) + '?level=' + tier.level} className="text-link" target="_blank" rel="noreferrer">{item.series ? 'Family rates' : 'BDO Database'}</a>
        {item.statsSource && <a href={item.statsSource + '&level=' + tier.level} className="text-link" target="_blank" rel="noreferrer">DVG stats &amp; costs</a>}
        {item.series && <>
          <a href={item.source} className="text-link" target="_blank" rel="noreferrer">BDX item</a>
          <a href={agentPatch} className="text-link" target="_blank" rel="noreferrer">Agent update</a>
        </>}
        <a href={proof} className="text-link" target="_blank" rel="noreferrer">Enhancement rules</a>
        <a href="https://www.kr.playblackdesert.com/ko-KR/Wiki?wikiNo=235" className="text-link" target="_blank" rel="noreferrer">Cron protection</a>
      </div>
    </div>
  </details>;
}

function Forecast({ plan, patch, selection, projection, buying }: {
  plan: Target; patch: Patch; selection: Selection; projection: Projection; buying: boolean;
}) {
  const { tier, family } = selection;
  const { fs, gain, stacked, certain, result, odds, nextCrons, protection, fixed, left, loss } =
    projection;
  const pity = plan.pity ?? 0;
  if (!tier.level) return <p className="note">{selection.item.tiers.length > 1 ?
    'Base is the starting item. Choose a higher target level.' : 'This item has no enhancement tiers.'}</p>;
  const counts = [nextCrons, result?.crons ?? 0, result?.maxCrons ?? 0];
  const chance = odds === undefined ? 'Unknown' : odds.toLocaleString('en-US', { maximumFractionDigits: 6 }) + '%';
  return <>
    <div className="enh-total" role="status">
      <div><p className="note">{certain ? (plan.stone || !tier.pity ? 'Guaranteed' : 'Anvil ready') : 'Next chance'}</p>
        <strong className="value positive">{chance}</strong></div>
      <div><p className="note">{certain ? 'Crons needed' : 'Crons next try'}</p>
        <strong className="value gold enh-kpi-inline"><Art file="tools/cron-stone.png" size={24}/> {number(nextCrons)}</strong></div>
    </div>
    {result && !!result.maxCrons && (buying ?
      <div className="switcher enh-amounts" role="group" aria-label="Crons to purchase">
        {['Next try', 'Average', 'Maximum'].map((label, i) =>
          <button key={label} aria-pressed={(plan.purchase ?? 1) === i} onClick={() => patch({ purchase: i })}>
            <span>{label}</span><strong>{silver(counts[i])}</strong>
          </button>)}
      </div> :
      <div className="enh-spend">
        <div className="between"><span>Average / {number(result.protectedAttempts)} paid tries</span><strong className="gold">{silver(result.crons)} Crons</strong></div>
        <div className="between"><span>Maximum to Anvil</span><strong>{number(result.maxCrons)} Crons</strong></div>
      </div>)}
    {certain ? <p>{plan.stone ? 'Guaranteed by the quest stone.' : 'Success still costs the regular material.'}</p> :
      <p className="note">{loss}. {stacked ? '+' + gain + ' stack' + (gain === 1 ? '' : 's') + ' per failure.' :
        fixed ? 'Fixed chance. Stacks have no effect.' : 'Base rate only. Check stacks in game.'}</p>}
    <div className="fields">
      {stacked && <Input label={plan.fs === undefined ? 'Starting FS (example)' : 'Starting FS'}
        max={limits.fs} value={fs} set={fs => patch({ fs })}/>}
      {tier.pity && <Input label={'Agris Essence / ' + number(tier.pity)} max={tier.pity}
        value={pity} set={pity => patch({ pity })}/>}
    </div>
    {!result && <p className="enh-note">Rate or guarantee unavailable at these stacks. Use the manual calculator with your in-game chance.</p>}
    {tier.pity && !plan.stone && <div>
      <progress aria-label="Agris Essence held" max={tier.pity} value={pity}/>
      <div className="between">
        <p className="note">{left ? number(left) + (left === 1 ? ' failure' : ' failures') + ' to guarantee' : 'Guaranteed next try'}</p>
        {!certain && <button className="btn small" disabled={fs + gain > limits.fs}
          onClick={() => patch({ pity: pity + 1, fs: stacked ? fs + gain : undefined,
            crystals: plan.crystals ? plan.crystals - 1 : undefined })}>Record failure</button>}
      </div>
    </div>}
    {!certain && !!tier.crons && <div className="enh-protect">
      <label className="row"><input type="checkbox" checked={protection}
        onChange={e => patch({ off: Number(!e.target.checked), crystals: undefined })}/>
        <Art file="tools/cron-stone.png" size={24}/> Cron protection</label>
      <strong>{number(tier.crons)} per paid try</strong>
    </div>}
    {!certain && !tier.crons && <p className="note">No Cron count listed for this tier. Estimate excludes protection.</p>}
    {stacked && !protection && <details>
      <summary>Adjust unprotected stack gain</summary>
      <Input label="FS gained per failure" value={gain} max={limits.gain} set={gain => patch({ gain })}/>
    </details>}
    {family === 'origin' && (tier.level === 3 || tier.level === 4) &&
      <Hyperboost plan={plan} patch={patch}/>}
  </>;
}

export default function Decisions({ manual, ...props }: ToolProps & { manual: ReactNode }) {
  const { tool, params, region } = props;
  const buying = tool === 'crons';
  const [saved, save] = useStored<Target | undefined>('enhanceTarget.' + region, undefined, validTarget);
  const [legacy] = useStored('enhance.' + region, startingPlan, validPlan);
  const linked = targetFromLink(params, region);
  const invalid = (params.has('equipment') || params.has('level')) && !linked;
  const local = saved && resolveTarget(saved) ? saved : undefined;
  const [plan, change] = useState(linked ?? local ?? example);
  const useManual = !linked && (buying || params.has('gear') || params.has('rate') || params.has('manual') ||
    (!local && readStored('enhance.' + region, undefined, validPlan) !== undefined));
  const select = (next: Target) => {
    change(next);
    save(next);
    window.history.replaceState(window.history.state, '', targetLink(tool, region, next, params));
  };
  const patch: Patch = p => select({ ...plan, ...p });
  const selection = resolveTarget(plan)!;
  const unit = plan.unit ?? legacy.unit;
  const projection = evaluate(plan, selection, unit);
  const { result, nextCrons } = projection;
  const count = result ? [nextCrons, Math.round(result.crons), result.maxCrons][plan.purchase ?? 1] : 0;
  const error = invalid && <p role="alert" className="enh-note">Unavailable equipment, level or region. Showing local inputs.</p>;
  const equipHref = targetLink(tool, region, plan, params);
  const manualHref = buying ? '#/crons' : '#/enhance?manual=1';
  const crossHref = targetLink(buying ? 'enhance' : 'crons', region, plan, params);
  const nav = <nav className="enh-nav" aria-label={buying ? 'Cron calculator mode' : 'Enhancement mode'}>
    <div className="enh-mode-tabs">
      <a href={equipHref} aria-current={!useManual ? 'page' : undefined}>By equipment</a>
      <a href={manualHref} aria-current={useManual ? 'page' : undefined}>{buying ? 'Outfit calculator' : 'Manual calculator'}</a>
    </div>
    <div className="enh-nav-links">
      {buying ? <>
        {!useManual && <a className="btn small" href={crossHref}>Enhancement costs <ArrowRight size={14}/></a>}
        <a className="btn small" href="#/outfits">Find outfits <ArrowRight size={14}/></a>
      </> : <a className="btn small" href="#/gear">Gear planner <ArrowRight size={14}/></a>}
    </div>
  </nav>;
  if (useManual) {
    return <div className="stack enhance">
      {nav}
      {error}
      {buying ? <Crons {...props}/> : manual}
    </div>;
  }
  const panel = <section className="panel stack enh-target">
    <EquipmentPicker selection={selection} pick={select}/>
    {selection.item.series && <p className="note">{selection.item.statsSource
      ? 'DVG lists Wraith Scythe Crons and Agris limits. Chances and stack caps use the matching weapon family.'
      : 'Wraith Scythe stats and rates are family estimates. Check this weapon in game.'}</p>}
    <Forecast plan={plan} patch={patch} selection={selection} projection={projection} buying={buying}/>
    <Evidence selection={selection} projection={projection}/>
  </section>;
  return <div className="stack enhance">
    {nav}
    {error}
    <div className="enh-pair">
      {panel}
      {buying ? (count > 0 ? <Crons {...props} equipment={{ plan, count }}/> :
        <section className="panel stack"><h2>{result ? 'No Crons to buy' : 'No purchase estimate'}</h2>
          <a className="btn small" href={crossHref}>View materials in Enhancement <ArrowRight size={14}/></a></section>) :
        result && <Budget {...props} selection={selection} plan={plan} patch={patch} unit={unit}/>}
    </div>
    {result && result.outcomes.length > 1 && <section className="panel stack">
      <Odds r={result} attempts={plan.tries ?? 5} set={tries => patch({ tries })}/>
    </section>}
  </div>;
}
