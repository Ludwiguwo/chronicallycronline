import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Diamond, Gem, Hexagon, Package, Plus, Sparkles, ArrowRight, BookCopy, MapPin, RotateCcw, Save, Search, Shield, Sword, Swords, Trash2 } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import { formatSilver } from '../lib/format';
import { useGrindSummary } from '../grind/summary';
import { timeToGoal } from '../grind/grindDuration';
import {
  blank, budgetGap, editPiece, empty, initial, levels, limit, maxCost, preset, priceEdit, revise, saveBuild,
  slots, totals, type Build, type Piece, type Stat,
} from './model';
import { validators } from './validation';
import { applyQuote, gearDestination, gearOffer, listingTitle } from './quote';
import { ItemIcon } from '../components/ItemIcon';
import './gear.css';

const statNames: Record<Stat, string> = {
  ap: 'AP', aap: 'AAP', dp: 'DP', all: 'All AP', monster: 'Monster AP', dr: 'DR',
};

function Amount({ value, label, prefix = '', set, max = 999, signed = false }: {
  value: number; label: string; prefix?: string; set: (n: number) => void; max?: number; signed?: boolean;
}) {
  const min = signed ? -max : 0;
  return <label className="field">{label}
    <input type="number" aria-label={(prefix + ' ' + label).trim()} min={min} max={max}
      inputMode={signed ? 'text' : 'numeric'} value={value || ''} placeholder="0"
      onChange={event => set(Math.max(min, Math.min(max, Math.trunc(Number(event.target.value) || 0))))}/>
  </label>;
}

function Delta({ current, original }: { current: number | null; original?: number | null }) {
  if (current === null || original == null || original === current) return null;
  const diff = current - original;
  return <span className={diff > 0 ? 'positive' : 'negative'}> ({diff > 0 ? '+' : ''}{diff})</span>;
}

function Threshold({ value, next, unit, bonus }: {
  value: number; next?: [number, number]; unit: string; bonus: string;
}) {
  return <span className="note">
    {next ? `+${next[0] - value} ${unit} to ${next[0]} for ${next[1]}${bonus}` : 'Last listed bracket'}
  </span>;
}

type Summary = ReturnType<typeof totals>;
function Brackets({ stats, base }: { stats: Summary; base?: Summary }) {
  return <div className="gear-brackets">
    {(['ap', 'aap'] as const).map(key => {
      const field = key === 'ap' ? 'main' : 'awakening';
      const { bonus, next, monster } = stats[field];
      const unit = statNames[key];
      const Icon = key === 'ap' ? Sword : Swords;
      return <div key={key}>
        <strong className="value"><Icon size={18} aria-hidden="true"/>{stats[key]} {unit}<Delta current={stats[key]} original={base?.[key]}/></strong>
        {!base && !stats[key] ? <span className="note">Enter {unit} for bonuses</span> :
          bonus === null || stats[key] < 0 ? <span className="negative">Outside 0-450 {unit}</span> : <>
          <span className="gold">+{bonus} bonus AP<Delta current={bonus} original={base?.[field].bonus}/></span>
          <Threshold value={stats[key]} next={next} unit={unit} bonus=" bonus AP"/>
          <span>+{monster} monster AP<Delta current={monster} original={base?.[field].monster}/></span>
          <span className="note">{stats[key] < 310 ? 'Starts at 310 ' + unit :
            stats[key] === 450 ? 'Last listed bracket' : '+' + (stats[key] < 400 ? 8 : 16) + ' per next ' + unit}</span>
        </>}
      </div>;
    })}
    <div>
      <strong className="value"><Shield size={18} aria-hidden="true"/>{stats.dp} DP<Delta current={stats.dp} original={base?.dp}/></strong>
      {!base && !stats.dp ? <span className="note">Enter DP for bonuses</span> :
        stats.defense.bonus === null || stats.dp < 0 ? <span className="negative">Outside 0-531 DP</span> : <>
        <span className="gold">+{stats.defense.bonus} DR<Delta current={stats.defense.bonus} original={base?.defense.bonus}/></span>
        <Threshold value={stats.dp} next={stats.defense.next} unit="DP" bonus=" DR"/>
        <span>{stats.defense.rate.bonus}% DR rate<Delta current={stats.defense.rate.bonus} original={base?.defense.rate.bonus}/></span>
        <Threshold value={stats.dp} next={stats.defense.rate.next} unit="DP" bonus="% DR rate"/>
      </>}
    </div>
  </div>;
}

