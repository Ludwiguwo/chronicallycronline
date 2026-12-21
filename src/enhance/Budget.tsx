import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import type { Listing } from '../../shared/market';
import { ItemIcon } from '../components/ItemIcon';
import { formatSilver } from '../lib/format';
import { usePrices } from '../gear/prices';
import { materialsFor, exactPrice, supplyCost } from './materials';
import { evaluate, gearEstimate, targetLink, type Selection } from './target';
import { type Target, limits } from './validation';
import { Art, Goal, Input, number, silver } from './shared';

const compact = (n: number) => n >= 1e12 ? number(n / 1e12) + 'T' : formatSilver(n);
const full = (n: number) => n > Number.MAX_SAFE_INTEGER ? 'Over 9 quadrillion' : silver(n);

function PricingRow({ label, count, id, quote, region }: {
  label: string; count: number; id?: number; quote?: Listing; region: RegionCode;
}) {
  return <div className="enh-parts">
    {id && <ItemIcon id={id} size={28}/>}
    <div>{id ? <a className="text-link" href={'#/market?id=' + id + '&sid=0&region=' + region}>{label}</a> : label} x{count}
      {quote && <p className="note">{number(quote.currentStock)} listed</p>}
    </div>
    <strong>{quote ? silver(quote.basePrice * count) : id ? 'No quote' : 'Manual'}</strong>
  </div>;
}

