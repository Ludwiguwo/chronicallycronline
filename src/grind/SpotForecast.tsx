import { useState } from 'react';
import { type Spot, DIRECTORY } from './spots';
import { GARMOTH, benchmark, matchesDrop, spotLoot } from './rates';
import { shortSilver } from './receipt';
import { Amount } from './Amount';
import { vendorItems } from './lootImport';
import { LootIcon } from './LootIcon';
import type { Forecast, Estimate } from './forecast';

const unit = (value: number | null) => value === null ? 'Unknown' : !value ? '0'
  : value < .0001 ? '<0.0001' : Number(value.toPrecision(4)).toLocaleString(undefined, { maximumFractionDigits: 4 });

function rule(d: Estimate) {
  if (d.rate === 'amount') return 'Amount';
  if (d.rate === 'rate') return 'Chance';
  return d.rate === 'fixed' ? 'Fixed' : 'Unscaled';
}

// Buff changes can move a row offscreen. Native dialog focus restoration
// runs during unmount, before React handles focus events again.
function keepTriggerVisible(button: HTMLButtonElement | null) {
  if (!button) return;
  const reveal = () => button.scrollIntoView({ block: 'nearest' });
  button.addEventListener('focus', reveal);
  return () => button.removeEventListener('focus', reveal);
}

export function SpotForecast({ spot, forecast: f, personal, partial, query, link, openBuffs }: {
  spot: Spot; forecast: Forecast; personal?: number | null; partial?: boolean; query: string; link: string;
  openBuffs: () => void;
}) {
  const ref = benchmark(spot.id);
  const reference = spotLoot(spot.id);
  const [trash, setTrash] = useState(0);
  const [search, find] = useState('');
  const [showAll, expand] = useState(false);
  const sorted = f.rows;
  const rows = search.trim() ? sorted.filter(d => matchesDrop(d, search)) : showAll ? sorted : sorted.filter((d, i) => i < 7 || query.trim() && matchesDrop(d, query));
  const hours = f.hours && Number(f.hours.toFixed(2)).toLocaleString();
  return <div className="spot-details stack">
    <div className="between">
      <div>
        <strong>{spot.area}{reference?.species && reference.species !== spot.area && ' / ' + reference.species}</strong>
        <div className="gold">{f.total != null ? f.total.toLocaleString() + ' silver/h in valued loot' : 'No comparable hourly data'}</div>
      </div>
      <div className="row">
        <button type="button" className="btn small" aria-haspopup="dialog" aria-label={'Drop buffs at ' + spot.name}
          ref={keepTriggerVisible} onClick={openBuffs}>Drop buffs</button>
        <a className="btn small" href={'#/gear?spot=' + spot.id}>Plan gear</a>
        <a className="btn small primary" href={link}>Log session</a>
      </div>
    </div>
    {(f.total != null || ref) && <details className="grind-options spot-basis">
      <summary>{f.total != null ?
        <>Basis / {f.samples ? f.region.toUpperCase() + ' runs' : 'Garmoth'} / {hours}h / {f.unknown + f.unpriced} excluded</>
        : 'Separate historical benchmark'}</summary>
    {f.total != null && <div className="note">
      {f.source === 'Reference' && reference ?
        <><a className="text-link" target="_blank" rel="noreferrer" href={reference.source}>Garmoth Average</a>
          {' / '}{hours}h {reference.through ? 'through ' + reference.through : 'in rolling sample'}.
          {' '}Reference +100% rate and +100% amount. </>
        : <>{f.source} / {f.samples} {f.samples === 1 ? 'run' : 'runs'} / {hours}h. Only counted items contribute time. </>}
      Projected at +{f.buffs.rate}% rate and +{f.buffs.amount}% amount.
      {' '}{!!(f.unknown || f.unpriced) && <>Excludes {f.unknown} unknown rates and {f.unpriced} unpriced drops. </>}
      Gear, rounding and rare drops can shift results.
    </div>}
    {f.source === 'Reference' && ref && <p className="note">
      Separate benchmark / <a className="text-link" target="_blank" rel="noreferrer"
        href={ref.hours ? GARMOTH : DIRECTORY + '/' + ref.slug}>{ref.source}</a>
      {' '}{ref.silver.toLocaleString()} silver/h at {ref.trash.toLocaleString()} trash/h
      {ref.hours ? ' over ' + ref.hours.toLocaleString() + 'h' : ''}. Unadjusted.
    </p>}
    </details>}
    {personal != null && <span>Your recorded net {personal.toLocaleString()} silver/h{partial && ' (partial, check saved runs)'}</span>}
    {f.trash == null && !!spot.price && <div className="row">
      <Amount title="Your trash/h" value={trash} set={setTrash} max={1000000}/>
      <strong>{trash ? (trash * spot.price).toLocaleString() : '-'} silver/h from trash only</strong>
    </div>}
    {!!f.rows.length && <>
      <div className="drop-find">
        <input type="search" aria-label="Find a drop at this spot" placeholder={'Find among ' + sorted.length + ' drops'}
          value={search} onChange={event => find(event.target.value)}/>
        {search ? <button className="btn small" onClick={() => find('')}>Clear</button> : sorted.length > 7 &&
          <button className="btn small" aria-expanded={showAll} onClick={() => expand(!showAll)}>{showAll ? 'Fewer' : 'All ' + sorted.length}</button>}
      </div>
      <div className="spot-yields">
        <div className="note"><span>Drop / effect</span><span>Count/h</span><span>Silver/h</span></div>
        {!!spot.price && <div>
          <span>{vendorItems[spot.id] || 'Junk'}<small>Amount / {spot.price.toLocaleString()} NPC</small></span>
          <span>{f.trash?.toLocaleString() ?? 'Unknown'}</span>
          <strong>{f.trash === null ? '-' : shortSilver(f.trash * spot.price)}</strong>
        </div>}
        {rows.map(d => {
          const label = <><LootIcon id={d.id} size={29}/><span>{d.name}
            <small>{rule(d)} / {d.net ? shortSilver(d.net) + (d.vendor ? ' NPC' : ' net') : d.market ? 'Unpriced' : 'No market'}
              {d.samples != null && ' / ' + d.samples + (d.samples === 1 ? ' run' : ' runs')}</small></span></>;
          return <div key={d.id + '-' + d.sid}>
            {d.market ? <a href={'#/market?id=' + d.id + '&sid=' + d.sid}>{label}</a> : <span className="spot-drop">{label}</span>}
            <span>{unit(d.count)}</span><strong title={d.silver?.toLocaleString()}>{shortSilver(d.silver === null ? null : Math.round(d.silver))}</strong>
          </div>;
        })}
        {!rows.length && <p className="note">No matching drops here.</p>}
      </div>
      <p className="note">Chance and junk scale separately. Unverified effects stay unchanged. Tier-unspecified counts use base prices.
        {' '}{reference && <a className="text-link" href={reference.database} rel="noreferrer" target="_blank">Zone inventory</a>}</p>
    </>}
  </div>;
}
