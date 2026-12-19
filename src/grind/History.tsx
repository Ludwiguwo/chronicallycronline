import { useLayoutEffect, useRef, useState } from 'react';
import type { RegionCode } from '../../shared/types';
import { grindDuration as clock } from './grindDuration';
import { shortSilver, incomplete } from './receipt';
import { ExactReceipt, Receipt } from './GrindReceipt';
import { SupplyIcon, SupplyPicker } from './SupplyPicker';
import { setDuration, supplyTotals, validSupplies } from './supplies';
import { useSupplyPricing } from './useSupplyPricing';
import { applyBuffs, tentLevel, dropDefaults, dropBonus } from './dropBuffs';
import { SPOTS } from './spots';
import { vendorItems } from './lootImport';
import { Duration } from './Duration';
import { DropIcon, LootFields } from './LootFields';
import { bySpot, gross, profit, rate, sessionName, historyRows, totals, unpriced, zoneId, type Session } from './model';

function Edit({ session, region, onSave }: {
  session: Session; region: RegionCode; onSave: (session?: Session) => void;
}) {
  const form = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    form.current?.querySelector('input')?.focus({ preventScroll: true });
    form.current?.closest('details')?.scrollIntoView({ block: 'start' });
  }, []);
  const [original] = useState(session);
  const [entry, set] = useState(session);
  const changed = JSON.stringify(original) !== JSON.stringify(session);
  const lines = entry.supplies ?? [];
  const pricing = useSupplyPricing(region, lines, update => {
    set(current => ({ ...current, supplies: update(current.supplies ?? []) }));
  }, true);
  const valid = !changed && !!entry.durationMs && Number.isSafeInteger(profit(entry)) &&
    validSupplies(lines, entry.durationMs) && !(pricing.loading && supplyTotals(lines).partial);
  return <div ref={form} className="stack grind-edit">
    <div className="between grind-edit-bar">
      <Receipt loot={entry} durationMs={entry.durationMs}/>
      <div className="row">
        <span className="grind-recorded">{clock(entry.durationMs)}</span>
        <button className="btn small" onClick={() => onSave()}>Cancel</button>
        <button className="btn primary small" disabled={!valid} onClick={() => onSave(entry)}>Save changes</button>
      </div>
    </div>
    {changed && <p role="alert">This run changed elsewhere. Cancel to see the latest saved run.</p>}
    <div className="stack grind-form">
      <Duration value={entry.durationMs} set={durationMs => set(current => ({
        ...current, durationMs, supplies: setDuration(current.supplies ?? [], durationMs),
      }))}/>
      <LootFields loot={entry} region={region} spot={zoneId(entry)}
        patch={change => set(current => ({ ...current, ...change }))}
        supplies={<SupplyPicker spotId={zoneId(entry)} buffs={entry.buffs} setBuffs={buffs => set(current => ({
          ...current, ...applyBuffs(buffs, current.supplies ?? [], current.durationMs), zone: zoneId(current),
        }))}
          lines={lines} durationMs={entry.durationMs} pricing={pricing}
          onChange={supplies => set(current => ({ ...current, supplies,
            buffs: !current.buffs && !tentLevel(supplies) ? undefined
              : { ...(current.buffs ?? dropDefaults), camp: tentLevel(supplies) },
          }))}/>}/>
      <ExactReceipt loot={entry} durationMs={entry.durationMs}/>
    </div>
  </div>;
}