export function Budget({ selection, plan, patch, unit, region, params }: {
  selection: Selection; plan: Target; patch: (p: Partial<Target>) => void; unit: number; region: RegionCode; params: URLSearchParams;
}) {
  const { item, tier } = selection;
  const [accepted, confirm] = useState('');
  const material = materialsFor(selection);
  const guaranteed = !!plan.stone || tier.chance === 100 || plan.pity === tier.pity;
  const ids = plan.stone ? [] : material.parts.flatMap(p => p.id ? [p.id] : []);
  if (material.wear && !guaranteed) ids.push(44195);
  if (tier.market) ids.push(item.id);
  const market = usePrices(region, ids);
  const { parts, materials, memory, fragments, repair } = supplyCost(material, item.grade, market.prices);
  const purchase = tier.market && exactPrice(market.prices, item.id, item.name, tier.level);
  const supplies = plan.stone ? 0 : plan.materials ?? materials;
  const repairs = plan.repair ?? repair;
  const { result, nextCrons, certain, risk, fixed, baseOnly } = evaluate(plan, selection, unit, supplies, repairs);
  if (!result) return null;
  const next = nextCrons * unit + (supplies ?? 0);
  const omitted = [
    supplies === undefined && 'materials', !certain && repairs === undefined && 'repairs',
    !certain && risk === undefined && 'failure penalty', !certain && !!risk && plan.regrade === undefined && 'recovery',
    !!result.maxCrons && !unit && 'Cron rate',
  ].filter(Boolean);
  const signature = JSON.stringify([plan, omitted, result.total]);
  const partial = omitted.length > 0;
  const estimate = !partial && (certain || fixed || !baseOnly) && gearEstimate(region, plan, params, result.total);
  const link = '#/market?region=' + region + '&id=' + item.id + '&sid=' + tier.level;
  const priced = result.total > 0 || !partial;
  const label = (n: number) => priced ? compact(n) : 'Unknown';
  return <section className="panel stack enh-budget">
    <div className="between">
      <h2>{partial ? 'Partial cost' : 'Estimated cost'}</h2>
      <span className="note">Silver / {region.toUpperCase()}</span>
    </div>
    <div className="enh-total">
      <div><p className="note">Next try</p><p className="value">{!next && supplies === undefined ? 'Unknown' : compact(next)}</p></div>
      <div><p className="note">Average to succeed</p><p className="value gold">{label(result.total)}</p></div>
    </div>
    <div className="enh-spend">
      <div className="between"><span>Maximum / {result.outcomes.length} {result.outcomes.length === 1 ? 'try' : 'tries'}</span><strong>{label(result.worst)}</strong></div>
      <div className="between">
        <span>Buy {tier.label} outright</span>
        {tier.market ? <a className="text-link" href={link}>
          {purchase ? formatSilver(purchase.basePrice) + ' / ' + number(purchase.currentStock) + ' listed'
            : market.pending ? 'Checking...' : 'Check Market'}</a> : <strong>No exact listing</strong>}
      </div>
      {purchase && <span className="note">Enhancing assumes you own {selection.previous.label}. Buying leaves it in your inventory.</span>}
    </div>
    {partial && <div className="enh-note">
      <p>Excluded / {omitted.join(', ')}</p>
      {result.total > 0 && <label className="row">
        <input type="checkbox" checked={accepted === signature} onChange={e => confirm(e.target.checked ? signature : '')}/>
        Use partial cost for my goal
      </label>}
    </div>}
    <div className="enh-actions">
      {!!result.maxCrons && <a className="btn primary" href={targetLink('crons', region, plan, params)}>Compare Cron sources <ArrowRight size={15}/></a>}
      {estimate && <a className="btn" href={estimate}>Compare upgrades in Gear <ArrowRight size={15}/></a>}
      {(!partial || accepted === signature) && <Goal region={region} amount={Math.ceil(result.total)} target={plan} primary={!result.maxCrons}/>}
    </div>
    {partial && <p className="note">Price every cost below to compare this upgrade in Gear.</p>}
    {result.total > 5e13 && <p className="note">This estimate exceeds the 50T silver limit per item in Gear.</p>}
    {plan.stone ? <p className="enh-section">Use one Distorted Black Stone of Origin. No silver value assigned to this reward.</p> :
      <div className="enh-spend enh-section">
        <div className="between"><strong className="enh-spend-label">{parts.length === 1 && parts[0].id && <ItemIcon id={parts[0].id} size={22}/>} {material.label} / try {plan.materials !== undefined && '(manual)'}</strong>
          <strong>{supplies === undefined ? 'Enter cost' : silver(supplies)}</strong></div>
        {!certain && material.wear !== 0 && <div className="between">
          <span className="enh-spend-label">{!!fragments && <ItemIcon id={44195} size={22}/>} {material.wear ? 'Repair ' + material.wear + ' durability' : 'Repairs'} / fail {plan.repair !== undefined && '(manual)'}</span>
          <strong>{repairs === undefined ? 'Enter cost' : silver(repairs)}</strong></div>}
        {!!result.maxCrons && <div className="between"><span className="enh-spend-label"><Art file="tools/cron-stone.png" size={22}/> Per Cron</span><strong>{silver(unit)}</strong></div>}
        {ids.length > 0 && <div className="between">
          <p className="note">{market.pending ? 'Checking market...' : market.at
            ? (market.stale ? 'Stale / ' : '') + 'Arsha base prices / ' + new Date(market.at).toLocaleString()
            : 'Market unavailable'}</p>
          <button className="btn small ghost" disabled={market.pending} onClick={market.retry}>Refresh</button>
        </div>}
      </div>}
    {!plan.stone && <details>
      <summary>Materials, repairs and price overrides</summary>
      <div className="stack">
        <div>
          {parts.map(p => <PricingRow key={p.name} label={p.name} {...p} region={region}/>)}
          {!!fragments && !certain && <PricingRow label="Memory Fragment" id={44195} count={fragments} quote={memory} region={region}/>}
        </div>
        <p className="note">Base prices estimate replacement value. Missing components require a total per try. Use 0 for owned supplies. Repairs assume no Artisan's Memory.</p>
        <div className="fields">
          <Input label="Materials per try" value={supplies ?? 0} max={limits.materials} hint={supplies === undefined ? 'Enter total' : undefined}
            clear={() => patch({ materials: undefined })} set={materials => patch({ materials })}/>
          {!certain && material.wear !== 0 &&
            <Input label="Repairs per fail" value={repairs ?? 0} max={limits.repair} hint={repairs === undefined ? 'Enter total' : undefined}
              clear={() => patch({ repair: undefined })} set={repair => patch({ repair })}/>}
          {!!result.maxCrons && <Input label="Silver per Cron" value={unit} max={limits.unit} set={unit => patch({ unit })}/>}
          {!certain && !!risk && <Input label="Restore lost tier" value={plan.regrade ?? 0} max={limits.regrade}
            hint={plan.regrade === undefined ? 'Per loss' : undefined} clear={() => patch({ regrade: undefined })}
            set={regrade => patch({ regrade })}/>}
        </div>
        {['unit', 'materials', 'repair', 'regrade'].some(k => plan[k as keyof Target] !== undefined) &&
          <button className="btn small" onClick={() => patch({ unit: undefined, materials: undefined, repair: undefined, regrade: undefined })}>
            Clear price overrides</button>}
      </div>
    </details>}
    <details>
      <summary>Exact silver and average quantities</summary>
      <dl className="enh-results">
        <div><dt>Next try</dt><dd>{!next && supplies === undefined ? 'Unknown' : silver(next)}</dd></div>
        <div><dt>Materials / {number(result.expected)} tries</dt><dd>{supplies === undefined ? 'Unknown' : silver(result.supplies)}</dd></div>
        <div><dt>Cron replacement</dt><dd>{silver(result.protection)}</dd></div>
        {!!result.freeAttempts && <div><dt>Silent Crystals used</dt><dd>{number(result.freeAttempts)}</dd></div>}
        <div><dt>Repairs / {number(result.expected - 1)} failures</dt><dd>{!certain && repairs === undefined ? 'Unknown' : silver(result.restoration)}</dd></div>
        {!!risk && !certain && <div><dt>Restore / {number(result.downgrades)} losses</dt><dd>{plan.regrade === undefined ? 'Unknown' : full(result.recovery)}</dd></div>}
        <div><dt>Average, rounded up</dt><dd>{priced ? full(Math.ceil(result.total)) : 'Unknown'}</dd></div>
        <div><dt>Maximum</dt><dd>{priced ? full(result.worst) : 'Unknown'}</dd></div>
      </dl>
      <p className="note">One target tier only. Restore the original item and stack before retrying. No stack purchase, resale credit or cost for free protection. A silver goal uses average consumption. Cron purchases account for inventory and whole sets separately.</p>
    </details>
  </section>;
}
