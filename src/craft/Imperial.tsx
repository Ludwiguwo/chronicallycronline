import { bonusPercent } from '../market/tax';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Search } from 'lucide-react';
import { nextReset } from '../calendar/schedule';
import { ItemIcon } from '../components/ItemIcon';
import { formatSilver } from '../lib/format';
import { useStored } from '../lib/storage';
import type { ToolProps } from '../lib/tools';
import { defaults, validBonus } from '../market/validation';
import { boxComparison, boxRecipes, type BoxComparison } from './boxComparison';
import { grades, type Grade, type Profession } from './catalog';
import { compareDelivery, empty, initial } from './model';
import { display, ItemName, Metric, NumberField, PriceField, PriceStatus, useQuotes, type BookProps } from './shared';
import { validBook } from './validation';
import './imperial.css';

const sortKeys = ['best', 'buy', 'craft', 'ready'] as const;
type Sort = typeof sortKeys[number];
const ranks = Object.keys(grades) as Grade[];
const dayTime = (time: number) => new Date(time).toLocaleString(undefined, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

function Margin({ value, label }: { value: number | null; label: string }) {
  return <strong className={value === null ? 'muted' : value < 0 ? 'negative' : 'positive'} title={display(value)}>
    <span className="sr-only">{label} margin </span>
    {value === null ? 'N/A' : (value > 0 ? '+' : '') + (Math.abs(value) >= 1e6 ? formatSilver(value) : display(value))}
  </strong>;
}

const boxCount = (n: number) => n === 1 ? '1 box' : display(n) + ' boxes';

function Planner({ book, save, row, collection, fromPlan, back }: BookProps & {
  row: BoxComparison; collection: number; fromPlan: boolean; back: string;
}) {
  const { recipe, owned, planned, batch, product, plan } = row;
  const { box } = recipe;
  const [usePlan, setPlan] = useState(fromPlan);
  const packed = usePlan ? planned : owned;
  const available = usePlan ? batch.output : product.owned;
  const shortage = Math.max(0, packed.remaining * box.units - available);
  const comparison = compareDelivery(batch, planned, product.price, collection);
  return <section className="stack imp-detail">
    <div className="imp-detail-bar">
      <div className="row">
        <a className="btn small ghost" href={back}><ArrowLeft size={15}/>All boxes</a>
        <span className="craft-divider" aria-hidden="true"/>
        <ItemName item={recipe}/>
        <span className="craft-badge">{box.grade} · {box.units}/box</span>
      </div>
      <a className="btn small primary" href={'#/recipes?id=' + recipe.id}>Edit recipe <ArrowRight size={15}/></a>
    </div>
    <div className="split">
      <div className="panel stack imp-card">
        <div className="between">
          <h2>Supply & payout</h2>
          <div className="switcher" role="group" aria-label="Estimate supply">
            <button aria-pressed={!usePlan} onClick={() => setPlan(false)}>Owned stock</button>
            <button aria-pressed={usePlan} onClick={() => setPlan(true)}>Recipe plan</button>
          </div>
        </div>
        <div className="imp-fields">
          {usePlan ? <div className="imp-plan-summary">
            <span className="note">{display(plan.batches)} batches × {plan.yield}</span>
            <strong>{display(batch.output)} planned units</strong>
          </div> : <NumberField title="Units owned" value={product.owned}
            set={v => save({ ...book, items: { ...book.items, [recipe.name]: {
              ...(book.items[recipe.name] ?? empty), owned: v ?? 0,
            } } })} />}
          <PriceField item={product} book={book} save={save}/>
        </div>
        <div className="imp-kpi" aria-live="polite">
          <div className="between"><strong>Estimated payout</strong><strong className="gold value">{display(packed.revenue)}</strong></div>
          <p className="imp-kpi-line">{boxCount(packed.boxes)} · {display(packed.consumed)} used · {display(packed.left)} left</p>
          <p className="note">{!packed.remaining ? 'Daily allowance used.' : shortage
            ? display(shortage) + (shortage === 1 ? ' more unit' : ' more units') + ' to fill ' + boxCount(packed.remaining) + '.'
            : 'Enough for the remaining allowance.'}</p>
        </div>
        <p className="note">Estimates leave inventory and actual deliveries unchanged.</p>
      </div>
      <div className="panel stack imp-card">
        <div className="between"><h2>Margin per box</h2><strong className="gold">{display(packed.payout)} payout</strong></div>
        <div className="imp-margin-cards">
          <div className="imp-margin-box">
            <span className="note">Buy finished goods</span>
            <Margin value={row.buy} label="Buy"/>
            <span className={row.short ? 'gold note' : 'note'}>{row.stock === undefined
              ? 'Stock unknown' : display(row.stock) + ' in stock'}
              {row.short && ' · Short'}</span>
          </div>
          <div className="imp-margin-box">
            <span className="note">Craft from ingredients</span>
            <Margin value={row.craft} label="Craft"/>
            <span className="note">Base {display(grades[box.grade])} (+{packed.bonus}% mastery)</span>
          </div>
        </div>
        <div className="imp-breakdown">
          <h3>{usePlan ? 'Pack boxes and sell leftovers' : 'Pack owned stock'}</h3>
          {usePlan && !batch.output ? <p className="gold">Edit the recipe for at least one whole unit.</p> : usePlan ? <>
            <Metric label="Batch production cost" value={batch.cost}/>
            <Metric label="Profit after production costs" value={comparison.profit} color/>
            <Metric label="Difference vs. selling all" value={comparison.advantage} color/>
            <p className="note">Includes market tax on {display(planned.left)} leftover units. Change ingredient costs or yield in the recipe.</p>
            <details className="craft-details">
              <summary>Purchase alternative</summary>
              <div className="craft-breakdown">
                <Metric label="Value of units packed" value={packed.costs}/>
                <Metric label="Margin over purchase cost" value={packed.profit} color/>
              </div>
            </details>
          </> : <>
            <Metric label="Value of units packed" value={packed.costs}/>
            <Metric label="Margin over purchase cost" value={packed.profit} color/>
          </>}
        </div>
      </div>
    </div>
  </section>;
}

export default function Imperial({ region, params }: ToolProps) {
  const [book, save] = useStored('craft.' + region, initial, validBook);
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const collection = bonusPercent(bonus);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  const reset = nextReset('daily', now, region);
  const chosen = boxRecipes.find(r => String(r.id) === params.get('id'));
  const profession = chosen?.skill ?? (params.get('skill') === 'Alchemy' ? 'Alchemy' : 'Cooking');
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [rank, setRank] = useState(ranks.find(r => r === params.get('rank')) ?? 'Guru');
  const [sort, setSort] = useState<Sort>(sortKeys.find(s => s === params.get('sort')) ?? 'best');
  const options = boxRecipes.filter(r => r.skill === profession);
  const ids = options.flatMap(r => [r.id, ...r.ingredients.map(i => i.id)]).filter(Boolean).join(',');
  const prices = useQuotes(region, ids);
  const rows = options.map(r => boxComparison(r, book, prices.quotes, reset, collection, prices.stock.get(r.id)));
  const selected = rows.find(row => row.recipe === chosen);
  const { remaining, daily, delivered } = rows[0].owned;
  const mastery = book.allowance[profession].mastery;
  const change = (level: number, actual: number) => save({
    ...book, allowance: { ...book.allowance, [profession]: { mastery: level, delivered: actual, reset } },
  });
  const result = (row: BoxComparison) => {
    if (sort === 'ready') return row.owned.boxes;
    if (sort === 'buy' && row.short) return -Infinity;
    return row[sort] ?? -Infinity;
  };
  const eligible = rows.filter(({ recipe }) => grades[recipe.box.grade] <= grades[rank] &&
    recipe.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => result(b) - result(a));
  const filters = new URLSearchParams({ skill: profession, rank, sort });
  if (query.trim()) filters.set('q', query.trim());
  const back = '#/imperial?' + filters;

  useEffect(() => {
    if (location.hash.split('?')[0] !== '#/imperial') return;
    const url = new URLSearchParams(location.hash.split('?')[1]);
    if (query.trim()) url.set('q', query.trim());
    else url.delete('q');
    if (rank !== 'Guru') url.set('rank', rank);
    else url.delete('rank');
    if (sort !== 'best') url.set('sort', sort);
    else url.delete('sort');
    history.replaceState(history.state, '', '#/imperial' + (url.size ? '?' + url : ''));
  }, [rank, sort, query]);

  return <div className="stack imp">
    <div className="panel imp-overview">
      <div className="switcher" role="group" aria-label="Profession">
        {(['Cooking', 'Alchemy'] as Profession[]).map(skill =>
          <button key={skill} aria-pressed={skill === profession}
            onClick={() => { location.hash = '/imperial?skill=' + skill; }}>{skill}</button>)}
      </div>
      <div className="imp-config">
        <NumberField title="Total CP" max={1000} value={book.cp} set={v => save({ ...book, cp: v ?? 0 })}/>
        <NumberField title="Mastery" max={3000} value={mastery} set={v => change(v ?? 0, delivered)}/>
        <NumberField title="Delivered today" max={500} value={delivered} set={v => change(mastery, v ?? 0)}/>
      </div>
      <div className="imp-allowance" aria-live="polite">
        <div className="between"><strong>{profession} allowance</strong><strong className="gold">{remaining} / {daily}</strong></div>
        <progress value={remaining} max={daily || 1} aria-label={profession + ' boxes left'}/>
        <p className="note">Resets {dayTime(reset)} local</p>
      </div>
    </div>
    {delivered > daily && <p className="negative" role="alert">Delivered count exceeds the allowance. Check your CP or delivery count.</p>}
    {params.has('id') && !chosen && <p className="note">No supported box for this item. Choose a recipe below.</p>}
    {selected && <PriceStatus region={region} prices={prices}/>}
    {selected && <Planner row={selected} book={book} save={save} collection={collection}
      fromPlan={params.get('plan') === '1'} back={back}/>}
    <div className="imp-toolbar">
      <label className="imp-search"><Search size={15}/>
        <input type="search" aria-label="Search box ingredients" placeholder={profession === 'Cooking' ? 'Find dish' : 'Find elixir'} value={query}
          onChange={e => setQuery(e.target.value)}/>
      </label>
      <select aria-label="Maximum skill rank" value={rank} onChange={e => setRank(e.target.value as Grade)}>
        {ranks.map(r => <option key={r} value={r}>Up to {r}</option>)}
      </select>
      <select aria-label="Order boxes by" value={sort} onChange={e => setSort(e.target.value as Sort)}>
        <option value="best">Best margin</option>
        <option value="buy">Buy margin</option>
        <option value="craft">Craft margin</option>
        <option value="ready">Ready now</option>
      </select>
      {!selected && <PriceStatus region={region} prices={prices}/>}
    </div>
    <div className="imp-list">
      <div className="imp-grid imp-head" aria-hidden="true">
        <span>Box / ingredient</span><span className="imp-gross">Payout</span>
        <span className="imp-stock">Ready now</span><span>Buy margin</span><span>Craft margin</span><span/>
      </div>
      {!eligible.length && <div className="between imp-empty">
        No matching boxes.
        <button className="btn small" onClick={() => { setQuery(''); setRank('Guru'); }}>Clear filters</button>
      </div>}
      {eligible.map(({ recipe, buy, craft, owned, product, short, stock }) =>
        <a key={recipe.id} href={back + '&id=' + recipe.id} className="imp-grid"
          aria-current={chosen === recipe ? 'page' : undefined}>
          <span className="imp-product">
            <ItemIcon id={recipe.id}/>
            <span><strong>{recipe.name}</strong>
              <span className="note">{recipe.box.grade} ×{recipe.box.units}</span></span>
          </span>
          <span className="imp-gross"><span className="imp-mobile">Pays </span>{display(owned.payout)}</span>
          <span className="imp-stock">
            {owned.boxes} <span className="imp-mobile">ready</span>
            <span className="note">{display(product.owned)} owned</span>
          </span>
          <span className="imp-buy">
            <Margin value={buy} label="Buy"/>
            {short && <span className="imp-unavailable">{stock ? 'Only ' + display(stock) : 'Sold out'}</span>}
            {stock === undefined && buy !== null && <span className="note">Stock ?</span>}
          </span>
          <Margin value={craft} label="Craft"/>
          <ChevronRight className="muted" size={16}/>
        </a>)}
    </div>
    <p className="note">Est. margin per box uses saved yield or 2.5/batch. Buy excludes boxes with insufficient stock; Craft rounds unit costs up and excludes rare procs and mastery yield bonuses. N/A means missing price or no output.</p>
    <p className="note">Cooking and Alchemy each allow half your contribution points per day. PC reference, Dec 2026. Check console and event adjustments in game. <a className="text-link" href="https://www.blackdesertfoundry.com/imperial-crafting-delivery-guide/">Box data</a> / <a className="text-link" href="https://bdo-foxtrading.com/en/guide/imperial.html">Payout formula</a></p>
  </div>;
}