const art = [
  'new_step_1_item_1.webp', 'new_step_1_item_2.webp', 'new_step_1_item_3.webp',
  '719897.png', '719898.png', '719899.png', '719900.png',
  '11697.png', '12294.png', '12140.png', '12140.png', '11894.png', '11894.png',
];
const extras = [Gem, Hexagon, Hexagon, Sparkles, Diamond];
const ring = [1, 0, 6, 9, 11, 8, 3, 4, 7, 12, 10, 5, 2];
const inner = [[50,50], [31,50], [69,50], [50,31], [50,69]];

function position(i: number) {
  if (i >= ring.length) return inner[i - ring.length];
  const angle = ring.indexOf(i) * 2 * Math.PI / ring.length;
  return [50 - 41 * Math.sin(angle), 50 + 41 * Math.cos(angle)];
}

function GearArt({ index }: { index: number }) {
  const [failed, setFailed] = useState(false);
  const Fallback = extras[index - 13] ?? Package;
  return art[index] && !failed
    ? <img src={'/bdo/gear/' + art[index]} alt="" onError={() => setFailed(true)}/>
    : <Fallback aria-hidden size={24}/>;
}

function PieceEditor({ index, piece, edit, region, revision }: {
  index: number; piece: Piece; edit: (changes: Partial<Piece> | null) => void; region: ToolProps['region'];
  revision?: number;
}) {
  const slot = slots[index];
  const choices = slot.item ? levels.slice(0, slot.group === 'Armor' ? 6 : 11).map((_, i) => preset(slot, i)) : [];
  const link = gearDestination(region, index, piece.name.trim() ? piece.name : '', revision);
  const pending = piece.market === 'reprice';
  const [invalidPrice, setInvalidPrice] = useState('');
  const [custom, setCustom] = useState(!slot.item || (hasPiece(piece) &&
    !choices.some(p => p.name === piece.name && slot.fields.every(k => p[k] === piece[k]))));
  return <section className="gear-editor stack">
    <div className="between">
      <div className="row">
        {custom && slot.item ? <Package size={32}/> : <GearArt index={index}/>}
        <div><span className="note">{slot.label}</span><h2>{custom ? 'Custom ' + (slot.item ? 'item' : 'bonuses') : slot.item}</h2></div>
      </div>
      <button className="icon-btn" title={'Clear ' + slot.label} onClick={() => {
        if (window.confirm('Clear ' + slot.label.toLowerCase() + ' stats and cost from the draft?')) edit(null);
      }} disabled={!hasPiece(piece)}><RotateCcw size={16}/></button>
    </div>
    {slot.item && <div className="row">
      <button className={'btn small' + (custom ? '' : ' active')} aria-pressed={!custom} onClick={() => setCustom(false)}>Equip preset</button>
      <button className={'btn small' + (custom ? ' active' : '')} aria-pressed={custom} onClick={() => setCustom(true)}>Custom item</button>
    </div>}
    {!custom ? <div>
      <div className="gear-levels">
        {choices.map((p, level) => {
          const active = p.name === piece.name && slot.fields.every(k => p[k] === piece[k]);
          return <button key={level} aria-pressed={active} className={'btn' + (active ? ' active' : '')}
            title={pieceSummary(p, index)} onClick={() => edit(p)}>
            <strong>{levels[level]}</strong><span>{p[slot.fields[0]]} {statNames[slot.fields[0]]}</span>
          </button>;
        })}
      </div>
    </div> : slot.item ? <p className="note">Adjust the item name and displayed stats below.</p> : <p className="note">Enter net bonuses for this slot. All AP, monster AP and DR stay separate from the sheet.</p>}
    <label className="field">Item name
      <input aria-label={slot.label + ' name'} value={piece.name} maxLength={100}
        placeholder="Choose a level or enter your own item" onChange={e => { setCustom(true); edit({ name: e.target.value }); }}/>
    </label>
    <div className="gear-inputs">
      {slot.fields.map(stat => <Amount key={stat} label={statNames[stat]} prefix={slot.label}
        value={piece[stat]} signed set={n => { setCustom(true); edit({ [stat]: n }); }}/>)}
      <label className="field">Upgrade cost (silver)
        <input aria-label={slot.label + ' Upgrade cost (silver)'} inputMode="numeric"
          value={pending ? invalidPrice : piece.cost || ''} placeholder={pending ? 'Price needed' : '0'}
          aria-invalid={pending && !!invalidPrice} onChange={event => {
            const raw = event.target.value;
            const changes = priceEdit(raw);
            setInvalidPrice(changes.market ? raw : '');
            edit(changes);
          }}/>
      </label>
    </div>
    {pending && <p className="gold" role="status">{invalidPrice ?
      'Enter a whole silver amount from 0 to ' + maxCost.toLocaleString() + '.' :
      'Price needed. Enter a cost' + (link?.label === 'Market' ? ' or check the Market' : '') + ' to update your budget.'}</p>}
    <div className="between">
      {pending ? <button className="btn small" onClick={() => edit({ cost: 0 })}>Mark owned (0)</button> :
        <span className="note">{piece.market && piece.market !== 'reprice'
          ? region.toUpperCase() + ' Market · ' + listingTitle(piece.market) : 'Use zero for owned items.'}</span>}
      {link && (piece.name.trim() || slot.item) && <a className="btn small" href={link.href}>
        {link.label === 'Market' ? <Search size={16}/> : <ArrowRight size={16}/>}{link.label}
      </a>}
    </div>
  </section>;
}

