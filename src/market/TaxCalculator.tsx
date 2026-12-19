import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { ItemIcon } from '../components/ItemIcon';
import { ToolArt } from '../components/ToolArt';
import { useStored } from '../lib/storage';
import { receipt } from './tax';
import { defaults, validBonus } from './validation';

const display = (amount: number | bigint) => amount.toLocaleString('en-US');

export default function Tax({ params }: { params: URLSearchParams }) {
  const [bonus, setBonus] = useStored('market.bonus', defaults, validBonus);
  const [targetMode, setTargetMode] = useState(params.has('target'));
  const id = Number(params.get('id'));
  const name = params.get('name')?.slice(0, 280);
  const basis = params.has('batchCost') ? 'batch' : 'unit';
  const [fields, setFields] = useState({
    price: params.get('price') ?? '100000000', quantity: params.get('quantity') ?? '1',
    cost: params.get('batchCost') ?? params.get('cost') ?? '0', target: params.get('target') ?? '100000000',
  });
  const [showCosts] = useState(fields.cost !== '' && (bonus.ring || !!bonus.extra || !!Number(fields.cost)));
  const amount = targetMode ? 'target' : 'price';
  const labels = { price: 'Sale price per item', quantity: 'Quantity', cost: basis === 'batch' ? 'Cost for whole batch' : 'Cost per item', target: 'Target net for batch' };
  const totalBonus = (bonus.valuePack ? 30 : 0) + (bonus.ring ? 5 : 0) + bonus.extra;
  const result = receipt(fields[amount], fields.quantity, fields.cost, targetMode, totalBonus, bonus.valuePack, basis);
  const input = (key: keyof typeof fields) =>
    <label className="field">{labels[key]}
      <input type="text" inputMode="numeric" onFocus={e => e.currentTarget.select()} value={fields[key]}
        onChange={e => setFields({ ...fields, [key]: e.target.value.replace(/[, ]/g, '') })} />
    </label>;
  const market = id > 0 ? '#/market?id=' + id + '&sid=' + Number(params.get('sid') || 0) : '#/market';
  return <div className="market-tax">
    <section className="stack">
      <div className="switcher" role="group" aria-label="Calculation">
        <button aria-pressed={!targetMode} onClick={() => setTargetMode(false)}>Sell at a price</button>
        <button aria-pressed={targetMode} onClick={() => setTargetMode(true)}>Reach a target</button>
      </div>
      <div className="between">
        <div className="tax-item">
          {name && id > 0 ? <ItemIcon id={id} eager/> : <ToolArt id="market" className="tool-art"/>}
          <strong>{name || 'Standard market sale'}</strong>
        </div>
        <a className="text-link" href={market}>{id > 0 ? 'View listing' : 'Find a price'}</a>
      </div>
      <div className="tax-fields">{input(amount)}{input('quantity')}</div>
      <div className="row tax-presets">
        {[1, 10, 100, 1000].map(n => <button key={n} className={'btn small ' + (fields.quantity === String(n) ? 'active' : '')}
          onClick={() => setFields({...fields, quantity:String(n)})}>x{display(n)}</button>)}
      </div>
      <label className="between tax-vp">
        <span className="row"><input type="checkbox" checked={bonus.valuePack}
          onChange={e => setBonus({ ...bonus, valuePack: e.target.checked })} />Value Pack (+30%)</span>
        {result && <span className="positive">{bonus.valuePack ? 'Adds' : 'Would add'} {display(result.packImpact)}</span>}
      </label>
      <details className="tax-options" open={showCosts}>
        <summary>{fields.cost === '' ? 'Costs unknown / enter cost' : 'Costs and other bonuses'}</summary>
        <div className="stack">
          {input('cost')}
          <label className="row"><input type="checkbox" checked={bonus.ring}
            onChange={e => setBonus({ ...bonus, ring: e.target.checked })} /> Merchant's Ring or Old Moon Trade Pass (+5%)</label>
          <label className="field">Family Fame or events (%)
            <input type="number" inputMode="decimal" onFocus={e => e.currentTarget.select()} step="0.01" min="0" max="15" value={bonus.extra}
              onChange={e => setBonus({ ...bonus, extra: Math.min(15, Math.max(0, Number(e.target.value))) })} />
          </label>
          <p className="note">Bonuses apply across tools on this device.</p>
        </div>
      </details>
    </section>
    <section className="panel stack tax-settlement" aria-live="polite">
      {result ? <>
        <div className="between">
          <h2>{targetMode ? 'Charge per item' : 'You keep'}</h2>
          <strong className="value gold">{display(targetMode ? result.targetPrice : result.received)}</strong>
        </div>
        <div>
          <div className="tax-ratio" aria-hidden="true"><div style={{ width: result.percentKept + '%' }}/></div>
          <div className="between note">
            <span className="gold">{result.percentKept}% kept</span>
            <span>{Number((100 - result.percentKept).toFixed(4))}% tax</span>
          </div>
        </div>
        <div className="between">Gross ({display(Number(fields.quantity))} x {display(result.unit)})<strong>{display(result.gross)}</strong></div>
        <div className="between">Market and territory (35%)<strong className="negative">-{display(result.deduction)}</strong></div>
        <div className="between">Collection bonus ({totalBonus}% of base)<strong className="positive">+{display(result.bonus)}</strong></div>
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
      </> : <p role="alert" className="negative">Use whole non-negative silver amounts and a quantity of at least one. Keep totals under 9 quadrillion.</p>}
      <p className="note">Standard taxable items only. Excludes Pearl Shop exemptions and price ticks. Net rounds down once per batch. <a className="text-link" href="https://bdoatlas.com/market/tax-calculator/">Tax source</a></p>
    </section>
  </div>;
}
