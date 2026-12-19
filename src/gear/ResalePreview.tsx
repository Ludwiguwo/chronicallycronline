import { useState } from 'react';
import { useStored } from '../lib/storage';
import { bonusPercent, sale } from '../market/tax';
import { defaults, validBonus } from '../market/validation';
import type { RegionCode } from '../../shared/types';
import { financing, type saleOptions } from './financing';
import { empty, slots, type Build } from './model';
import { title } from './PieceEditor';
import { priceFor, usePrices, type Prices } from './prices';

function silver(value: string) {
  const amount = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(amount) ? amount : null;
}

function amount(value: number) {
  return value.toLocaleString() + ' silver';
}

export default function ResalePreview({ draft, options, purchase, budget, region, prices }: {
  draft: Build; options: ReturnType<typeof saleOptions>; purchase: number; budget: number;
  region: RegionCode; prices: Prices;
}) {
  const [disclosed, disclose] = useState(false);
  const [included, include] = useState<number[]>([]);
  const [gross, setGross] = useState<Partial<Record<number, string>>>({});
  const [fees, setFees] = useState('0');
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const resale = options.map(option => ({
    ...option,
    quote: priceFor(draft.pieces[option.slot], empty, prices, region),
  }));
  const quotes = usePrices(region, disclosed ? resale.filter(item => !item.quote).map(item => item.id) : []);
  const rows = resale.map(({ slot, quote }) => {
    const piece = draft.pieces[slot];
    const suggested = quote ?? priceFor(piece, empty, quotes.prices, region);
    const value = gross[slot] ?? (suggested ? String(suggested.quoted.cost) : '');
    return { slot, item: title(piece), value, gross: silver(value), included: included.includes(slot) };
  });
  const selected = rows.filter(row => row.included);
  const validSales = selected.every(row => row.gross !== null && row.gross > 0);
  const sales = selected.map(row => ({ slot: row.slot, gross: row.gross ?? 0 }));
  const fee = silver(fees);
  const bonusRate = bonusPercent(bonus);
  const takeHome = sale(0, 1, 0, 0, bonusRate)?.percentKept;
  const totals = fee === null || !selected.length ? null : financing(purchase, options, validSales ? sales : [], fee, bonusRate);
  const purchaseShortfall = Math.max(0, purchase - budget);
  const upfrontShortfall = totals && Math.max(0, totals.upfront - budget);

  return <details className="gear-resale" onToggle={event => {
    if (event.currentTarget.open) disclose(true);
  }}>
    <summary>Estimate resale</summary>
    <p className="note">Select the items you plan to sell. Prices start at the regional base price when available. Proceeds use your Market tax bonuses.</p>
    <div className="gear-sale-layout">
      <div className="stack gear-sale-controls">
        {rows.map(row => <div className="gear-sale-item" key={row.slot}>
          <label className="gear-reward">
            <input type="checkbox" checked={row.included} onChange={event => {
              const checked = event.target.checked;
              include(checked ? [...included, row.slot] : included.filter(slot => slot !== row.slot));
              if (!checked && included.length === 1) setFees('0');
            }}/>
            <span>Sell {slots[row.slot].label} &middot; {row.item}</span>
          </label>
          {row.included && <label className="field">Gross sale price (silver)
            <input type="text" inputMode="numeric" value={row.value}
              aria-label={'Gross sale price (silver) for ' + slots[row.slot].label}
              aria-invalid={row.gross === null || row.gross === 0}
              onChange={event => setGross({ ...gross, [row.slot]: event.target.value })}/>
          </label>}
        </div>)}
        {!!selected.length && <label className="field">Total extraction fees (silver)
          <input type="text" inputMode="numeric" value={fees} aria-invalid={fee === null}
            onChange={event => setFees(event.target.value)}/>
        </label>}
        {fee === null && <p className="note">Enter whole silver for extraction fees (0 if none).</p>}
        {!validSales && <p className="note">Enter a positive whole-silver price for each selected item.</p>}
      </div>
      {!!selected.length && <div className="stack gear-sale-receipt">
        <dl className="gear-sale-totals">
          <dt>Full plan purchase total</dt><dd>{amount(purchase)}</dd>
          <dt>Purchase-only budget</dt><dd>{purchaseShortfall ? amount(purchaseShortfall) + ' short' : 'Within budget'}</dd>
          {totals && <>
            <dt>Upfront with fees</dt><dd>{amount(totals.upfront)}</dd>
            <dt>Upfront budget with fees</dt><dd>{upfrontShortfall ? amount(upfrontShortfall) + ' short' : 'Within budget'}</dd>
            {validSales && <>
              <dt>After-tax proceeds{takeHome !== undefined && ' (' + takeHome + '% kept)'}</dt><dd>{amount(totals.proceeds)}</dd>
              <dt className="gear-sale-net">{totals.netCost < 0 ? 'Surplus after resale' : 'Net cost after resale'}</dt>
              <dd className="gear-sale-net">{amount(Math.abs(totals.netCost))}</dd>
            </>}
          </>}
        </dl>
        {fee !== null && !totals && <p className="note">These amounts exceed the supported total. Check the prices and fees.</p>}
        <p className="note">The full plan includes unchanged draft costs. Apply &amp; fund uses that purchase total.</p>
      </div>}
    </div>
  </details>;
}