function Equipment({ draft, patch, base, region, start, ref }: {
  draft: Build; patch: (build: Partial<Build>) => void; base?: Summary; region: ToolProps['region']; start: number;
  ref: Ref<(slot: number) => void>;
}) {
  const [index, setIndex] = useState(start);
  const sheet = index < 0;
  const stage = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLDivElement>(null);
  const [outside, setOutside] = useState(false);
  useImperativeHandle(ref, () => (slot: number) => {
    setIndex(slot);
    requestAnimationFrame(() => {
      editor.current?.focus({ preventScroll: true });
      editor.current?.scrollIntoView({ block: 'center' });
    });
  }, []);
  useEffect(() => {
    if (!wheel.current || !('IntersectionObserver' in window)) return;
    // The top slot is the helmet. Keep the return action available when
    // focusing a price or zooming leaves that part of the wheel off screen.
    const threshold = .95;
    const observer = new IntersectionObserver(([entry]) => setOutside(entry.intersectionRatio < threshold),
      { threshold });
    observer.observe(wheel.current);
    return () => observer.disconnect();
  }, []);
  function choose(i: number) {
    setIndex(i);
    if (window.matchMedia('(max-width:780px)').matches) {
      requestAnimationFrame(() => {
        editor.current?.focus({ preventScroll: true });
        readout.current?.scrollIntoView({ block: 'start' });
      });
    }
  }
  function backToSlots() {
    const control = stage.current?.querySelector<HTMLButtonElement>(sheet ?
      '.between button[aria-pressed=true]' : '.gear-tile[aria-pressed=true]');
    control?.focus({ preventScroll: true });
    stage.current?.scrollIntoView({ block: 'start' });
  }
  const stats = totals(draft);
  const used = draft.pieces.filter(hasPiece).length;
  const hasSheet = !!(draft.ap || draft.aap || draft.dp);
  function edit(changes: Partial<Piece> | null) {
    if (!used && hasSheet && !window.confirm('Equipped stats are added to your entered sheet. Continue only if this item is excluded from those values.')) return;
    patch({ pieces: draft.pieces.map((p, i) => i === index ? editPiece(p, changes) : p) });
  }
  return <section className="panel gear-work">
    <div className="gear-stage" ref={stage}>
      <div className="between">
        <div className="row">
          <button className={'btn small' + (!sheet ? ' active' : '')} aria-pressed={!sheet} onClick={() => setIndex(0)}>Equipment</button>
          <button className={'btn small' + (sheet ? ' active' : '')} aria-pressed={sheet} onClick={() => choose(-1)}>Sheet stats</button>
        </div>
        <span className="note">{used} equipped</span>
      </div>
      <div className="gear-wheel" ref={wheel}>
        {slots.map((slot, i) => {
          const piece = draft.pieces[i];
          const text = pieceSummary(piece, i);
          const isEmpty = !hasPiece(piece);
          const level = slot.item && levels.find(v => piece.name === v + ' ' + slot.item);
          const [left, top] = position(i);
          return <button key={i} style={{ left: left + '%', top: top + '%' }} aria-pressed={index === i}
            className={'gear-tile' + (isEmpty ? ' empty' : '')}
            title={slot.label + ' / ' + text} aria-label={slot.label + ': ' + text} onClick={() => choose(i)}>
            {isEmpty || level ? <GearArt index={i}/> : <Package size={22} aria-hidden/>}
            {isEmpty ? <Plus size={14} className="gear-add"/> : <small>{level || 'Edit'}</small>}
          </button>;
        })}
      </div>
      <div ref={readout} className="gear-statline">
        {(['ap','aap','dp'] as const).map(key => {
          const threshold = (key === 'ap' ? stats.main : key === 'aap' ? stats.awakening : stats.defense).next;
          return <div key={key}>
            <strong>{stats[key]} <span>{statNames[key]}</span></strong>
            <Delta original={base?.[key]} current={stats[key]}/>
            {threshold && (!!stats[key] || !!base?.[key]) && <>
              <progress max={threshold[0]} value={Math.max(0, stats[key])} aria-label={statNames[key] + ' to ' + threshold[0]}/>
              <span className="note">+{threshold[0] - stats[key]} to {threshold[0]}</span>
            </>}
          </div>;
        })}
      </div>
    </div>
    <div className="gear-side" ref={editor} tabIndex={-1} role="group" aria-label={sheet ? 'Sheet stats' : slots[index].label}>
      {outside && <button className="btn small gear-return" onClick={backToSlots}>Back to slots</button>}
      {!sheet && hasSheet && <p className="note gear-additive">Adding items to {draft.ap} AP / {draft.aap} AAP / {draft.dp} DP. Exclude equipped stats from your sheet entry.</p>}
    {sheet ? <div className="stack gear-editor">
      <h2>{used ? 'Additional sheet stats' : 'Enter character stats'}</h2>
      <p className="note">{used ? 'Exclude points from equipped slots to avoid counting them twice.' :
        'Use your displayed AP, AAP and DP. Keep equipment empty for a sheet-only plan.'}</p>
      <div className="gear-base">
        <Amount label="Base AP" value={draft.ap} set={ap => patch({ ap })}/>
        <Amount label="Base AAP" value={draft.aap} set={aap => patch({ aap })}/>
        <Amount label="Base DP" value={draft.dp} set={dp => patch({ dp })}/>
      </div>

    </div> : <PieceEditor index={index} key={index} piece={draft.pieces[index]} region={region}
      revision={draft.revision} edit={edit}/>}
    </div>
  </section>;
}

