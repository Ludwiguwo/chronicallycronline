import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import {
  compareCrons, cronRate, pieces, selection, sets,
  startingCrons, startingPlan, yieldFor, type Extraction,
} from './model';
import { validCrons, validPlan, type Target } from './validation';
import { targetLink } from './target';
import { changeYield, clearQuote, linkedOffer, reviewYield } from './offer';
import { Quote, useRankedSet } from './RankedSet';
import { Art, Goal, Input, number, silver } from './shared';

// Keep the full amount when a short label would round away silver.
const amount = (cost: number) => cost >= 1e9 && cost % 1e6 === 0 ? (cost / 1e9) + 'B' : silver(cost);

function CostRow({ label, count, value, quantity, lowest }: {
  label: string; count: string; value: number | null; quantity: number; lowest: boolean;
}) {
  return <tr className={lowest ? 'best' : undefined}>
    <td>
      <strong>{label}</strong>
      {lowest && <span className="enh-best-tag">Best</span>}
      <span className="note">{count}</span>
    </td>
    <td>{value !== null && quantity > 0 ? number(value / quantity) : '-'}</td>
    <td><strong>{value == null ? 'Over 9 quadrillion' : silver(value)}</strong></td>
  </tr>;
}

export default function Crons(props: ToolProps & { equipment?: { plan: Target; count: number } }) {
  const { region, params, equipment } = props;
  const [saved, save] = useStored('crons.' + region, startingCrons, validCrons);
  const [plan, savePlan] = useStored('enhance.' + region, startingPlan, validPlan);
  const [preview, setPreview] = useState<Extraction | null>(() =>
    params.get('from') === 'gear' ? null : linkedOffer(params, region, saved));
  const inputs = reviewYield(preview ?? saved);
  const p = equipment ? { ...inputs, target: equipment.count } : inputs;
  const pending = p.confirmed === false;
  const patch = (change: Partial<Extraction>) => {
    if (preview || equipment) setPreview({ ...p, ...change });
    else save(prev => ({ ...reviewYield(prev), ...change }));
  };
  const mask = p.mask ?? selection(p.stones);
  const current = sets.find(([, , bits]) => bits === mask);
  const select = (mask: number) => patch(changeYield(p, yieldFor(mask), mask));
  const heated = (equipment?.plan.heat ?? 0) * 1000;
  const suggest = !p.price && !pending && current && p.owned + heated < p.target;
  const { quote, loading, retry } = useRankedSet(region, suggest ? p.stones : undefined);
  const proposal = quote ? { ...p, ...quote } : p;
  const { need, vendorCost, offer } = compareCrons({ ...proposal, owned: p.owned + heated });
  const cost = offer?.best ?? vendorCost;
  const rate = cronRate(proposal);
  const boxes = offer?.boxes ?? 0;
  const loose = offer?.vendorCount ?? need;

  const source = quote ? 'Steady' : preview && params.has('price') ? 'Linked quote' : 'Saved quote';
  const tied = offer && (offer.allOutfits === vendorCost || (offer.full > 0 && offer.mixed === vendorCost));

  const alert = !preview && (params.has('price') || (params.has('target') && params.get('from') !== 'gear')) && <p role="alert" className="negative">
    Invalid quote or different region. Showing local inputs. <a className="text-link" href="#/outfits">Find a new quote</a>
  </p>;

  const decision = <>
    <div className="between">
      <h2>{need ? number(need) + ' Crons to buy' : 'Covered by inventory'}</h2>
      {(preview || quote || equipment) && <span className="note">{quote ? 'Quote preview' : 'Purchase preview'}</span>}
    </div>
    <div className="stack" aria-live="polite" aria-atomic="true">
      {!!heated && <p className="note">Includes {number(heated)} Crons from heating, separate from owned Crons.</p>}
      <div className="enh-purchase">
        <strong>
          {!need ? 'No purchase needed' : boxes > 0
            ? number(boxes) + (boxes === 1 ? ' set' : ' sets') + (loose ? ' + ' + number(loose) + ' vendor Crons' : '')
            : offer ? 'Vendor only' : 'Vendor baseline'}
        </strong>
        <strong className="value gold">{amount(cost)} silver</strong>
      </div>
      {!!offer?.surplus && <p className="note">{number(offer.surplus)} Crons left over</p>}
      {offer && need > 0 && (offer.saved > 0
        ? <p><strong className="positive">Save {amount(offer.saved)}</strong> vs {amount(vendorCost)} at the vendor</p>
        : <p className="note">Whole sets would {tied ? 'cost the same.' : 'cost more.'}</p>)}
    </div>
    {(proposal.name || proposal.id) && <Quote p={proposal} region={region} source={source} boxes={boxes}/>}
    {pending ? <div className="stack">
      <p className="gold">Check the pieces or enter the in-game yield before comparing.</p>
      <div className="enh-actions">
        <button className="btn primary" disabled={!p.stones} onClick={() => patch({ confirmed: true })}>
          Confirm {p.stones ? number(p.stones) + ' Crons' : 'yield'}
        </button>
        {preview && <a className="btn" href="#/crons">Discard</a>}
      </div>
    </div> : !proposal.price && need > 0 && <div className="between">
      <p className="note" role="status">{loading ? 'Checking outfit prices...'
        : (suggest ? 'No matching quote. ' : '') + 'Enter a price to compare.'}</p>
      {suggest && !loading && <button className="btn small" onClick={retry}>Retry</button>}
    </div>}
    {!pending && (quote || preview || equipment) && <div className="enh-actions">
      {quote && <button className="btn primary" onClick={() => patch(quote)}>Use quote</button>}
      {(preview || equipment) && <>
        <a className={quote ? 'btn' : 'btn primary'} href="#/crons" onClick={() => save(p)}>
          {quote ? 'Save target' : 'Save inputs'}
        </a>
        <a className="btn" href="#/crons">Discard</a>
      </>}
    </div>}
    {!pending && <div className="stack enh-section">
      {offer && need > 0 && <div className="scroll enh-routes-table">
        <table className="data-table">
          <thead><tr><th>Route</th><th>Per Cron</th><th>Total</th></tr></thead>
          <tbody>
            {offer.full > 0 && offer.remainder > 0 &&
              <CostRow label="Outfits + vendor" count={number(offer.full) + ' sets + ' + number(offer.remainder) + ' loose'}
                value={offer.mixed} quantity={need} lowest={boxes > 0 && !!loose}/>}
            <CostRow label="Outfits only" count={number(offer.packs) + ' sets / ' + number(offer.packs * p.stones - need) + ' left over'}
              value={offer.allOutfits} quantity={offer.packs * p.stones} lowest={!loose}/>
            <CostRow label="Vendor only" count={number(need) + ' loose'} value={vendorCost} quantity={need} lowest={!boxes}/>
          </tbody>
        </table>
      </div>}
      <div className="enh-spend">
        <div className="between"><span>Break-even outfit price</span><strong>{silver(p.vendor * p.stones)}</strong></div>
      </div>
      <div className="enh-actions">
        <a className="btn primary" href={equipment ? targetLink('enhance', region, { ...equipment.plan, unit: rate }, params)
          : `#/enhance?rate=${rate}&region=${region}`} onClick={() => {
          if (preview || quote || equipment) save(proposal);
          if (!equipment) savePlan(prev => ({ ...prev, unit: rate }));
        }}>Use {number(rate)} per Cron <ArrowRight size={15}/></a>
        <Goal region={region} amount={cost} target={equipment?.plan}/>
      </div>
      <p className="note">{(preview || quote || equipment) && 'Applying the rate saves this preview. '}
        {!equipment && plan.preset + ' / '}{!equipment && (plan.protected === false || !plan.stones)
          ? 'Protection is off. This rate applies when enabled.'
          : 'Enhancement uses the lower rounded replacement rate.'}
        The goal buys whole sets and vendor stones after inventory.</p>
    </div>}
  </>;

  const extraction = <>
    <div className="between">
      <h2>Outfit extraction</h2>
      <span className="note">{region.toUpperCase()}</span>
    </div>
    <div className="fields">
      {equipment ? <label className="field">Target Crons<output className="value">{number(p.target)}</output></label> :
        <Input label="Target Crons" value={p.target} min={1} max={1e8} set={target => patch({ target })}/>}
      <Input label="Owned Crons" value={p.owned} max={1e8} set={owned => patch({ owned })}/>
      <Input label="Silver per outfit" value={p.price} max={50e9} hint={quote ? 'Override quote' : 'Enter a quote'}
        set={price => patch({ ...clearQuote, price, confirmed: pending ? false : undefined })}/>
      <Input label="Crons per outfit" value={p.stones} min={1} max={100_000} hint="Enter yield"
        set={stones => patch(changeYield(p, stones))}/>
    </div>
    <div className="enh-choices">
      {sets.map(([label, icon, bits]) =>
        <button type="button" key={label} aria-pressed={bits === mask} onClick={() => select(bits)}>
          <Art file={icon}/><strong>{label}</strong><span>{yieldFor(bits)}</span>
        </button>)}
    </div>
    <div className="enh-convert">
      <div className="enh-pieces">
        {pieces.map(([label, id, n], i) => {
          const next = (mask ?? 0) ^ (1 << i);
          return <button key={id} aria-pressed={!!((mask ?? 0) & (1 << i))} disabled={!next}
            onClick={() => select(next)}>
            <Art file={id} size={30}/><span>{label}</span><span>{n}</span>
          </button>;
        })}
      </div>
      <div className="row">
        <ArrowRight size={16}/><Art file="tools/cron-stone.png" size={32}/>
        <div><strong className="value gold">{p.stones ? number(p.stones) : '?'}</strong><p className="note">Crons</p></div>
      </div>
    </div>
    <details>
      <summary>Vendor rate and extraction notes</summary>
      <div className="stack">
        <Input label="Vendor silver per Cron" value={p.vendor} min={1} max={50_000_000} set={vendor => patch({ vendor })}/>
        <p className="note">Set estimates assume your class gets all selected pieces. Check the in-game yield before extraction consumes them.</p>
      </div>
    </details>
  </>;

  if (equipment) {
    return <section className="panel stack">
      {alert}
      {decision}
      <div className="stack enh-section">{extraction}</div>
    </section>;
  }

  return <div className="stack enhance">
    {alert}
    <div className="enh-pair">
      <section className="panel stack">{extraction}</section>
      <section className="panel stack">{decision}</section>
    </div>
  </div>;
}
