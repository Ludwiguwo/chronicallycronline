import type { BuffPreview } from './buffPreview';
import { dropBonus, dropDefaults, type DropSetup } from './dropBuffs';
import { adjustment, type Forecast } from './forecast';
import { LootIcon } from './LootIcon';
import { vendorItems } from './lootImport';
import { shortSilver } from './receipt';
import { SPOTS } from './spots';
import type { Supply } from './supplyTypes';
import './buff-effects.css';

type Props = {
  preview?: BuffPreview;
  opening: DropSetup;
  setup: DropSetup;
  zone?: string;
  edania: boolean;
  supplies?: Supply[];
  region: string;
};

function delta(current: number, opening: number, unit: 'trash' | 'silver') {
  const change = current - opening;
  return <span className={change > 0 ? 'positive' : change < 0 ? 'negative' : undefined}>
    {change > 0 && '+'}{unit === 'silver' ? shortSilver(change) : change.toLocaleString()} {unit}
  </span>;
}

function noYield({ poolStatus, forecast }: BuffPreview) {
  if (poolStatus === 'loading') return 'Checking community runs for this region...';
  if (poolStatus === 'unavailable') return 'Community runs are unavailable. Retry from Grind spots.';
  if (forecast.source === 'Community') return 'No complete group of five runs here yet.';
  if (forecast.source === 'My runs') return 'No matching runs. Log time, buffs and a positive trash count here to estimate your yield.';
  return 'No reference yield for this spot. Try My runs if you have recorded a session here.';
}

const effect = { rate: 'Chance', amount: 'Amount', fixed: 'Fixed', unknown: 'Unscaled' };

function basis(f: Forecast) {
  const hours = f.hours == null ? '' : ' / ' + (f.hours < .01 ? '<0.01' : f.hours.toLocaleString(undefined, { maximumFractionDigits: 2 })) + 'h';
  if (f.source === 'Reference') return f.hours == null ? 'Reference' : 'Reference / Garmoth Average' + hours;
  return f.source + (f.samples ? ' / ' + f.samples + (f.samples === 1 ? ' run' : ' runs') : '') + hours;
}