function RunReceipt({ run }: { run: Session }) {
  const { total, partial } = supplyTotals(run.supplies);
  const effects = run.buffs && dropBonus(run.buffs, SPOTS.find(s => s.id === zoneId(run))?.area === 'Edania', run.supplies);
  const trash = vendorItems[zoneId(run) ?? ''] || 'Trash';
  return <div className="grind-bill">
    <div><strong>Loot</strong><strong>{gross(run).toLocaleString()}</strong></div>
    {effects && <div className="note"><span>Drop buffs</span><span>+{effects.rate}% rate / +{effects.amount}% amount</span></div>}
    {!!run.trash && <div>
      <span>{trash}<small>{run.trash.toLocaleString()} x {run.price ? run.price.toLocaleString() : '?'}</small></span>
      <strong>{run.price ? (run.trash * run.price).toLocaleString() : 'Unpriced'}</strong>
    </div>}
    {run.drops.map((drop, i) => <div key={i}>
      <DropIcon drop={drop}/>
      <span>{drop.item || 'Drop'}<small>{drop.quantity.toLocaleString()}{!drop.kept && (' x ' + (drop.unitNet ? drop.unitNet.toLocaleString() + ' net' : '?'))}</small></span>
      <strong>{drop.kept ? 'Kept' : drop.quantity && !drop.unitNet ? 'Unpriced' : (drop.quantity * drop.unitNet).toLocaleString()}</strong>
    </div>)}
    {!!run.extra && <div><span>Other loot</span><strong>{run.extra.toLocaleString()}</strong></div>}
    {!!run.supplies?.length && <>
      <div><strong>Supplies{partial && ' (partial)'}</strong><strong>-{total.toLocaleString()}</strong></div>
      {run.supplies.map(line => {
        const { uses, unit, source } = line;
        const missing = uses === null || (uses > 0 && unit === null);
        const reusable = source === 'vendor' && unit === 0;
        return <div key={line.key}>
          <SupplyIcon line={line}/>
          <span>{line.name}
            <small>{reusable ? 'Reusable' :
              <>{line.automatic && 'Auto '}{uses?.toLocaleString() ?? '?'} x {unit?.toLocaleString() ?? '?'} / {source}</>}
              {line.checkedAt && ' / ' + new Date(line.checkedAt).toLocaleString()}
            </small>
          </span>
          <strong>{missing ? (uses === null ? 'No count' : 'Unpriced') : ((uses ?? 0) * (unit ?? 0)).toLocaleString()}</strong>
        </div>;
      })}
    </>}
    {!!run.costs && <div><span>Other expenses</span><strong>-{run.costs.toLocaleString()}</strong></div>}
    <ExactReceipt loot={run} durationMs={run.durationMs}/>
  </div>;
}

function Trend({ sessions }: { sessions: Session[] }) {
  const points = sessions.slice(0, 10).reverse().map(s => ({ ...s, value: rate(profit(s), s.durationMs)! }));
  const max = Math.max(1, ...points.map(p => Math.abs(p.value)));
  return <div className="grind-trend">
    <span className="note">Net silver/h / Last {points.length} runs</span>
    {points.map((p, index) => <span key={index} className={p.value < 0 ? 'negative' : ''} title={p.spot + ' / ' + p.value.toLocaleString() + ' silver/h'}>
      <i style={{ height: Math.max(2, 40 * Math.abs(p.value) / max), background: p.value < 0 ? 'var(--spirit)' : 'var(--cron)' }}/>
      {p.value < 0 && 'Loss '}{shortSilver(p.value)}{unpriced(p) && <small> Partial</small>}
    </span>)}
  </div>;
}

