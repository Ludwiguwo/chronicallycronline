import { useState, type ReactNode } from 'react';
import type { RegionCode } from '../../shared/types';
import { Suggestions } from './Suggestions';
import { Plus, Search, Trash2 } from 'lucide-react';
import { ItemIcon } from '../components/ItemIcon';
import { Amount } from './Amount';
import { LootIcon } from './LootIcon';
import { MAX_LINES, MAX_SILVER, type Drop, type Loot } from './model';
import { allDrops, lootNames } from './rates';
import { vendorItems } from './lootImport';
import { useStored } from '../lib/storage';
import { defaults, validBonus } from '../market/validation';
import { bonusPercent, unitProceeds } from './quotes';
import { shortSilver } from './receipt';

export function DropIcon({ drop }: { drop: Pick<Drop, 'item' | 'id'> }) {
  const local = Object.keys(lootNames).find(id => lootNames[Number(id)] === drop.item);
  if (local) return <LootIcon id={Number(local)}/>;
  return drop.id ? <ItemIcon id={drop.id} size={32}/> : null;
}

function SalePrice({ drop, update }: { drop: Drop; update: (change: Partial<Drop>) => void }) {
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const [gross, setGross] = useState(0);
  const net = unitProceeds(gross, bonus);
  return <details className="grind-options grind-sale" onToggle={event => {
    if (!event.currentTarget.open) setGross(0);
  }}>
    <summary>Calculate from sale price</summary>
    <div className="fields">
      <Amount title="Market price each" value={gross} set={setGross}/>
      <div>
        <p className="note">{Number((65 * (1 + bonusPercent(bonus) / 100)).toFixed(2))}% retained</p>
        <button className="btn small" disabled={!net || net * drop.quantity > MAX_SILVER} onClick={event => {
          if (net) update({ unitNet: net });
          event.currentTarget.closest('details')!.open = false;
        }}>Use {net?.toLocaleString() ?? '0'} net each</button>
      </div>
    </div>
  </details>;
}

export function LootFields({ loot, patch, spot, vendorSpot, region, fileAction, supplies }: {
  supplies?: ReactNode; fileAction?: ReactNode; loot: Loot; patch: (change: Partial<Loot>) => void;
  spot?: string; vendorSpot?: string; region?: RegionCode;
}) {
  const trash = vendorItems[vendorSpot ?? spot ?? ''];
  const featured = region && spot ? allDrops(spot) : [];
  function add() {
    patch({ drops: [...loot.drops, { item: '', quantity: 1, unitNet: 0 }] });
  }
  return <>
    <div className="grind-trash">
      <div>
        {trash && <strong>{trash}</strong>}
        <Amount title="Trash count" value={loot.trash} set={trash => patch({ trash })} max={1000000}/>
      </div>
      <div>
        {fileAction}
        <p className="note">
          {loot.price ? loot.price.toLocaleString() + ' each' : 'No vendor price'}
          {loot.trash > 0 && loot.price > 0 && <strong className="grind-trash-total" title={(loot.trash * loot.price).toLocaleString()}> / {shortSilver(loot.trash * loot.price)}</strong>}
        </p>
      </div>
    </div>
    <div className="stack grind-loot">
      <div className="between">
        <h2>Loot</h2>
        <button className="btn small" disabled={loot.drops.length >= MAX_LINES} onClick={add}>
          <Plus size={15}/> Add drop
        </button>
      </div>
      <details className="grind-options" open={!!(loot.extra || loot.costs) || undefined}>
        <summary>Other loot and expenses</summary>
        <div className="fields">
          <Amount title="Other loot (net silver)" value={loot.extra} set={extra => patch({ extra })}/>
          <Amount title="Other expenses (silver)" value={loot.costs} set={costs => patch({ costs })}/>
        </div>
      </details>
      {loot.drops.map((drop, index) => {
        if (featured.some(d => d.id === drop.id && d.name === drop.item && d.sid === (drop.sid ?? 0)) &&
            loot.drops.find(d => d.id === drop.id && d.item === drop.item && (drop.sid ?? 0) === (d.sid ?? 0)) === drop) return null;
        function update(change: Partial<Drop>) {
          patch({ drops: loot.drops.map((item, i) => i === index ? { ...item, ...change, kept: change.unitNet ? false : item.kept } : item) });
        }
        return <div className="grind-drop" key={index}>
          <div className="row"><DropIcon drop={drop}/>
            <label className="field">Item<input maxLength={80} value={drop.item}
              onChange={e => update({ item: e.target.value, id: undefined, sid: undefined })}/></label>
          </div>
          <Amount title="Quantity" max={Math.min(1000000, Math.floor(MAX_SILVER / (drop.unitNet || 1)))}
            value={drop.quantity} set={quantity => update({ quantity })}/>
          <Amount title="Net silver each" max={Math.floor(MAX_SILVER / (drop.quantity || 1))}
            value={drop.unitNet} set={unitNet => update({ unitNet })}/>
          <div className="row">
            <a className="btn" href={drop.id ? '#/market?id=' + drop.id + (drop.sid !== undefined ? '&sid=' + drop.sid : '') :
              '#/market?q=' + encodeURIComponent(drop.item.trim())}><Search size={15}/> Market</a>
            <button className="btn ghost" aria-label={'Remove drop ' + (index + 1)}
              onClick={() => patch({ drops: loot.drops.filter((_, i) => i !== index) })}><Trash2 size={16}/></button>
          </div>
          <SalePrice key={drop.id ?? drop.item} drop={drop} update={update}/>
        </div>;
      })}
      {region && !!featured.length && <Suggestions key={region + ':' + spot} items={featured} region={region} loot={loot} zone={spot!}
        selected={loot.drops} set={drops => patch({ drops })}/>}
      {loot.drops.some(d => d.quantity && !d.unitNet && !d.kept) && <p className="gold">Unpriced drops excluded. Add a price or check the market.</p>}
      {loot.trash > 0 && !loot.price && <p className="gold">Unpriced trash excluded. Enter the vendor price below.</p>}
      <details className="grind-options" open={loot.trash > 0 && !loot.price || undefined}>
        <summary>Notes and vendor price / {loot.price.toLocaleString()} per trash</summary>
        <div className="fields">
          <Amount title="Silver per trash" value={loot.price} set={price => patch({ price })} max={100000000}/>
          <label className="field">Notes<input value={loot.notes} placeholder="Class, Agris used..." maxLength={240}
            onChange={e => patch({ notes: e.target.value })}/></label>
        </div>
      </details>
      <p className="note">Vendor trash is untaxed.{' '}
        <a className="text-link" href="#/tax">Calculate sale proceeds</a></p>
    </div>
    {supplies}
  </>;
}