function ProjectedLoot({ preview, opening, setup }: { preview: BuffPreview; opening: DropSetup; setup: DropSetup }) {
  const { forecast: f, spot, priceLabel } = preview;
  const changed = setup.manualRate !== opening.manualRate || setup.manualAmount !== opening.manualAmount ||
    (Object.keys(dropDefaults) as (keyof DropSetup)[]).some(key => setup[key] !== opening[key]);
  const before = changed ? preview.forecastFor(opening) : f;
  // The forecast already ranks every item by its unrounded silver contribution.
  const top = f.rows.filter(row => row.silver !== null && row.count !== null).slice(0, 3);
  return <>
    <div className="buff-estimate">
      <h3>{spot.name}</h3>
      {f.pace && <p>Your pace / {f.pace.trash.toLocaleString()} trash/h at +{f.pace.amount}% amount</p>}
      <div role="status" aria-atomic="true">
        <div className="buff-hourly">
          <span>Trash/h<strong>{f.trash?.toLocaleString() ?? 'Unknown'}</strong></span>
          <span>Est. silver/h<strong>{f.total?.toLocaleString() ?? 'Unknown'}</strong></span>
        </div>
        {f.trash === null ? <p>{noYield(preview)}</p> : <>
          <p>{f.total === null ? 'Missing trash price. No subtotal available.' : 'Valued loot only, after tax and before supply costs'}</p>
          {before.trash !== null && <div className="buff-change">
            {changed ? <>
              vs initial buffs {delta(f.trash, before.trash, 'trash')}
              {f.total !== null && before.total !== null && delta(f.total, before.total, 'silver')}
            </> : 'No change from initial buffs'}
          </div>}
        </>}
      </div>
    </div>
    {f.trash !== null && <table className="buff-breakdown">
      <thead><tr><th>Top drops</th><th>Count/h</th><th>Silver/h</th></tr></thead>
      <tbody>
        <tr>
          <th scope="row">{vendorItems[spot.id] || 'Primary trash'}
            <small>Amount{spot.price ? ' / ' + spot.price.toLocaleString() + ' NPC' : ''}</small>
          </th>
          <td>{f.trash.toLocaleString()}</td>
          <td>{spot.price ? shortSilver(f.trash * spot.price) : 'Unpriced'}</td>
        </tr>
        {top.map(row => <tr key={row.id + '-' + row.sid}>
          <th scope="row"><div className="buff-item">
            <span aria-hidden><LootIcon id={row.id} size={28}/></span>
            <span>{row.name}<small>{effect[row.rate]}{row.samples != null &&
              ' / ' + row.samples + (row.samples === 1 ? ' run' : ' runs')}</small></span>
          </div></th>
          <td>{row.count && row.count < .0001 ? '<0.0001' : row.count?.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
          <td>{shortSilver(Math.round(row.silver!))}</td>
        </tr>)}
      </tbody>
    </table>}
    <div className="buff-basis">
      {f.trash !== null && !!(f.unknown || f.unpriced) &&
        <p>Excluded {f.unknown} unknown yields and {f.unpriced} unpriced drops.</p>}
      <p>{basis(f)}</p>
      {f.source === 'Reference' && f.hours !== null && <p>Assumed baseline +100% rate, +100% trash.</p>}
      <p>Prices / {priceLabel}</p>
    </div>
  </>;
}

function RecordedEffects({ opening, setup, supplies, zone, edania, region }: Props) {
  const spot = SPOTS.find(s => s.name === zone);
  const before = dropBonus(opening, edania);
  const now = dropBonus(setup, edania, supplies);
  const camp = supplies?.find(line => line.key === 'luck-' + now.camp);
  const server = region.startsWith('console_') ? 'Console ' + region.slice(8).toUpperCase() : 'PC ' + region.toUpperCase();
  return <>
    <h3>{zone || (supplies ? 'Session buffs' : 'All grind spots')} <small>/ {server}</small></h3>
    <p>{supplies ? 'Recorded counts stay unchanged. These factors apply to estimates only.' :
      'Open a zone in Grind spots to see estimated trash and silver per hour.'}</p>
    <table className="buff-breakdown">
      <thead><tr><th>Effect</th><th>Before</th><th>Now</th></tr></thead>
      <tbody>
        <tr>
          <th scope="row">{spot && vendorItems[spot.id] || 'Eligible trash'}<small>Amount</small></th>
          <td>{adjustment('amount', before)}x</td><td>{adjustment('amount', now)}x</td>
        </tr>
        <tr>
          <th scope="row">Chance drops</th>
          <td>{adjustment('rate', before).toLocaleString()}x</td><td>{adjustment('rate', now).toLocaleString()}x</td>
        </tr>
      </tbody>
    </table>
    <p className="buff-basis">Fixed rewards stay unchanged.</p>
    {supplies && <div className="buff-supply" role="status">
      <strong>{camp?.name || 'Tent luck off'}</strong>
      {camp ? <>
        <p>{camp.uses === null ? 'Uses unknown' : camp.uses + (camp.uses === 1 ? ' use' : ' uses')}
          {camp.unit === null ? ' / Unpriced' : camp.unit === 0 ? ' / Free' :
            ' at ' + shortSilver(camp.unit) + ' each' + (camp.uses !== null ? ' / ' + shortSilver(camp.unit * camp.uses) + ' silver' : '')}</p>
        <p>One line in supplies. Choose Free there if you already paid.</p>
      </> : <p>No Luck charge in supplies.</p>}
    </div>}
  </>;
}

export function BuffEffects(props: Props) {
  return <aside className="buff-effects" aria-label="Buff effects">
    {props.preview ? <ProjectedLoot preview={props.preview} opening={props.opening} setup={props.setup}/> : <RecordedEffects {...props}/>}
    {!props.supplies && !!props.setup.camp && <p className="buff-supply">Log with these buffs to include Luck in supplies.</p>}
  </aside>;
}