export default function History({ sessions, update, region, repeat, blocked }: {
  region: RegionCode; sessions: Session[];
  update: (index: number, entry?: Session) => void;
  repeat: (index: number) => void; blocked: (session: Session) => string | undefined;
}) {
  const [compare, setCompare] = useState(false);
  const [limit, setLimit] = useState(10);
  const [editing, edit] = useState<number>();
  const [zone, setZone] = useState('');
  const [days, setDays] = useState(0);
  const locked = editing !== undefined;
  const zones = [...new Set(sessions.map(sessionName))].sort((a, b) => a.localeCompare(b));
  const matches = historyRows(sessions, days, zone);
  const runs = matches.map(({ session }) => session);
  const total = totals(runs);
  return <section className="panel stack">
    <div className="grind-history-tools">
      <h2>Session history</h2>
      <select aria-label="History period" value={days} disabled={locked}
        onChange={e => { setDays(Number(e.target.value)); setLimit(10); }}>
        <option value={0}>All time</option>
        {[7, 30].map(d => <option key={d} value={d}>Last {d} days</option>)}
      </select>
      <select aria-label="History zone" value={zone} disabled={locked}
        onChange={e => { setZone(e.target.value); setLimit(10); }}>
        <option value="">All zones</option>
        {zone && !zones.includes(zone) && <option>{zone}</option>}
        {zones.map(name => <option key={name}>{name}</option>)}
      </select>
      <div className="switcher">
        <button aria-pressed={!compare} onClick={() => setCompare(false)}>Runs</button>
        <button aria-pressed={compare} disabled={locked} onClick={() => setCompare(true)}>Compare spots</button>
      </div>
    </div>
    {!runs.length ? <div className="between">
      <span role="status">No runs match these filters.</span>
      <button className="btn small" onClick={() => { setZone(''); setDays(0); }}>Clear filters</button>
    </div> : <>
      <div role="status">
        <div className="grind-history-total">
          <strong className={total.net < 0 ? 'negative' : 'gold'} title={total.perHour?.toLocaleString()}>
            {shortSilver(total.perHour)} net/h{total.partial && ' (partial)'}
          </strong>
          <span>{runs.length} {runs.length === 1 ? 'run' : 'runs'} / {clock(total.durationMs)} / {total.net.toLocaleString()} net</span>
          <span className="note">Total net divided by hours played</span>
        </div>
        {total.partial && <p className="note gold">{incomplete(...runs)}. Choose Edit run to fill in missing values.</p>}
      </div>
      {runs.length > 1 && <Trend sessions={runs}/>}
    {!compare ? <div>
      {matches.slice(0, limit).map(({ session: s, index }) => <details className="grind-history" key={s.ended + '-' + index}>
        <summary>
          <span>{s.spot}</span>
          {editing === index ? <span className="note">Editing run / {new Date(s.ended).toLocaleDateString()}</span> : <>
          <span className="note">{new Date(s.ended).toLocaleDateString()} / {clock(s.durationMs)}</span>
          <span className={profit(s) < 0 ? 'negative' : 'gold'}>{shortSilver(profit(s))} net</span>
          <span>{shortSilver(rate(profit(s), s.durationMs))}/h</span>
          {unpriced(s) && <span className="note gold">{incomplete(s)}</span>}
          </>}
        </summary>
        {editing === index ? <Edit session={s} region={region} onSave={entry => {
          if (entry) update(index, entry);
          edit(undefined);
        }}/> : <div className="stack">
          <RunReceipt run={s}/>
          <div className="between">
            <span className="note">{s.notes}</span>
            <div className="row">
              {blocked(s) ? <span className="note">{blocked(s)}</span> :
                <button className="btn small" disabled={locked} onClick={() => repeat(index)}>Run again</button>}
              <button className="btn small" disabled={locked} onClick={() => edit(index)}>Edit run</button>
              <button className="btn small" disabled={locked} onClick={() => {
                if (window.confirm('Delete this session and remove its earnings from your goal?')) update(index);
              }}>Delete run</button>
            </div>
          </div>
        </div>}
      </details>)}
      {runs.length > limit && <button className="btn" onClick={() => setLimit(limit + 10)}>Show more</button>}
    </div> : <>
      <p className="note">Each rate uses total net divided by total hours at the spot.</p>
      <div>
        {bySpot(runs).map(s => <div className="between grind-comparison" key={s.spot}>
          <div><strong>{s.spot}</strong><p className="note">{s.count} {s.count === 1 ? 'run' : 'runs'} / {clock(s.durationMs)} / {shortSilver(s.net)} net</p>
            {s.partial && <p className="note gold">Partial / Check missing values</p>}</div>
          <strong className={s.net < 0 ? 'negative' : 'gold'} title={s.perHour?.toLocaleString()}>{shortSilver(s.perHour)}/h</strong>
        </div>)}
      </div>
    </>}
    </>}
  </section>;
}
