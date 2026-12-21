import { bonusPercent } from '../market/tax';
import { useState } from 'react';
import { ArrowRight, ChevronLeft, Copy, Plus, Trash2 } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import { defaults, validBonus } from '../market/validation';
import { recipes, type Recipe } from './catalog';
import { blank, planFor, empty, estimate, initial, materials } from './model';
import { maxPrice, validBook } from './validation';
import { display, ItemName, Metric, NumberField, PriceField, PriceStatus, useQuotes, type BookProps } from './shared';
import { RecipeList } from './RecipeList';
import Imperial from './Imperial';
import './craft.css';

function CostComparison({ cost, buy }: { cost: number | null; buy: number | null }) {
  const scale = Math.max(cost ?? 0, buy ?? 0, 1);
  return <div className="cost-compare">
    {[{ label: 'Make this batch', amount: cost }, { label: 'Buy finished goods', amount: buy }].map(({ label, amount }) =>
      <div key={label}>
        <Metric label={label} value={amount}/>
        {cost !== null && buy !== null && <div aria-hidden className="cost-track">
          <span style={{ width: (100 * amount! / scale) + '%' }}/>
        </div>}
      </div>)}
  </div>;
}

function Batch({ book, save, recipe, region }: BookProps & { recipe?: Recipe; region: RegionCode }) {
  const ids = recipe ? [recipe, ...recipe.ingredients].map(i => i.id).filter(Boolean).join(',') : '';
  const prices = useQuotes(region, ids);
  const [product, ...items] = recipe ? materials(recipe, book, prices.quotes)
    : [{ name: 'custom', ...(book.items.custom ?? empty), source: 'Manual' }];
  const stock = recipe?.id ? prices.stock.get(recipe.id) : undefined;
  const [bonus, setBonus] = useStored('market.bonus', defaults, validBonus);
  const [editingPrice, setEditingPrice] = useState(!recipe);
  const [copy, setCopy] = useState('');
  const key = String(recipe?.id ?? 'custom');
  const plan = planFor(book, recipe);
  const change = (field: keyof typeof plan, value: number | null) =>
    save({ ...book, plans: { ...book.plans, [key]: { ...plan, [field]: value ?? 0 } } });
  const custom = book.custom;
  const rows = recipe ? recipe.ingredients.map((ing, i) => ({ ...items[i], units: ing.units })) : custom.rows;
  const total = estimate(plan, rows, product.price, bonusPercent(bonus));
  const shopping = total.rows.filter(row => row.buy).map(row => row.buy + ' x ' + row.name).join('\n');
  const valid = plan.batches > 0 && total.output > 0 && rows.every(row => row.name.trim() && row.units > 0);
  const customRows = (rows: typeof custom.rows) => save({ ...book, custom: { ...custom, rows } });
  const taxLink = '#/tax?' + new URLSearchParams({
    region, name: recipe?.name ?? custom.name, quantity: String(total.output),
    ...(recipe?.id ? { id: String(recipe.id) } : {}),
    price: product.price === null ? '' : String(product.price),
    batchCost: total.cost === null ? '' : String(total.cost),
  });
  return <div className="recipe-plan stack">
    <div className="recipe-bar">
      <div className="row recipe-bar-main">
        <a className="btn small ghost" href="#/recipes"><ChevronLeft size={15}/>Recipes</a>
        <span className="craft-divider" aria-hidden="true"/>
        {recipe ? <ItemName item={recipe}/> : <h2>Custom recipe</h2>}
        {recipe && <span className="craft-badge">{recipe.method}</span>}
      </div>
      {recipe && <PriceStatus region={region} prices={prices}/>}
    </div>
    <div className="recipe-work">
      <div className="recipe-sidebar stack">
        <section className="panel stack craft-totals">
          <div className="between">
            <h2>Estimated return</h2>
            {valid && <strong className="gold">{display(total.output)} units</strong>}
          </div>
          {valid ? <>
            <div className="craft-hero" aria-live="polite">
              <div className="craft-profit"><Metric label="Profit after tax" value={total.profit} color/></div>
              <CostComparison cost={total.cost} buy={total.result?.gross ?? null}/>
            </div>
            {stock !== undefined && stock < total.output &&
              <p className="gold craft-alert">Only {display(stock)} finished units in market stock.</p>}
            <div className="craft-breakdown">
              <Metric label="Shopping cost" value={total.shopping}/>
              <Metric label={'Net sale' + (total.result ? ' (' + total.result.percentKept + '%)' : '')} value={total.result?.received ?? null}/>
            </div>
            <details className="craft-details">
              <summary>Cost per unit and savings</summary>
              <div className="craft-breakdown">
                <Metric label="Cost per unit, rounded up" value={total.unit}/>
                <Metric label="Savings from crafting" value={total.savings} color/>
              </div>
            </details>
            {recipe?.box && <a className="btn primary" href={'#/imperial?id=' + recipe.id + '&plan=1'}>Compare imperial delivery <ArrowRight size={16}/></a>}
          </> : <p className="gold">Enter at least one batch and one whole output in total, with a name and quantity for each ingredient.</p>}
        </section>
        <section className="panel stack recipe-input">
          <div className="between">
            <h2>Batch scale</h2>
            <div className="row recipe-presets">
              {[1, 10, 100, 1000].map(n => <button key={n} className={'btn small ' + (plan.batches === n ? 'active' : '')}
                onClick={() => change('batches', n)}>x{display(n)}</button>)}
            </div>
          </div>
          {!recipe && <label className="field">Product name<input maxLength={60} value={custom.name}
            onChange={e => save({ ...book, custom: { ...custom, name: e.target.value } })}/></label>}
          <div className="fields">
            <NumberField title="Batches" value={plan.batches} max={100000} set={v => change('batches', v)}/>
            <NumberField title="Yield per batch" value={plan.yield} decimal max={100} set={v => change('yield', v)}/>
          </div>
          {recipe && <p className="note">
            <a className="text-link" href={recipe.skill === 'Processing'
              ? 'https://grumpygreen.cricket/bdo-processing-guide-t2/'
              : 'https://bdolifespot.com/en/' + recipe.skill.toLowerCase() + '/'}>Reference yield</a>
            {' '}{recipe.referenceYield}/batch. Rare procs excluded.
            {plan.yield !== recipe.referenceYield &&
              <> <button className="text-link" onClick={() => change('yield', recipe.referenceYield)}>Use reference</button></>}
          </p>}
          <details className="craft-details" open={editingPrice} onToggle={e => setEditingPrice(e.currentTarget.open)}>
            <summary className="gold">Output price {display(product.price)} · Extra costs {display(plan.costs)}</summary>
            <div className="fields">
              <PriceField book={book} save={save} item={product}/>
              <NumberField title="Other costs (total)" value={plan.costs} max={1e12} set={v => change('costs', v)}/>
              {recipe && <NumberField title="Finished units owned" value={product.owned} set={v =>
                save({ ...book, items: { ...book.items, [product.name]: { price: book.items[product.name]?.price ?? null, owned:v ?? 0 } } })}/>}
            </div>
            <p className="note">Output rounds down to whole units. Owned output is separate from this plan.</p>
          </details>
          <div className="between craft-tax-bar">
            <label className="row"><input type="checkbox" checked={bonus.valuePack}
              onChange={e => setBonus({ ...bonus, valuePack: e.target.checked })}/> Value Pack</label>
            <a className="text-link" href={taxLink}>Check sale tax</a>
          </div>
        </section>
      </div>
      <section className="panel stack recipe-shop">
        <div className="between">
          <div>
            <h2>Ingredients</h2>
            <p className="note">Owned stock reduces shopping only · shared across region</p>
          </div>
          <button className="btn small" disabled={!valid || !shopping} onClick={async () => {
            try { await navigator.clipboard.writeText(shopping); setCopy('Copied'); setTimeout(() => setCopy(''), 2400); }
            catch { setCopy('Clipboard unavailable'); }
          }}><Copy size={15}/>{copy || 'Copy shopping list'}</button>
        </div>
        {copy === 'Clipboard unavailable' && <textarea aria-label="Shopping list" readOnly value={shopping} onFocus={e => e.currentTarget.select()}/>}
        <div className="recipe-shop-list">
          {recipe && <div className="craft-row craft-row-head" aria-hidden="true">
            <span>Ingredient</span><span>Owned</span><span>Unit price</span><span>Need / Buy</span>
          </div>}
          {total.rows.map((row, i) => {
            const patch = (update: Partial<typeof row>) => customRows(custom.rows.map((r, j) => i === j ? { ...r, ...update } : r));
            return <div key={i} className={'craft-row' + (recipe ? '' : ' craft-custom')}>
              {recipe ? <div><ItemName item={items[i]}/><div className="note">{row.units} per batch</div></div> :
                <label className="field">Ingredient {i + 1}<input value={row.name} maxLength={60} onChange={e => patch({ name: e.target.value })}/></label>}
              {!recipe && <NumberField title="Per batch" max={50} value={row.units} set={v => patch({ units: v ?? 0 })}/>}
              <NumberField title="Owned" value={row.owned} set={v => recipe
                ? save({ ...book, items: { ...book.items, [row.name]: { ...(book.items[row.name] ?? empty), owned: v ?? 0 } } })
                : patch({ owned: v ?? 0 })}/>
              {recipe ? <PriceField book={book} save={save} item={items[i]}/> :
                <NumberField title="Unit silver" max={maxPrice} value={row.price} set={price => patch({ price })} hint="Set price"/>}
              <div className="recipe-buy"><div className="note">Need {display(row.need)}</div>
                <strong className={row.buy ? 'gold' : 'positive'}>{row.buy ? 'Buy ' + display(row.buy) : 'In stock'}</strong>
                {row.buy > 0 && <span className="note">{row.price === null ? 'Set price' : display(row.buy * row.price) + ' silver'}</span>}</div>
              {!recipe && <button className="icon-btn" aria-label={'Remove ingredient ' + (i + 1)}
                disabled={rows.length === 1} onClick={() => customRows(custom.rows.filter((_, j) => i !== j))}><Trash2 size={16}/></button>}
            </div>;
          })}
        </div>
        {!recipe && <button className="btn" disabled={rows.length >= 12}
          onClick={() => customRows([...custom.rows, blank()])}><Plus size={16}/> Add ingredient</button>}
      </section>
    </div>
    {recipe?.id && <p className="note">Regular ingredients · PC reference, Dec 2026. <a className="text-link"
      href={'https://bdoatlas.com/item/' + recipe.id + '/' + recipe.name.toLowerCase().replaceAll(' ', '-') + '/'}>View source</a></p>}
  </div>;
}

export default function Craft(props: ToolProps) {
  const {region, params} = props;
  const [book, save] = useStored('craft.' + region, initial, validBook);
  if (props.tool === 'imperial') return <Imperial {...props}/>;
  const id = params.get('id');
  const recipe = recipes.find(r => String(r.id) === id);
  return <div className="craft-page">
    {recipe || id === 'custom' ? <Batch region={region} recipe={recipe} book={book} save={save}/> :
      <RecipeList region={region} params={params} book={book}/>}
  </div>;
}
