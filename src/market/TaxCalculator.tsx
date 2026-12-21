import { useEffect, useState } from 'react';
import { ArrowLeftRight, RefreshCw } from 'lucide-react';
import { ItemIcon } from '../components/ItemIcon';
import { ToolArt } from '../components/ToolArt';
import { useStored } from '../lib/storage';
import type { RegionCode } from '../../shared/types';
import type { MarketDetail, MarketResults } from '../../shared/market';
import { receipt, bonusPercent, compareBid, type TaxMode } from './tax';
import { TaxPicker } from './TaxPicker';
import { FameFields } from './FameFields';
import { useMarket } from './useMarket';
import { listingName } from './listingName';
import { defaults, validBonus } from './validation';

const display = (amount: number | bigint) => amount.toLocaleString('en-US');

function BuyerComparison({ region, id, sid, price, quantity, bonus, mode, apply }: {
  region: RegionCode; id: number; sid: number; price: string; quantity: number;
  bonus: number; mode: TaxMode; apply: (price: string) => void;
}) {
  const [revision, retry] = useState(0);
  const [previous, remember] = useState<{ price: string; bid: string }>();
  const { data, loading, error } = useMarket<MarketDetail>(region, 'id=' + id + '&sid=' + sid, revision);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return null;
  const bid = !loading && !error ? compareBid(data, region, id, sid, quantity, bonus, mode) : undefined;
  const undo = previous && previous.bid === price;
  const empty = data && !data.stale && data.orders && !data.orders.some(o => o.buyers);
  return <section className="tax-bids" aria-label="Buyer comparison" aria-live="polite">
    <div className="between">
      <strong>{loading ? 'Checking bids...' : bid ? 'Compare sale prices' :
        empty ? 'No bids for this listing' : 'No verified bid available'}</strong>
      <button className="btn small ghost" aria-label="Refresh bids" disabled={loading} onClick={() => retry(v => v + 1)}>
        {data && !data.stale ? 'Checked ' + new Date(data.fetchedAt).toLocaleTimeString(undefined, { hour:'numeric', minute:'2-digit' }) : 'Refresh'}
        <RefreshCw size={14}/>
      </button>
    </div>
    {bid && <>
      <table>
        <thead><tr><th>Price</th><th>Silver each</th><th>Net for {display(bid.quantity)}</th></tr></thead>
        <tbody>
          <tr><th scope="row">List at base</th><td>{display(bid.basePrice)}</td><td>{display(bid.baseNet)}</td></tr>
          <tr><th scope="row">Top bid</th><td>{display(bid.price)}</td><td>{display(bid.net)}</td></tr>
        </tbody>
      </table>
      <div className="between">
        <span className={bid.delta < 0 ? 'negative' : bid.delta > 0 ? 'positive' : ''}>
          {bid.delta ? display(Math.abs(bid.delta)) + (bid.delta > 0 ? ' more' : ' less') + ' at the bid' : 'Same net at both prices'}
        </span>
        {!bid.remaining && !undo && String(bid.price) !== price && <button className="btn small" onClick={() => {
          const current = compareBid(data, region, id, sid, quantity, bonus, mode);
          if (!current || current.remaining) { retry(v => v + 1); return; }
          remember({ price, bid: String(current.price) });
          apply(String(current.price));
        }}>Use bid price</button>}
      </div>
      <p className="note">{bid.remaining
        ? <>The top bid covers {display(bid.quantity)} of {display(quantity)}. {display(bid.remaining)} remaining.</>
        : <>Buyers want {display(bid.buyers)} at this price.</>} Orders can change.</p>
    </>}
    {undo && <button className="text-link" onClick={() => { apply(previous.price); remember(undefined); }}>Undo bid price</button>}
  </section>;
}

