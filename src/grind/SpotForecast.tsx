import { useRef, useState } from 'react';
import { type Spot, DIRECTORY } from './spots';
import { GARMOTH, benchmark, matchesDrop, spotLoot } from './rates';
import { shortSilver } from './receipt';
import { Amount } from './Amount';
import { vendorItems } from './lootImport';
import { LootIcon } from './LootIcon';
import type { Forecast, Estimate, Pace } from './forecast';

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

type PaceProps = { savedPace?: Pace; changePace: (pace?: Pace) => void };

function PaceControl({ forecast: f, savedPace, changePace }: PaceProps & { forecast: Forecast }) {
  const [entry, setEntry] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const supported = f.baseTrash != null && f.baseTrash > 0 && f.total != null;
  const valid = /^\d+$/.test(entry) && Number(entry) > 0 && Number(entry) <= 1_000_000;
  function apply(pace?: Pace) {
    changePace(pace);
    setEntry('');
    // Re-ranking can move the input outside the viewport.
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
      input.current?.closest('.spot-entry')?.querySelector('.spot-grid')?.scrollIntoView({ block: 'center' });
    });
  }
  if (!supported && !savedPace) return null;
  return <form className="spot-pace" onSubmit={e => {
    e.preventDefault();
    if (valid && supported) apply({ trash: Number(entry), amount: f.buffs.amount });
  }}>
    {supported && <div className="spot-pace-input">
      <label className="field">Your trash/h at +{f.buffs.amount}% amount
        <input ref={input} inputMode="numeric" placeholder={f.trash?.toLocaleString()}
          value={entry} onChange={event => setEntry(event.target.value)} aria-invalid={!!entry && !valid}/>
      </label>
      <button className="btn" disabled={!valid}>{f.pace ? 'Update pace' : 'Use my pace'}</button>
    </div>}
    <div className="spot-pace-copy">
      {savedPace && <div className="row">
        <strong role="status">{f.pace ? 'Using ' : 'Paused / '}{savedPace.trash.toLocaleString()} trash/h at +{savedPace.amount}% amount</strong>
        <button type="button" className="text-link" onClick={() => apply()}>Reset pace</button>
      </div>}
      {entry && !valid ? <p role="alert" className="negative">Enter a whole number from 1 to 1,000,000.</p> :
        <p className="note">{supported ? 'Adjusts chance and amount drops for your clear speed. Fixed rewards stay unchanged. Estimates only.'
          : 'This source has no usable trash sample. Your pace is off.'}</p>}
    </div>
  </form>;
}

export function SpotForecast({ spot, forecast: f, personal, partial, link, openBuffs, savedPace, changePace }: PaceProps & {
  spot: Spot; forecast: Forecast; personal?: number | null; partial?: boolean; link: string;
  openBuffs: () => void;
}) {
  const ref = benchmark(spot.id);
  const reference = spotLoot(spot.id);
  const [trash, setTrash] = useState(0);
  const [search, find] = useState('');
  const sorted = f.rows;
  const rows = search.trim() ? sorted.filter(d => matchesDrop(d, search)) : sorted;
  const hours = f.hours && Number(f.hours.toFixed(2)).toLocaleString();
  return <div className="spot-details stack">
    <div className="between">
      <div>
        {reference?.species && reference.species !== spot.area && <strong>{reference.species}</strong>}
        <div className="gold">{f.total != null ? f.total.toLocaleString() + ' silver/h in valued loot' : 'No comparable hourly data'}</div>
      </div>
      <div className="row">
        <button type="button" className="btn small" aria-haspopup="dialog" aria-label={'Drop buffs at ' + spot.name}
          ref={keepTriggerVisible} onClick={openBuffs}>Drop buffs</button>
        <a className="btn small" href={'#/gear?spot=' + spot.id}>Plan gear</a>
        <a className="btn small primary" href={link}>Log session</a>
      </div>
    </div>
    <PaceControl key={f.source} forecast={f} savedPace={savedPace} changePace={changePace}/>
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
        {search && <button className="btn small" onClick={() => find('')}>Clear</button>}
      </div>
      <div className="spot-yields">
        <div className="note"><span>Drop / effect</span><span>Count/h</span><span>Silver/h</span></div>
        {!!spot.price && <div>
          <span>{vendorItems[spot.id] || 'Trash'}<small>Amount / {spot.price.toLocaleString()} NPC</small></span>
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
      <p className="note">Chance and trash scale separately. Unverified effects stay unchanged. Tier-unspecified counts use base prices.
        {' '}{reference && <a className="text-link" href={reference.database} rel="noreferrer" target="_blank">Zone inventory</a>}</p>
    </>}
  </div>;
}