function hasPiece(piece: Piece) {
  return !!piece.market || (Object.keys(empty) as (keyof Piece)[]).some(k => piece[k] !== empty[k]);
}

function pieceSummary(piece: Piece, i: number) {
  const stats = slots[i].fields.filter(k => piece[k]).map(k => piece[k] + ' ' + statNames[k]);
  const cost = piece.market === 'reprice' ? 'Price needed' : piece.cost ? formatSilver(piece.cost) + ' silver' : '';
  return [piece.name, ...stats, cost].filter(Boolean).join(' · ') || 'Empty';
}

function Compare({ draft, original }: { draft: Build; original: Build }) {
  const different = slots.flatMap((slot, i) => {
    const current = draft.pieces[i], before = original.pieces[i];
    return (current.market === 'reprice') !== (before.market === 'reprice') ||
      (Object.keys(empty) as (keyof Piece)[]).some(k => current[k] !== before[k]) ?
      [{ slot: slot.label, from: pieceSummary(before, i), to: pieceSummary(current, i) }] : [];
  });
  const base = (b: Build) => `${b.ap} AP · ${b.aap} AAP · ${b.dp} DP`;
  if (base(draft) !== base(original)) different.unshift({ slot: 'Base', from: base(original), to: base(draft) });
  const current = totals(draft).cost, previous = totals(original).cost;
  const costDelta = current === null || previous === null ? null : current - previous;
  return <section className="panel stack">
    <div className="between">
      <h2>Changes from {original.name}</h2>
      {costDelta === null ? <span>Price needed to compare costs</span> :
        <span>{costDelta > 0 ? '+' : ''}{formatSilver(costDelta)} silver in planned costs</span>}
    </div>
    {different.length ? <div className="gear-compare">
      <strong>Slot</strong><strong>{original.name}</strong><strong>Draft</strong>
      {different.map(row => <div key={row.slot}>
        <strong>{row.slot}</strong><span className="muted">{row.from}</span><span>{row.to}</span>
      </div>)}
    </div> : <p className="note">Same loadout. Edit your draft to compare upgrades.</p>}
  </section>;
}

