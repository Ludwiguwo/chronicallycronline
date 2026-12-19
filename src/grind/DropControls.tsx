import { useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { Check, ChevronRight, CircleHelp, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { Modal } from '../components/Controls';
import { ballEnds, calculatedBonus, dellusEnds, dropBonus, dropDefaults, regionalDefaults,
  validManualAmount, validManualRate, type DropSetup } from './dropBuffs';
import { BuffEffects } from './BuffEffects';
import type { BuffPreview } from './buffPreview';
import { MAX_SUPPLIES } from './supplies';
import type { Supply } from './supplyTypes';
import './drop-controls.css';

type Props = {
  region: string;
  setup: DropSetup;
  set: (setup: DropSetup) => void;
  zone?: string;
  edania?: boolean;
  supplies?: Supply[];
  historical?: boolean;
  preview?: BuffPreview;
  openRef?: RefObject<(() => void) | null>;
};

const ecology = [0, 5, 7, 10, 12, 14, 16, 18, 20, 23, 25, 27, 30];
const knowledge = [0, 501, 1001, 1501, 2001, 3001, 4001, 5001, 6001, 7001, 8001, 9001, 10001];

function DropPercent({ kind, manual, calculated, change }: {
  kind: 'rate' | 'amount'; manual?: number; calculated: number; change: (value?: number) => void;
}) {
  const [draft, setDraft] = useState<{ text: string; invalid: boolean }>();
  const original = useRef(manual);
  const rate = kind === 'rate';
  const valid = rate ? validManualRate : validManualAmount;
  const invalid = draft?.invalid;
  const title = 'Drop ' + kind + ' %';
  return <div className="drop-percent">
    <label>{title}
      <input type="number" inputMode={rate ? 'decimal' : 'numeric'} min={0} max={rate ? 500 : 350}
        step={rate ? .5 : 1} aria-invalid={invalid} value={draft?.text ?? manual ?? calculated}
        onFocus={e => { original.current = manual; e.currentTarget.select(); }}
        onBlur={() => setDraft(undefined)}
        onKeyDown={e => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !invalid) original.current = manual;
          if (e.key === 'Escape' && manual !== original.current) change(original.current);
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        onChange={event => {
          const input = event.currentTarget;
          const empty = !input.value && !input.validity.badInput;
          const value = input.valueAsNumber;
          // Keep forecasts live, but never commit the last valid prefix of an invalid edit.
          setDraft({ text: input.value, invalid: !empty && !valid(value) });
          const next = empty ? undefined : valid(value) ? value : original.current;
          if (next !== manual) change(next);
        }}/>
    </label>
    {invalid ? <small role="alert">{rate ? 'Use 0-500 in 0.5 steps' : 'Use whole % from 0-350'}. Using {manual ?? calculated}%.</small> :
      manual !== undefined ? <small>Manual
        <button type="button" className="text-link" onClick={() => change()}
          aria-label={'Use buffs +' + calculated + '% for drop ' + kind}>
          <RotateCcw size={12}/>Use buffs +{calculated}%
        </button>
      </small> : <small>From buffs</small>}
  </div>;
}

function Hint({ label, children }: { label: string; children: string }) {
  const [open, toggle] = useState(false);
  return <button type="button" className="drop-hint" aria-label={label} aria-expanded={open}
    aria-description={open ? children : undefined}
    onClick={() => toggle(!open)} onBlur={() => toggle(false)}
    onKeyDown={e => {
      if (e.key === 'Escape' && open) { e.preventDefault(); toggle(false); }
    }}>
    <CircleHelp size={16}/>
    {open && <span>{children}</span>}
  </button>;
}

function Gauge({ value, set, title, labels, options }: {
  value: number; set: (n: number) => void; title: string; labels: string[]; options: number[];
}) {
  return <div className="drop-gauge" role="group" aria-label={title}>
    <span>{title === 'Agris' ? <i className="agris-art" aria-hidden/> :
      <img width="23" height="22" alt="" src="/bdo/supplies/collection.png"/>}{title}</span>
    {options.map((n, i) => <button key={n} type="button" aria-pressed={value === n}
      aria-label={title + ' ' + labels[i]} onClick={() => set(n)}>{labels[i]}</button>)}
  </div>;
}

export function DropControls({ region, setup: s, set, zone, edania = false, supplies, historical, preview, openRef }: Props) {
  const [opening, show] = useState<DropSetup>();
  const open = () => show(s);
  useImperativeHandle(openRef, () => open);
  const close = () => show(undefined);
  const x = dropBonus(s, edania, supplies);
  const overflow = x.capped + x.beyondCap;
  const patch = (change: Partial<DropSetup>) => set({ ...s, ...change });
  const icon = (file: string) => <img className="drop-item-art" src={'/bdo/supplies/' + file + '.png'}
    alt="" width="26" height="26" onError={event => { event.currentTarget.hidden = true; }}/>;
  const pick = (key: keyof typeof dropDefaults, value: number | boolean, label: string, effect: string, file?: string, name?: string) =>
    <button className="drop-pick" type="button" aria-pressed={s[key] === value}
      aria-label={name ?? label + ' ' + effect} onClick={() => patch({ [key]: s[key] === value ? dropDefaults[key] : value })}>
      {file && icon(file)}<span>{label}<small>{effect}</small></span>
      {s[key] === value && <Check size={14} aria-hidden/>}
    </button>;
  const variants = (key: keyof DropSetup, title: string, labels: string[], values: number[]) =>
    <div className="drop-variants" role="group" aria-label={title}>
      <span>{key === 'fortuna' && icon('fortuna')}{title}</span>
      {values.map((n, i) => <button key={n} type="button" aria-label={title + ' ' + labels[i]}
        aria-pressed={s[key] === n} onClick={() => patch({ [key]: s[key] === n ? 0 : n })}>{labels[i]}</button>)}
    </div>;
  const level = (key: keyof DropSetup, title: string, max: number, label = title) =>
    <label className="field">{label}<input aria-label={title} inputMode="numeric" type="number" min={0} max={max}
      onFocus={e => e.currentTarget.select()} value={Number(s[key]) || ''} placeholder="0"
      onChange={event => patch({ [key]: Math.min(max, Math.max(0, Math.trunc(Number(event.target.value)))) })}/>
    </label>;
  const gauges = <>
    <Gauge title="Loot scroll" value={s.scroll} set={scroll => patch({ scroll })}
      options={[0, 1, 2]} labels={['Off', 'Blue I', 'Gold II']}/>
    <Gauge title="Agris" value={s.fever} set={fever => patch({ fever })}
      options={[0, 100, 150]} labels={['Off', '+100', '+150']}/>
  </>;
  const limited = regionalDefaults(region);
  const now = Date.now();
  const ball = limited && (historical || s.ball || now < ballEnds);
  const dellus = limited && (historical || s.dellus || now < dellusEnds);
  const computed = calculatedBonus(s, edania, supplies);
  const manual = s.manualRate !== undefined || s.manualAmount !== undefined;
  const restore = (kind: 'rate' | 'amount', value: number) =>
    <button type="button" className="text-link" onClick={() => patch(kind === 'rate' ? { manualRate: undefined } : { manualAmount: undefined })}>
      Use calculated {kind} +{value}%
    </button>;
  return <div className="drop-controls">
    <div className="drop-direct">
      <DropPercent kind="rate" calculated={computed.rate} manual={s.manualRate}
        change={manualRate => patch({ manualRate })}/>
      <DropPercent kind="amount" calculated={computed.amount} manual={s.manualAmount}
        change={manualAmount => patch({ manualAmount })}/>
      <button className="drop-open btn" type="button" onClick={open} aria-haspopup="dialog">
        <SlidersHorizontal size={15}/>Drop buffs<ChevronRight size={15}/>
      </button>
    </div>
    <div className="drop-gauges">{gauges}</div>
    {!!overflow && <p className="gold note">Selected buffs exceed rate caps by {overflow}%</p>}
    {opening && <Modal title="Drop buffs" className="drop-config" close={close}>
      <div className="drop-summary" role="status" aria-atomic="true">
        <span>{s.manualRate !== undefined ? 'Manual rate' : 'Drop rate'} <strong>+{x.rate}%</strong></span>
        <span>{s.manualAmount !== undefined ? 'Manual amount' : 'Drop amount'} <strong>+{x.amount}%</strong></span>
        <small>{s.manualRate !== undefined ? 'Buffs only / ' : ''}Regular {x.regular}/300% + {x.extra}% extra (cap 500%)</small>
        {!!overflow && <small className="gold">Ignored {[x.capped && x.capped + '% regular',
          x.beyondCap && x.beyondCap + '% total'].filter(Boolean).join(' and ')}</small>}
      </div>
      <div className="drop-workspace">
        <div className="drop-options">
          <div className="drop-column">
            <section>
              <h3>Scroll &amp; Agris
                <Hint label="How scrolls and Agris work">Both scrolls add 100% rate. Blue adds 50% trash, gold 100%. Agris affects eligible trash only. Use +150 with the journal bonus.</Hint>
              </h3>
              <div className="drop-gauges">{gauges}</div>
              <h3>Amount blessing <small>Choose one</small></h3>
              <div className="drop-picks">
                {pick('blessing', 1, 'Golden Agris', '+100% amount', 'golden-agris')}
                {pick('blessing', 2, 'Old Moon', '+100% both', 'blessing-old-moon')}
              </div>
              {variants('blessing', 'Golden Pig', ['50%', '60%', '70%', '80%', '85%', '90%', '100%'],
                [3, 4, 5, 6, 7, 8, 9])}
            </section>
            <section>
              <h3>Server &amp; area <small>+{x.extra}% beyond regular cap</small></h3>
              {variants('conquest', 'Conquest', ['+20%', '+30%', '+50%'], [20, 30, 50])}
              {zone ? <div className="drop-node">
                {level('node', 'Node level (0-20)', 20)}
                <p className="note">+{s.node * .5}% at {zone} only. Use 0 if inactive.</p>
              </div> : <p className="note">Open a zone to include its node or area buff.</p>}
              <div className="drop-picks drop-inline">
                {pick('arsha', true, 'Arsha', '+50%')}
                {pick('shrine', true, 'Thriving Earth', '+20%')}
                {edania && pick('edana', true, 'Edana', '+100%')}
              </div>
              {(dellus || ball) && <>
                <h3>Events
                  <Hint label="Event end times">Both events end at maintenance. Only the highest Hot Time counts. Dellus adds rate beyond the regular cap.</Hint>
                </h3>
                <div className="drop-picks">
                  {dellus && pick('dellus', true, 'Dellus +50%', 'Until Dec 24', 'dellus')}
                  {ball && pick('ball', true, 'Ball Hot Time +100%', 'Until Dec 31', undefined, 'Calpheon Ball Hot Time +100% until Dec 31')}
                </div>
              </>}
            </section>
          </div>
          <div className="drop-column">
            <section>
              <h3>Rate scroll <small>Choose one</small></h3>
              <div className="drop-picks">
                {pick('rateScroll', 1, 'Supreme', '+50%', 'supreme-old-moon', 'Supreme +50% (Old Moon scroll)')}
                {pick('rateScroll', 2, "J's", '+100%', 'special-scroll')}
                {pick('rateScroll', 4, 'Fortune', '+30%', 'old-moon-fortune', 'Old Moon Fortune +30%')}
                {pick('rateScroll', 3, 'Glorious', '+100%')}
              </div>
              <h3>Tent &amp; consumables <small>{x.ordinary}% regular before cap</small></h3>
              <div className="drop-tent">
                <span className="supply-icon" data-camp="luck" aria-hidden><img src="/bdo/supplies/camp.png" alt=""/></span>
                {supplies && supplies.length >= MAX_SUPPLIES && !x.camp ? <p>Remove a supply to add Tent luck.</p>
                  : variants('camp', 'Tent luck', ['10%', '20%', '30%', '40%', '50%'], [1, 2, 3, 4, 5])}
                <small>{x.camp && !supplies ? x.camp * 10 + 'M/h' : '1h'}</small>
              </div>
              {variants('workshop', 'Royal Workshop', ['Tteok +50%', 'Tea +100%'], [1, 2])}
              <h3>Character &amp; guild</h3>
              <div className="drop-picks">
                {pick('kama', true, 'Kamasylve', '+20%', '17081')}
                {pick('girin', true, 'Girin', '+10%', '15736')}
              </div>
              {variants('fortuna', 'Fortuna', ['Normal +20%', 'Generous +30%'], [20, 30])}
              <div className="drop-picks drop-inline">
                {pick('fame', true, '7,000 fame', '+10%')}
                {pick('otp', true, 'OTP', '+5%')}
                {pick('fortune', true, 'Fortune’s Guidance', '+20%')}
              </div>
              <details className="drop-more" onToggle={event => {
                if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' });
              }}>
                <summary>Ecology, lightstones &amp; other rate buffs
                  {!!(s.ecology || s.lightstone || s.hot || s.other || s.luck || s.pet) && <span> / Active</span>}
                </summary>
                <div className="drop-fields">
                  <label className="field">Ecology points
                    <select value={s.ecology} onChange={event => patch({ ecology: Number(event.target.value) })}>
                      {ecology.map((n, i) => <option key={n} value={n}>{n ? knowledge[i].toLocaleString() + '+ / ' + n + '%' : 'Up to 500'}</option>)}
                      {!ecology.includes(s.ecology) && <option value={s.ecology}>Saved +{s.ecology}%</option>}
                    </select>
                  </label>
                  <div className="drop-lightstone">
                    {level('lightstone', 'Lightstone set %', 30)}
                    <button type="button" className="text-link" aria-pressed={s.lightstone === 30}
                      onClick={() => patch({ lightstone: s.lightstone === 30 ? 0 : 30 })}>Choice &amp; Focus +30%</button>
                  </div>
                </div>
                <div className="drop-fields drop-other">
                  {level('hot', 'Other Hot Time %', 300, 'Hot Time %')}{level('other', 'Other regular %', 300, 'Other %')}
                  {level('luck', 'Luck level (0-5)', 5, 'Luck (0-5)')}{level('pet', 'Pet %', 5)}
                </div>
              </details>
            </section>
          </div>
        </div>
        <BuffEffects preview={preview} opening={opening} setup={s} zone={zone}
          region={region} edania={edania} supplies={supplies}/>
      </div>
      <div className="drop-actions">
        <button type="button" className="btn ghost" onClick={() => set({ ...dropDefaults })}>Reset buffs</button>
        {manual ? <div className="drop-restore">
          <span className="note">Manual totals replace buff bonuses.</span>
          {s.manualRate !== undefined && restore('rate', computed.rate)}
          {s.manualAmount !== undefined && restore('amount', computed.amount)}
        </div> : <span className="note">Select an active buff again to remove it.</span>}
        <button type="button" className="btn primary" onClick={close}>Done</button>
      </div>
    </Modal>}
  </div>;
}
