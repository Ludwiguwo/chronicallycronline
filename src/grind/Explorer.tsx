import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, NotebookPen, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { formatSilver } from '../lib/format';
import { useGrind } from './summary';
import { bySpot } from './model';
import { shortSilver } from './receipt';
import { useStored } from '../lib/storage';
import { initial, totals } from '../gear/model';
import { validPlans } from '../gear/validation';
import { DIRECTORY, filterSpots, PATCH, SPOTS, type Spot } from './spots';
import { benchmark, drops, GARMOTH } from './rates';
import { LootIcon } from './LootIcon';
import { Amount, amount } from './Amount';
import './spots.css';

function Details({ spot, personal, partial }: { spot: Spot; personal?: number | null; partial?: boolean }) {
  const ref = benchmark(spot.id);
  const [trash, setTrash] = useState(0);
  return <div className="spot-details stack">
    <div className="between">
      <strong>{spot.area} / {spot.price.toLocaleString()} per trash</strong>
      <a className="btn small" href={'#/grind?spot=' + spot.id}>Log manually</a>
    </div>
    {ref ? <div className="note">
      <a className="text-link" target="_blank" rel="noreferrer" href={ref.hours ? GARMOTH : DIRECTORY + '/' + ref.slug}>{ref.source}</a>
      {' / '}{ref.silver.toLocaleString()} silver/h at {ref.trash.toLocaleString()} trash/h
      {ref.hours ? ' over ' + ref.hours.toLocaleString() + ' recorded hours' : ' (tier estimate)'}.
      {' '}Checked Dec 19, 2026. Gear, buffs and prices vary.
    </div> : <div className="row">
      <Amount title="Your trash/h" value={trash} set={setTrash} max={1000000}/>
      <strong>{trash ? (trash * spot.price).toLocaleString() : '-'} silver/h from trash only</strong>
      <span className="note">{spot.id.startsWith('custom-') ? 'Custom spot' : 'Awaiting data after the Dec 17 rework.'}</span>
    </div>}
    {personal != null && <span>Your net {personal.toLocaleString()} silver/h{partial && ' (partial, check saved runs)'}</span>}
    {!!drops(spot.id).length && <div className="spot-links">
      {drops(spot.id).map(item => <a key={item.id} href={'#/market?id=' + item.id}>
        <LootIcon id={item.id} size={28}/>{item.name}
      </a>)}
    </div>}
  </div>;
}