export default function Gear({ region, params }: ToolProps) {
  const [plans, save] = useStored('gear.' + region, initial, validators['gear.' + region]);
  const { draft, compare, builds, budget } = plans;
  const [manage, setManage] = useState(false);
  const [revision, resetSelection] = useState(0);
  const [message, setMessage] = useState('');
  const budgetTitle = useRef<HTMLHeadingElement>(null);
  const openSlot = useRef<(slot: number) => void>(null);
  const selected = builds.find(b => b.name === compare);
  const stats = totals(draft);
  const originalStats = selected && totals(selected);
  const showBrackets = Boolean(originalStats || stats.ap || stats.aap || stats.dp || stats.monster || stats.dr || stats.all);
  const { silverPerHour, partial } = useGrindSummary(region);
  const gap = budgetGap(stats.cost, budget, silverPerHour);
  const offer = gearOffer(params, region, draft);
  const slot = Number(params.get('slot'));
  const start = params.getAll('slot').length === 1 && params.get('slot') === String(slot) && slots[slot] ? slot : 0;
  function patch(changes: Partial<Build>) {
    setMessage('');
    save(p => ({ ...p, draft: revise(p.draft, changes) }));
  }
  function load(build: Build) {
    if (JSON.stringify({ ...draft, revision: undefined }) !== JSON.stringify(blank()) &&
        !window.confirm('Replace the current draft? Saved builds will stay intact.')) return;
    patch(structuredClone(build));
    resetSelection(value => value + 1);
  }
  return <div className="stack gear">
    {(params.has('price') || params.has('piece') || params.has('sid')) && (offer ? <section className="panel stack">
      <div className="row">
        <ItemIcon id={offer.id} eager/>
        <div><h2>{listingTitle(offer)}</h2><p>{region.toUpperCase()} base price · {offer.price.toLocaleString()} silver</p></div>
      </div>
      <p>{offer.label} · {offer.name} · {draft.pieces[offer.slot].market === 'reprice'
        ? 'Price needed' : 'current cost ' + draft.pieces[offer.slot].cost.toLocaleString()}</p>
      {offer.manual && <p className="gold">Custom item. Check that the listing and enhancement match before using this price.</p>}
      <div className="row">
        <button className="btn primary" onClick={() => {
          // A different tab may have replaced this draft since render.
          let applied = false;
          save(current => {
            const draft = applyQuote(params, region, current.draft);
            applied = draft !== current.draft;
            return { ...current, draft };
          });
          if (applied) location.hash = '#/gear?slot=' + offer.slot;
        }}>{offer.manual ? 'Use price for custom item' : 'Use as planned cost'}</button>
        <a className="btn" href={'#/gear?slot=' + offer.slot}>
          {draft.pieces[offer.slot].market === 'reprice' ? 'Cancel' : 'Keep current cost'}
        </a>
      </div>
    </section> : <p className="panel" role="alert">This price does not match the listing, region or current draft.
      {' '}<a href={'#/gear?slot=' + start} className="text-link">Back to {slots[start].label} to check the price</a></p>)}
    <div className="between gear-tools">
      <div>
        <span className="note">{selected ? 'Draft vs ' + selected.name : 'Local draft'}</span>
        {stats.cost !== 0 && <button className="text-link note block" onClick={() => {
          budgetTitle.current?.focus({ preventScroll: true });
          budgetTitle.current?.scrollIntoView({ block: 'center' });
        }}>Budget · {stats.cost === null ? 'Price needed' : formatSilver(stats.cost)}</button>}
      </div>
      <button className="btn small" aria-expanded={manage} onClick={() => setManage(!manage)}>
        <Save size={15}/> Save{builds.length ? ' & compare (' + builds.length + ')' : ' build'}
      </button>
    </div>
    {manage && <section className="panel stack">
      <form className="gear-manage" onSubmit={e => {
        e.preventDefault();
        const next = saveBuild(plans);
        setMessage(next !== plans ? 'Saved ' + draft.name.trim() + '.' :
          builds.length === limit ? 'Delete a saved build to make space.' : 'Enter a new, unique build name.');
        if (next !== plans) save(next);
      }}>
        <label className="field">Build name
          <input value={draft.name} maxLength={60} required placeholder="My build" onChange={e => patch({ name: e.target.value })}/>
        </label>
        <div className="row">
          <button className="btn primary"><Save size={16}/> Save snapshot</button>
          <button type="button" className="btn" onClick={() => load(blank())}>New</button>
        </div>
        {builds.length > 0 && <>
          <label className="field">Compare draft with
            <select value={compare} onChange={e => save({ ...plans, compare: e.target.value })}>
              <option value="">No comparison</option>
              {builds.map(b => <option key={b.name}>{b.name}</option>)}
            </select>
          </label>
          <div className="row">
            <button type="button" className="btn" disabled={!selected} onClick={() => selected && load(selected)}>
              <BookCopy size={16}/> Load copy
            </button>
            <button type="button" className="icon-btn" title="Delete selected build" disabled={!selected} onClick={() => {
              if (selected && window.confirm('Delete saved build "' + compare + '"?')) {
                save({ ...plans, builds: builds.filter(b => b !== selected), compare: '' });
                setMessage('Deleted ' + compare + '.');
              }
            }}><Trash2 size={16}/></button>
          </div>
        </>}
      </form>
      {selected && originalStats && <div className="note">
        Comparing with {selected.name} · {originalStats.ap} AP · {originalStats.aap} AAP · {originalStats.dp} DP.
        {' '}Save changes under a new name.
      </div>}
      {message && <p role="status">{message}</p>}
    </section>}
    <Equipment key={revision} ref={openSlot} draft={draft} patch={patch} base={originalStats} region={region} start={start}/>
    {showBrackets && <section className="panel stack">
      <div className="between">
        <h2>Bracket bonuses</h2>
        <span className="note">Extras / {stats.all} all AP / {stats.monster} monster AP / {stats.dr} DR</span>
      </div>
        <Brackets stats={stats} base={originalStats}/>
        <div className="between gear-links">
          <p className="note">PC NA/EU · <a className="text-link" href="https://bdoatlas.com/brackets/" target="_blank" rel="noreferrer">Bracket data</a> checked 19 Dec 2026. Other servers may differ.</p>
          <div className="row">
            {(['ap','aap'] as const).map(key => stats[key] > 0 && stats[key] <= 450 && stats.dp >= 0 && stats.dp <= 531 &&
              <a key={key} className="btn small" href={`#/spots?ap=${stats[key]}&dp=${stats.dp}`}>
                <MapPin size={14}/>{statNames[key]} spots
              </a>)}
          </div>
        </div>
    </section>}
    {selected && <Compare draft={draft} original={selected}/>}
    <section className="panel stack">
      <div className="between">
        <h2 ref={budgetTitle} tabIndex={-1}>Upgrade budget</h2>
        <div className="row">
          <a className="text-link" href="#/enhance">Enhancement</a>
          <a className="text-link" href="#/crons">Crons</a>
          <a className="text-link" href="#/caphras">Caphras</a>
        </div>
      </div>
      <div className="fields gear-budget">
        <Amount value={budget} max={slots.length * maxCost} label="Available silver" set={budget => save({ ...plans, budget })}/>
        {stats.cost === null || !gap ? <div>
          <div className="row"><span role="status">Price needed for</span>
            {stats.missing.map(i => <button key={i} className="btn small" onClick={() => openSlot.current?.(i)}>
              {slots[i].label}
            </button>)}
          </div>
          <p className="note">Enter a cost or mark owned to see your total and shortfall.</p>
        </div> : <>
        <div>
          <div className="note">Planned expenses</div>
          <strong className="value">{stats.cost.toLocaleString()}</strong>
        </div>
        <div>
          <div className="note">{gap.shortfall ? 'Still needed' : 'Silver left'}</div>
          <strong className={'value ' + (gap.shortfall ? 'gold' : 'positive')}>{Math.abs(stats.cost - budget).toLocaleString()}</strong>
        </div>
        </>}
      </div>
      {stats.cost !== null && stats.cost > 0 && gap && <div className="between">
        <span className="note">{!gap.shortfall ? 'Within budget.' : gap.hours === null ?
          'Log a profitable grind session to estimate time.' :
          `${timeToGoal(gap.hours)} at ${formatSilver(silverPerHour)} silver/h from your log.`}
          {partial && gap.hours !== null && ' Partial rate. Check missing loot or supply values.'}</span>
        <a className="btn primary" href={`#/grind?goal=${stats.cost}&region=${region}&from=gear&rev=${draft.revision ?? 0}`}>Use total as grind goal <ArrowRight size={14}/></a>
      </div>}
    </section>
  </div>;
}
