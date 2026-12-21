import { bonusPercent } from '../market/tax';
import { useEffect, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { ItemIcon } from '../components/ItemIcon';
import { formatSilver } from '../lib/format';
import { useStored } from '../lib/storage';
import { defaults, validBonus } from '../market/validation';
import { recipes, type Skill } from './catalog';
import { planFor, estimate, materials, type Notebook } from './model';
import { display, PriceStatus, useQuotes } from './shared';

export function RecipeList({ book, region, params }: {book: Notebook; region: RegionCode; params: URLSearchParams}) {
  const discipline = params.get('skill');
  const [skill, setSkill] = useState<Skill | 'All'>(discipline === 'Cooking' || discipline === 'Alchemy' || discipline === 'Processing' ? discipline : 'All');
  const [search, setSearch] = useState(params.get('q') || '');
  const [sort, setSort] = useState(params.get('sort') || 'catalog');
  useEffect(() => {
    if (location.hash.split('?')[0] !== '#/recipes') return;
    const filters = new URLSearchParams();
    if (search) filters.set('q', search);
    if (skill !== 'All') filters.set('skill', skill);
    if (sort !== 'catalog') filters.set('sort', sort);
    history.replaceState(history.state, '', '#/recipes' + (filters.size ? '?' + filters : ''));
  }, [skill, search, sort]);
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const collection = bonusPercent(bonus);
  const ids = recipes.flatMap(r => [r, ...r.ingredients]).map(i => i.id).filter(Boolean).join(',');
  const prices = useQuotes(region, ids);
  const term = search.trim().toLowerCase();
  const matches = recipes.filter(r => (skill === 'All' || r.skill === skill)
    && [r.name, r.method, ...r.ingredients.map(i => i.name)].some(t => t.toLowerCase().includes(term)))
    .map(r => {
      const [product, ...items] = materials(r, book, prices.quotes);
      const plan = planFor(book, r);
      const batch = estimate(plan, r.ingredients.map((i, j) => ({...items[j], units:i.units})), product.price, collection);
      return { recipe:r, product, batch, plan };
    });
  if (sort === 'profit') matches.sort((a,b) => (b.batch.profit ?? -Infinity) - (a.batch.profit ?? -Infinity));
  if (sort === 'saved') matches.sort((a,b) => Number(!!book.plans[String(b.recipe.id)]) - Number(!!book.plans[String(a.recipe.id)]));

  return <section className="stack recipe-catalog">
    <div className="craft-nav">
      <div className="switcher" role="group" aria-label="Discipline">
        {(['All','Cooking','Alchemy','Processing'] as const).map(s =>
          <button key={s} aria-pressed={skill === s} onClick={() => setSkill(s)}>{s}</button>)}
      </div>
      <div className="recipe-search">
        <label><Search size={15}/><input aria-label="Find recipe or ingredient" type="search" placeholder="Output or ingredient"
          value={search} onChange={e => setSearch(e.target.value)}/></label>
        <select aria-label="Order recipes" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="catalog">Recipe order</option>
          <option value="profit">Highest profit</option>
          <option value="saved">Saved plans first</option>
        </select>
      </div>
      <div className="row craft-nav-actions">
        <a className="btn small" href="#/recipes?id=custom"><Plus size={15}/> Custom</a>
        <a className="btn small ghost" href={skill === 'Alchemy' ? '#/imperial?skill=Alchemy' : '#/imperial'}>Imperial delivery <ChevronRight size={15}/></a>
      </div>
    </div>
    <div className="between craft-meta">
      <PriceStatus region={region} prices={prices}/>
      <span className="note">{matches.length} recipes · Saved or reference yields</span>
    </div>
    <div className="recipe-lines">
      <div className="recipe-line recipe-head" aria-hidden="true">
        <span>Output</span><span>Ingredients</span><span>Make / Buy</span><span>Net profit</span><span/>
      </div>
      {matches.map(({recipe:r, batch, plan}) => <a key={r.id} className="recipe-line" href={'#/recipes?id=' + r.id}>
        <div className="recipe-name">
          <ItemIcon id={r.id!}/>
          <div><strong>{r.name}</strong><p className="note">{r.method} · {display(batch.output)} units</p></div>
        </div>
        <div className="recipe-icons">
          {r.ingredients.filter(i => i.id).map(i => <span key={i.id} title={i.name + ' x ' + i.units}>
            <ItemIcon id={i.id!} size={26}/><span className="sr-only">{i.name} x {i.units}</span>
          </span>)}
          {r.ingredients.some(i => i.vendor) && <span className="note">+ vendor</span>}
        </div>
        <div className="recipe-compare">
          <span title={'Make: ' + display(batch.cost)}>{formatSilver(batch.cost)}</span>
          <span className="note" title={'Buy: ' + display(batch.result?.gross ?? null)}>Buy {formatSilver(batch.result?.gross)}</span>
        </div>
        <div className="recipe-profit-cell"><strong className={batch.profit === null ? 'muted' : batch.profit < 0 ? 'negative' : 'positive'} title={display(batch.profit)}>
          {batch.profit === null ? 'Unpriced' : (batch.profit > 0 ? '+' : '') + formatSilver(batch.profit)}</strong>
          <p className="note">{display(plan.batches)} {plan.batches === 1 ? 'batch' : 'batches'}</p></div>
        <ChevronRight className="muted" size={16}/>
      </a>)}
      {!matches.length && <div className="between recipe-empty"><span>No matching recipes.</span>
        <button className="btn small" onClick={() => {setSearch(''); setSkill('All');}}>Clear filters</button>
      </div>}
    </div>
    <p className="note">Profit includes ingredient costs and market tax; rare outputs and mastery yield bonuses excluded. Edit your yield inside any recipe.</p>
  </section>;
}