export default function Explorer({ region, params }: ToolProps) {
  const [profile, save] = useGrind(region);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [area, setArea] = useState('');
  const [ap, setAp] = useState(amount(params.get('ap'), 999));
  const [dp, setDp] = useState(amount(params.get('dp'), 999));
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const spots = [...profile.custom, ...SPOTS];
  const filtered = filterSpots(spots, search, area, ap, dp);
  const logs = new Map(bySpot(profile.history).map(s => [s.spot, s]));
  const [plans] = useStored('gear.' + region, initial, validPlans);
  const [filters, setFilters] = useState(false);
  const [open, setOpen] = useState(params.get('spot'));
  const [pinned, setPinned] = useState(params.get('spot'));
  const [sort, setSort] = useState('estimate');
  const [desc, setDesc] = useState(true);
  function metric(s: Spot) {
    if (sort === 'rate') return logs.get(s.name)?.perHour;
    if (sort === 'price' || sort === 'ap') return s[sort];
    return benchmark(s.id)?.silver;
  }
  filtered.sort((a, b) => {
    if (a.id === pinned) return -1;
    if (b.id === pinned) return 1;
    const first = metric(a), second = metric(b);
    if (first == null || second == null) return Number(first == null) - Number(second == null);
    return desc ? second - first : first - second;
  });
  const clear = () => { setSearch(''); setArea(''); setAp(0); setDp(0); };
  function add(data: FormData) {
    const name = String(data.get('name')).trim();
    if (!name || spots.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      setError('Enter a unique spot name.');
      return;
    }
    const spot: Spot = {
      id: 'custom-' + Date.now(), name, area: String(data.get('area')).trim() || 'Custom',
      ap: Number(data.get('ap')), dp: Number(data.get('dp')), price: Number(data.get('price')),
    };
    save(p => ({ ...p, custom: [spot, ...p.custom] }));
    setAdding(false);
    setSearch(name);
    setOpen(spot.id);
    setArea('');
    setAp(0);
    setDp(0);
  }

  const Order = desc ? ArrowDown : ArrowUp;
  const hasFilters = !!(ap || dp || area);
  const gear = totals(plans.draft);
  function applyGear(stats: typeof gear) {
    setAp(Math.min(999, Math.max(0, stats.ap, stats.aap)));
    setDp(Math.min(999, Math.max(0, stats.dp)));
  }
  return <div className="spot-index">
    <div className="spot-controls">
      <label className="spot-search"><Search size={16}/>
        <input aria-label="Search spots or drops" type="search" value={search} placeholder="Spot or drop" onChange={e => setSearch(e.target.value)}/>
      </label>
      <button className={'btn' + (hasFilters || filters ? ' active' : '')} aria-expanded={filters}
        onClick={() => setFilters(!filters)}><SlidersHorizontal size={15}/>{ap || dp ? (ap || '-') + ' / ' + (dp || '-') : area ? 'Territory' : 'AP / DP'}</button>
      {(gear.ap > 0 || gear.aap > 0 || gear.dp > 0) && <button className="btn spot-mine" onClick={() => applyGear(gear)}>Use my gear</button>}
      <span className="spot-result note">{filtered.length} zones</span>
      <div className="spot-order">
        <select aria-label="Sort zones by" value={sort} onChange={e => { setPinned(null); setSort(e.target.value); }}>
          <option value="estimate">Est. silver/h</option>
          <option value="rate">My net/h</option>
          <option value="ap">Sheet AP</option>
          <option value="price">Trash value</option>
        </select>
        <button className="icon-btn" aria-label={desc ? 'Sort ascending' : 'Sort descending'} onClick={() => { setPinned(null); setDesc(!desc); }}><Order size={16}/></button>
      </div>
      <button className="btn ghost" aria-expanded={adding} onClick={() => { setAdding(!adding); setError(''); }}><Plus size={16}/>Custom</button>
    </div>
    {filters && <div className="spot-filters">
      <Amount title="Max AP" max={999} value={ap} set={setAp}/>
      <Amount title="Max DP" max={999} value={dp} set={setDp}/>
      <label className="field">Territory<select value={area} onChange={e => setArea(e.target.value)}>
        <option value="">All territories</option>
        {[...new Set(spots.map(s => s.area))].sort().map(a => <option key={a}>{a}</option>)}
      </select></label>
      <label className="field">Use gear<select aria-label="Use gear" value="" onChange={e => {
        const stats = totals([plans.draft, ...plans.builds][Number(e.target.value)]);
        applyGear(stats);
      }}>
        <option value="" disabled>Choose build</option>
        {[plans.draft, ...plans.builds].map((b, i) => <option key={i} value={i}>{i ? b.name : 'Gear draft'}</option>)}
      </select></label>
      <button className="btn" onClick={clear}>Clear filters</button>
      <span className="note">Uses higher sheet attack. A DP filter excludes unknown DP. <a className="text-link" href="#/gear">Edit gear</a></span>
    </div>}
      {adding && <form className="panel stack" onSubmit={e => {
        e.preventDefault();
        add(new FormData(e.currentTarget));
      }}>
        <div className="fields">
          <label className="field">Spot name<input name="name" required maxLength={80}/></label>
          <label className="field">Territory<input name="area" placeholder="Custom" maxLength={80}/></label>
          <label className="field">Recommended AP<input name="ap" type="number" min={1} max={999} required/></label>
          <label className="field">Recommended DP<input name="dp" type="number" min={1} max={999} required/></label>
          <label className="field">Silver per trash<input name="price" type="number" min={0} max={100000000} required/></label>
        </div>
        <div className="row">
          <button className="btn primary">Add spot</button>
          <button type="button" className="btn ghost" onClick={() => setAdding(false)}>Cancel</button>
          {error && <span role="alert" className="negative">{error}</span>}
        </div>
      </form>}
    <div className="spot-grid spot-head note">
      <span>Monster zone</span><span>AP / DP</span><span>Featured loot</span>
      <span>{sort === 'price' ? 'Silver/trash' : logs.size ? 'My net/h' : 'Trash/h'}</span><span>Est. silver/h</span>
    </div>
    {filtered.map(s => {
      const ref = benchmark(s.id);
      const matches = (name: string) => Number(name.toLowerCase().includes(search.trim().toLowerCase()));
      const items = drops(s.id).sort((a, b) => matches(b.name) - matches(a.name));
      const personal = logs.get(s.name)?.perHour;
      const partial = logs.get(s.name)?.partial;
      const expanded = open === s.id;
      return <div key={s.id} className={'spot-entry' + (expanded ? ' expanded' : '')}>
        <div className="spot-grid">
          <button className="spot-name" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : s.id)}>
            <ChevronDown size={16}/><span><strong>{s.name}</strong><small>{s.area}</small></span>
          </button>
          <span className="spot-gear">{s.ap}<small> AP</small> / {s.dp ?? '?'}<small> DP</small></span>
          {items.length ? <button className="spot-icons" aria-label={'Featured loot at ' + s.name} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : s.id)}>{items.slice(0, 3).map(d => <LootIcon key={d.id} id={d.id} size={30}/>)}</button> : <span className="spot-icons note">Custom</span>}
          <span className="spot-other">{sort === 'price' ? s.price.toLocaleString() : logs.size ? shortSilver(personal) : ref?.trash.toLocaleString() ?? '-'}
            {partial && sort !== 'price' && <small className="block gold">Partial</small>}</span>
          <span className="spot-rate">
            {ref ? <>
              <strong title={ref.silver.toLocaleString()}>{formatSilver(ref.silver)}<small>/h</small></strong>
              <small>{ref.source}</small>
            </> : <button className="text-link" onClick={() => setOpen(s.id)}>Estimate</button>}
            {(personal != null || sort === 'price') && <small className="spot-phone">{sort === 'price' ? s.price.toLocaleString() + ' each' :
              shortSilver(personal) + '/h ' + (partial ? 'partial' : 'mine')}</small>}
          </span>
          <a className="btn small spot-log" href={'#/grind?spot=' + s.id} aria-label={'Log session at ' + s.name}><NotebookPen size={15}/><span>Log</span></a>
        </div>
        {expanded && <>
          <Details spot={s} personal={personal} partial={partial}/>
          {s.id.startsWith('custom-') && <button className="btn ghost small" disabled={profile.draft.spotId === s.id} onClick={() => {
            if (window.confirm('Delete this custom spot? Saved sessions will remain.')) {
              save(p => ({ ...p, custom: p.custom.filter(z => z.id !== s.id) }));
              setArea('');
            }
          }}><Trash2 size={15}/>{profile.draft.spotId === s.id ? 'Change session zone to delete' : 'Delete spot'}</button>}
        </>}
      </div>;
    })}
    {!filtered.length && <div className="panel between"><span role="status">No spots match.</span><button className="btn" onClick={clear}>Clear filters</button></div>}
    <div className="between note">
      <span>PC estimates checked Dec 19, 2026. Console and regions may differ. <a href={PATCH} className="text-link" target="_blank" rel="noreferrer">Patch notes</a></span>
      <a className="text-link" href="#/grind">Session log</a>
    </div>
  </div>;
}