export default function Tax({ params, region }: { params: URLSearchParams; region: RegionCode }) {
  const [bonus, setBonus] = useStored('market.bonus', defaults, validBonus);
  const [picker, setPicker] = useState(false);
  const key = region + '/' + params;
  const previous = window.history.state?.tax;
  const original = {
    targetMode: params.has('target'), pass: params.get('pass') === '1' && !bonus.ring, treatment: '' as TaxMode | '',
    item: {
      id: Number(params.get('id')), sid: Number(params.get('sid') || 0),
      name: params.get('name')?.slice(0, 280), pearl: params.get('pearl') === '1',
      price: params.get('price') ?? '', at: Number(params.get('at')), stale: params.has('stale'),
    },
    fields: {
      price: params.get('price') ?? '100000000', quantity: params.get('quantity') ?? '1',
      cost: params.get('batchCost') ?? params.get('cost') ?? '', target: params.get('target') ?? '100000000',
    },
  };
  const draft: typeof original = previous?.key === key ? previous : original;
  const [item, setItem] = useState(draft.item);
  const [pass, setPass] = useState(draft.pass);
  const [targetMode, setTargetMode] = useState(draft.targetMode);
  const [treatment, setTreatment] = useState(draft.treatment);
  const [fields, setFields] = useState(draft.fields);
  useEffect(() => {
    try {
      history.replaceState({ ...history.state, tax: { key, item, pass, targetMode, treatment, fields } }, '');
    } catch { /* Still usable without history storage. */ }
  }, [key, item, pass, targetMode, treatment, fields]);
  const { id, sid, name } = item;
  const catalog = useMarket<MarketResults>(region, id > 0 && !item.pearl ? 'q=' + id : null, 0);
  const pearl = item.pearl || catalog.data?.items.some(i => i.id === id && i.mainCategory === 55);
  const mode = treatment || (pearl ? '' : 'standard');
  const basis = params.has('batchCost') ? 'batch' : 'unit';
  const [showCosts] = useState(!!Number(fields.cost));
  const amount = targetMode ? 'target' : 'price';
  const labels = { price: 'Sale price per item', quantity: 'Quantity', cost: basis === 'batch' ? 'Cost for whole batch' : 'Cost per item', target: 'Target net for batch' };
  const totalBonus = mode === 'standard' ? bonusPercent(bonus, pass) : 0;
  const result = mode && receipt(fields[amount], fields.quantity, fields.cost, targetMode, totalBonus, bonus.valuePack, basis, mode);
  const input = (key: keyof typeof fields) =>
    <label className="field">{labels[key]}
      <input type="text" inputMode="numeric" onFocus={e => e.currentTarget.select()} value={fields[key]}
        onChange={e => setFields({ ...fields, [key]: e.target.value.replace(/[, ]/g, '') })} />
    </label>;
  const market = id > 0 ? '#/market?id=' + id + '&sid=' + sid : '#/market';
  return <div className="market-tax">
    <section className="stack">
      <div className="switcher" role="group" aria-label="Calculation">
        <button aria-pressed={!targetMode} onClick={() => setTargetMode(false)}>Sell at a price</button>
        <button aria-pressed={targetMode} onClick={() => setTargetMode(true)}>Reach a target</button>
      </div>
      <div className="between tax-item-bar">
        <div className="tax-item">
          {name && id > 0 ? <ItemIcon id={id} size={40} eager/> : <ToolArt id="market" className="tool-art"/>}
          <strong>{name || 'Standard market sale'}</strong>
        </div>
        <button className={id ? 'btn' : 'btn primary'} onClick={() => setPicker(true)}>{id ? 'Change item' : 'Choose item'}</button>
      </div>
      {picker && <TaxPicker region={region} close={() => setPicker(false)} select={(picked, row, at) => {
        const price = String(row.basePrice);
        const name = row.name + ' (' + listingName(row, picked.mainCategory) + ')';
        const pearl = picked.mainCategory === 55;
        const quote = new URLSearchParams({
          id: String(row.id), sid: String(row.sid), price, name, region, at: String(at),
          quantity: fields.quantity, main: String(picked.mainCategory),
        });
        if (picked.subCategory) quote.set('sub', String(picked.subCategory));
        if (pearl) quote.set('pearl', '1');
        if (pass && !bonus.ring && !pearl) quote.set('pass', '1');
        if (fields.cost || basis === 'batch') quote.set(basis === 'batch' ? 'batchCost' : 'cost', fields.cost);
        // Keep Back pointed at the source listing. A native hash change also
        // updates the shell route when selection started in the manual tool.
        location.replace('#/tax?' + quote);
        setItem({ id: row.id, sid: row.sid, name, price, at, stale: false, pearl });
        setFields({ ...fields, price });
        setTargetMode(false);
        setTreatment('');
        if (pearl) setPass(false);
        setPicker(false);
      }}/>}
      {id > 0 && <div className="between note">
        <a className="text-link" href={market}>{region.toUpperCase()} / View listing</a>
        {!!item.price && <span className={item.stale ? 'negative' : ''}>
          {item.stale ? 'Cached ' : 'Quote '}{display(Number(item.price))}
          {item.at > 0 && ' / ' + new Date(item.at).toLocaleString()}
        </span>}
        {fields.price !== item.price && !!item.price && <button className="btn small" onClick={() => {
          setFields({ ...fields, price:item.price }); setTargetMode(false);
        }}>Restore quote</button>}
      </div>}
      {(pearl || mode !== 'standard') && <label className="field">Pearl sale status
        <select value={mode} onChange={e => setTreatment(e.target.value as TaxMode)}>
          <option value="" disabled>Check tax mark in game</option>
          <option value="exempt">T - Exempt first sale</option>
          <option value="pearl">P - Taxed Pearl item</option>
          {!pearl && <option value="standard">Standard sale</option>}
        </select>
      </label>}
      <div className="tax-fields">{input(amount)}{input('quantity')}</div>
      <div className="row tax-presets">
        {[1, 10, 100, 1000].map(n => <button key={n} className={'btn small ' + (fields.quantity === String(n) ? 'active' : '')}
          onClick={() => setFields({...fields, quantity:String(n)})}>x{display(n)}</button>)}
      </div>
      {mode === 'standard' ? <label className="between tax-vp">
        <span className="row"><input type="checkbox" checked={bonus.valuePack}
          onChange={e => setBonus({ ...bonus, valuePack: e.target.checked })} />Value Pack at collection (+30%)</span>
        {result && <span className="positive">{bonus.valuePack ? 'Adds' : 'Would add'} {display(result.packImpact)}</span>}
      </label> : <p className="note">Check your item's tax mark and ownership. Only an eligible first Pearl sale is exempt. Collection bonuses excluded.</p>}
      {result && <div className="between tax-mobile-total" aria-live="polite">
        <strong>{targetMode ? 'Charge per item' : 'You keep'}</strong>
        <strong className="value">{display(targetMode ? result.targetPrice : result.received)}</strong>
      </div>}
      {id > 0 && mode && !targetMode && <BuyerComparison region={region} id={id} sid={sid}
        quantity={/^\d+$/.test(fields.quantity) ? Number(fields.quantity) : 0} price={fields.price} bonus={totalBonus} mode={mode}
        apply={price => setFields({ ...fields, price })}/>}
      <details className="tax-options" open={showCosts}>
        <summary>{mode === 'standard' ? 'Costs, Family Fame, Ring and Trade Pass' : 'Costs'}</summary>
        <div className="stack">
          {input('cost')}
          {mode === 'standard' && <>
            <label className="row"><input type="checkbox" checked={bonus.ring}
              onChange={e => { setBonus({ ...bonus, ring:e.target.checked }); setPass(false); }}/>
              Rich Merchant's Ring (+5%)</label>
            <label className="row"><input type="checkbox" checked={pass && !bonus.ring} disabled={bonus.ring}
              onChange={e => setPass(e.target.checked)}/>Old Moon Trade Pass (+5%, this sale only)</label>
            <p className="note">Ring and pass cannot stack. Apply the pass at sale. Other bonuses apply across tools.</p>
            <FameFields bonus={bonus} setBonus={setBonus}/>
            {!pearl && <button className="btn" onClick={() => setTreatment('pearl')}>Check a Pearl sale</button>}
          </>}
        </div>
      </details>
    </section>
    <section className="panel stack tax-settlement" aria-live="polite">
      {result ? <>
        <div className="between tax-desktop-total">
          <h2>{targetMode ? 'Charge per item' : 'You keep'}</h2>
          <strong className="value">{display(targetMode ? result.targetPrice : result.received)}</strong>
        </div>
        <div>
          <div className="tax-ratio" aria-hidden="true"><div style={{ width: result.percentKept + '%' }}/></div>
          <div className="between note">
            <span className="positive">{result.percentKept}% kept</span>
            <span>{Number((100 - result.percentKept).toFixed(4))}% tax</span>
          </div>
        </div>
        <div className="between">Gross ({display(Number(fields.quantity))} x {display(result.unit)})<strong>{display(result.gross)}</strong></div>
        <div className="between">{mode === 'exempt' ? 'Exempt sale (0%)' : 'Market and territory (35%)'}<strong className={result.deduction ? 'negative' : ''}>{display(-result.deduction || 0)}</strong></div>
        <div className="between">Collection bonus ({totalBonus}% of base)<strong className={result.bonus ? 'positive' : ''}>{result.bonus > 0 && '+'}{display(result.bonus)}</strong></div>
        <div className="between tax-rule">Net silver<strong>{display(result.received)}</strong></div>
        <div className="between">Tax withheld<strong>{display(result.tax)}</strong></div>
        {result.profit === null || result.breakEven === null
          ? <p className="note">Enter a cost to calculate profit and break-even.</p>
          : <>
            <div className="between">Profit after costs<strong className={result.profit >= 0 ? 'positive' : 'negative'}>{display(result.profit)}</strong></div>
            <div className="between">Break-even per item<strong>{display(result.breakEven)}</strong></div>
          </>}
        <button className="btn" onClick={() => {
          setFields({ ...fields, [targetMode ? 'price' : 'target']: String(targetMode ? result.unit : result.received) });
          setTargetMode(!targetMode);
        }}><ArrowLeftRight size={16}/>Use as {targetMode ? 'sale price' : 'net target'}</button>
      </> : !mode ? <p role="status">Select the Pearl sale status to check proceeds.</p> : <p role="alert" className="negative">Use whole non-negative silver amounts and a quantity of at least one. Keep totals under 9 quadrillion.</p>}
      <p className="note">Estimated net rounds down once per batch. Price limits and market ticks may change the minimum offer. <a className="text-link" href="https://bdoatlas.com/market/tax-calculator/">Tax source</a></p>
    </section>
  </div>;
}
